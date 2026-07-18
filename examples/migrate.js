// migrate.js — wfgen archetype: MIGRATE.
// Discover sites -> per-item transform in an ISOLATED worktree -> EXECUTE (tests are
// the oracle) -> bounded repair. Execution is the strongest contract, so this is the
// only archetype whose verifier is the test run itself, not a model. Each site folds
// through a one-item ledger (singleton fallback) — nothing applies silently.
//
// HOW TO RUN (ultracode): Workflow({ scriptPath: this, args: { sites, change, intent, notDone, traps, test, effort } })
//   args.sites   array of { id, path } to transform  (or omit -> a discovery pass)  [optional]
//   args.change  the transformation to apply at each site                            [required]
//   args.intent  OPTIONAL — author/user goal; context, not proof
//   args.notDone OPTIONAL — near-miss checks to evaluate, not facts to assume
//   args.traps   OPTIONAL — failure modes, each paired with a legitimate carve-out
//   args.test    command whose pass/fail is the oracle (e.g. 'npm test')             [required]
//   args.effort  'low'|'med'|'high'  (repair rounds: 0 / 1 / 2)
// Plain JS: no Date.now / Math.random / new Date.

export const meta = {
  name: 'migrate',
  description: 'Discover sites, transform each in an isolated worktree, verify by execution, bounded repair; per-site decision ledger.',
  phases: [{ title: 'Discover' }, { title: 'Transform' }],
}

const A = (typeof args === 'string' ? JSON.parse(args) : args) || {}
const CHANGE = A.change || 'apply the migration'
const INTENT = A.intent || ''           // author/user goal; helps preserve intended behavior while migrating
const NOT_DONE = Array.isArray(A.notDone) ? A.notDone : (A.notDone ? [A.notDone] : [])
const TRAPS = Array.isArray(A.traps) ? A.traps : (A.traps ? [A.traps] : [])
const safeStringify = value => {
  try { return JSON.stringify(value) ?? '"[unserializable goal-contract input]"' }
  catch { return '"[unserializable goal-contract input]"' }
}
const TEST = A.test || 'npm test'
const REPAIRS = ({ low: 0, med: 1, high: 2 })[A.effort || 'med']
const INTENT_CONTEXT = INTENT
  ? `\nAuthor intent (context, not proof): ${INTENT}`
  : '\nAuthor intent: not supplied; preserve existing behavior outside the stated migration.'
const GOAL_CONTRACT = NOT_DONE.length || TRAPS.length
  ? '\nGoal contract — evaluate these as checks; never assume them as facts:\n'
    + `Near-miss checks (notDone): ${safeStringify(NOT_DONE)}\n`
    + `Failure traps (each includes its legitimate carve-out): ${safeStringify(TRAPS)}\n`
  : '\nGoal contract: not supplied. Do not invent near-miss checks or task-specific traps.\n'
const EVIDENCE_GROUNDING = 'Cite only observations; unexplained state change -> `cause: unknown`.'

const SITE = { type: 'object', additionalProperties: false, required: ['id', 'path'],
  properties: { id: { type: 'string' }, path: { type: 'string' }, why: { type: 'string' } } }
const PATCH = { type: 'object', additionalProperties: false, required: ['applied', 'tests_pass'],
  properties: {
    applied: { type: 'boolean' }, tests_pass: { type: 'boolean' },
    diff_summary: { type: 'string' }, command: { type: 'string' }, test_result: { type: 'string' },
    residual_risk: { type: 'string' },
  } }

// Goal contracts begin at transform/verification joins; discovery stays scope-only.
phase('Discover')
let sites = A.sites
if (!sites || !sites.length) {
  const found = await agent(`Discover every site that needs this change: ${CHANGE}.${INTENT_CONTEXT}\nReturn { sites: [{id, path, why}] }.`,
    { label: 'discover', phase: 'Discover',
      schema: { type: 'object', additionalProperties: false, required: ['sites'],
        properties: { sites: { type: 'array', items: SITE } } } })
  sites = found.sites || []
}
log(`migrating ${sites.length} site(s); ${REPAIRS} repair round(s) per site`)

phase('Transform')
// Per-item fan-out. isolation:'worktree' => each site mutates its own worktree (no
// cross-site collision). effects declared as file-write. id injected in code, id LAST
// (so a stray r.item_id can't clobber the real one).
async function transformSite(s) {
  let attempt = 0, last = null
  while (attempt <= REPAIRS) {
    const prompt = attempt === 0
      ? `In an isolated worktree, apply to ${s.path}: ${CHANGE}${INTENT_CONTEXT}${GOAL_CONTRACT}\nThen run \`${TEST}\`. Even if tests pass, evaluate every notDone/trap check; put any violation in residual_risk (use an empty string when none remains). ${EVIDENCE_GROUNDING}\nReport applied, tests_pass, diff_summary, the command, test_result, residual_risk.`
      : `Tests failed for ${s.path}.${INTENT_CONTEXT}${GOAL_CONTRACT}\nPrevious attempt:\n${JSON.stringify(last)}\nRepair the change so \`${TEST}\` passes (or report why it can't). Even if tests pass, evaluate every notDone/trap check; put any violation in residual_risk (use an empty string when none remains). ${EVIDENCE_GROUNDING}\nSame fields.`
    const r = await agent(prompt, { label: `site:${s.id}:a${attempt}`, phase: 'Transform',
      isolation: 'worktree', schema: PATCH })
    last = { ...r, item_id: s.id, attempts: attempt + 1 }
    if (!r || r.tests_pass || !r.applied) break       // pass, or un-appliable -> stop repairing
    attempt++
  }
  return last
}
const results = (await parallel(sites.map(s => () => transformSite(s)))).filter(Boolean)

// REDUCER (singleton fallback): every site folds through the ledger as its own entry.
const accepted = results.filter(r => r.tests_pass)
const rejected = results.filter(r => !r.tests_pass)
const contractRisks = accepted.filter(r => r.residual_risk && String(r.residual_risk).trim())
const appliedFailures = rejected.filter(r => r.applied)
const minority = [...appliedFailures, ...contractRisks]
const nextAction = rejected.length === 0
  ? contractRisks.length ? 'revise' : 'accept'
  : appliedFailures.length ? 'escalate'                 // partial application landed but tests red -> human
  : 'revise'

return {
  ok: rejected.length === 0,
  archetype: 'migrate',
  effort: A.effort || 'med',
  result: { migrated: accepted.map(r => r.item_id), failed: rejected.map(r => r.item_id) },
  ledger: {
    accepted: accepted.map(r => ({ item_id: r.item_id, diff_summary: r.diff_summary,
      test_result: r.test_result, residual_risk: r.residual_risk })),
    rejected: rejected.map(r => ({ item_id: r.item_id, test_result: r.test_result, residual_risk: r.residual_risk })),
    conflicts: [],
    minority,                                          // applied failures + tests-green contract risks
    evidence: results.map(r => ({ item_id: r.item_id, command: r.command || TEST,
      test_result: r.test_result, residual_risk: r.residual_risk })),
    nextAction,
  },
  observability: { rounds: REPAIRS + 1, agents: results.length, verifierTier: 'execution',
    intent_supplied: Boolean(INTENT), goal_contract_supplied: Boolean(NOT_DONE.length || TRAPS.length),
    effects: ['file-write', 'shell-exec'], isolation: 'worktree' },
}
