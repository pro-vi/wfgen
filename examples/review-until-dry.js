// review-until-dry.js — FLAGSHIP wfgen archetype: REVIEW.
//
// Loops a reviewer until dry. wfgen owns rounds + cross-round dedup + budget +
// convergence; the reviewer owns one fresh pass. The reviewer is EITHER a review skill
// you compose (args.reviewSkill — any schema-returning review skill works) OR a
// self-contained inline persona (the default — zero local skills required).
//   NOTE: if you compose a skill that is ITSELF a fan-out orchestrator (e.g. a
//   persona-based /code-review that already dedups + cross-promotes), DO NOT nest a
//   second reducer over it — consume its already-merged findings as each round's candidates.
//
// HOW TO RUN (ultracode):  Workflow({ scriptPath: this, args: { target, intent, notDone, traps, effort } })
//   args.target      what to review (a diff ref, path, or pasted scope)   [required]
//   args.intent      OPTIONAL — author/user goal; context, not proof
//   args.notDone     OPTIONAL — near-miss checks to evaluate, not facts to assume
//   args.traps       OPTIONAL — failure modes, each paired with a legitimate carve-out
//   args.reviewSkill OPTIONAL — a review skill to compose; default: inline reviewer
//   args.effort      'low' | 'med' | 'high'  (STRONG vs basic form)
// ultracode off → run with { effort: 'low' } for a single basic pass.
//
// Plain JS: no Date.now / Math.random / new Date (determinism => resumable).

export const meta = {
  name: 'review-until-dry',
  description: 'Run a review skill each round in a fresh fork until two dry rounds or budget; verified survivors with a decision ledger.',
  phases: [{ title: 'Review rounds' }, { title: 'Verify survivors' }],
}

const A = (typeof args === 'string' ? JSON.parse(args) : args) || {}
const TARGET  = A.target || 'the current working-tree diff'
const INTENT  = A.intent || ''          // author/user goal; helps distinguish deliberate choices from mistakes
const SKILL   = A.reviewSkill || null   // COMPOSE any review skill you have, or null => self-contained inline reviewer
const PERSONA = A.persona || 'a rigorous senior reviewer (correctness, security, edge cases, contracts)'
const NOT_DONE = Array.isArray(A.notDone) ? A.notDone : (A.notDone ? [A.notDone] : [])
const TRAPS = Array.isArray(A.traps) ? A.traps : (A.traps ? [A.traps] : [])
const safeStringify = value => {
  try { return JSON.stringify(value) ?? '"[unserializable goal-contract input]"' }
  catch { return '"[unserializable goal-contract input]"' }
}
const FLOOR   = A.budgetFloor || 40000
const KNOB = ({
  low:  { maxRounds: 1, dryStop: 1, verify: false, jurors: 0 },
  med:  { maxRounds: 3, dryStop: 2, verify: false, jurors: 0 },
  high: { maxRounds: 4, dryStop: 2, verify: true,  jurors: 3 },
})[A.effort || 'med']

const FINDING = { type: 'object', additionalProperties: false,
  required: ['id', 'severity', 'location', 'finding'],
  properties: {
    id: { type: 'string' }, severity: { type: 'string', enum: ['CRITICAL', 'MAJOR', 'MINOR'] },
    location: { type: 'string' }, finding: { type: 'string' }, evidence: { type: 'string' },
    fingerprint: { type: 'string' }, confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
  } }
const VERDICT = { type: 'object', additionalProperties: false, required: ['refuted'],
  properties: { refuted: { type: 'boolean' }, reason: { type: 'string' } } }
const INTENT_CONTEXT = INTENT
  ? `\nAuthor intent (context, not proof): ${INTENT}\n`
  : '\nAuthor intent: not supplied. Infer cautiously; do not flag intent-sensitive choices without concrete evidence.\n'
const GOAL_CONTRACT = NOT_DONE.length || TRAPS.length
  ? '\nGoal contract — evaluate these as checks; never assume them as facts:\n'
    + `Near-miss checks (notDone): ${safeStringify(NOT_DONE)}\n`
    + `Failure traps (each includes its legitimate carve-out): ${safeStringify(TRAPS)}\n`
  : '\nGoal contract: not supplied. Do not invent near-miss checks or task-specific traps.\n'
const EVIDENCE_GROUNDING = 'Cite only observations; unexplained state change -> `cause: unknown`.'

// fingerprint as a PUBLIC SEAM: trust the skill's own fingerprint if present
// (record provenance), else fall back to local canonicalization over stable fields.
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
const fp = f => f.fingerprint
  || `${norm(f.location).replace(/:(\d+)/, (_, n) => ':' + Math.floor(+n / 3))}|${norm(f.severity)}|${norm(f.finding).slice(0, 48)}`

// the composition seam: each round runs ONCE in a fresh fork (never shown the prior
// ledger — so a re-raised finding is independent corroboration). If a review skill was
// provided, COMPOSE it (the seam — works with ANY schema-returning review skill you
// have); otherwise run a self-contained inline reviewer so wfgen needs zero local skills.
async function runRound(round) {
  const body = SKILL
    ? `Run /${SKILL} and return ONLY its findings at the gate or above (include its fingerprint if it provides one).`
    : `Review as ${PERSONA}. Return only findings you can back with concrete evidence.`
  return agent(
    `<task>Independently review ${TARGET}. You are NOT shown any prior findings.${INTENT_CONTEXT}${GOAL_CONTRACT}\n${body}\nEach finding is a FINDING.</task>`,
    { label: `r${round}:${SKILL ? '/' + SKILL : 'inline'}`, phase: 'Review rounds', schema: { type: 'array', items: FINDING } }
  )
}

const seen = new Set(), accepted = [], rejectedDupes = [], perRound = []
let dry = 0, round = 0

phase('Review rounds')
while (dry < KNOB.dryStop && round < KNOB.maxRounds) {
  if (budget.total && budget.remaining() < FLOOR) { log('budget floor reached; stopping rounds'); break }
  round++
  const raw = (await runRound(round)) || []
  const fresh = []
  for (const f of raw) {
    const k = fp(f)
    if (seen.has(k)) { rejectedDupes.push({ ...f, dup_or_reject_reason: 'seen in earlier round' }); continue }
    seen.add(k); fresh.push({ ...f, round_found: round })
  }
  if (fresh.length === 0) { dry++ } else { dry = 0; accepted.push(...fresh) }
  perRound.push({ round, candidates: raw.length, fresh: fresh.length, dry })
  log(`round ${round}: ${raw.length} candidates, ${fresh.length} new (dry=${dry})`)
}

// STRONG form (high effort): heterogeneous majority-skeptic re-verify of survivors.
// This is the verifier tier ABOVE the review skill's own judgment.
let survivors = accepted, refutedLog = []
if (KNOB.verify && accepted.length) {
  phase('Verify survivors')
  const ANGLES = ['misreading', 'already-addressed-in-code', 'scope-or-severity-inflated']
  survivors = []
  await parallel(accepted.map(f => async () => {
    const votes = (await parallel(ANGLES.slice(0, KNOB.jurors).map(a => () =>
      agent(`Try to REFUTE this finding via "${a}". Default refuted=true on SEMANTIC doubt — but failing to re-locate the cited context (missing files, moved code, drifted line numbers) is NOT refutation: set refuted=false and note it in reason. ${EVIDENCE_GROUNDING}${INTENT_CONTEXT}${GOAL_CONTRACT}\n${JSON.stringify(f)}`,
        { label: `verify:${a}:${f.id}`, phase: 'Verify survivors', schema: VERDICT })))).filter(Boolean)
    const refuted = votes.filter(v => v.refuted).length
    if (refuted < Math.ceil(KNOB.jurors / 2)) survivors.push({ ...f, votes })
    else refutedLog.push({ ...f, dup_or_reject_reason: `refuted ${refuted}/${KNOB.jurors}`, votes })
  }))
}

// OUTER REDUCER — the loop still has a join, and it emits a decision ledger.
const minority = survivors.filter(f => f.severity === 'CRITICAL' && f.round_found > 1) // corroborated-late high-sev
const twoStrikes = survivors.filter(f => perRound.length >= 3 && f.round_found <= round - 2)
const nextAction = survivors.some(f => f.severity === 'CRITICAL') ? 'block'
  : survivors.some(f => f.severity === 'MAJOR') ? 'revise'
  : (dry < KNOB.dryStop && round >= KNOB.maxRounds) ? 'escalate'   // hit cap without converging
  : 'accept'

return {
  ok: true,
  archetype: 'review',
  effort: A.effort || 'med',
  result: { findings: survivors, verdict: nextAction },
  ledger: {
    accepted: survivors,
    rejected: [...rejectedDupes, ...refutedLog],
    conflicts: [],
    minority,                                  // preserved high-severity / late-corroborated
    evidence: survivors.map(f => ({ id: f.id, location: f.location, evidence: f.evidence || '(from review skill)' })),
    nextAction,
    escalate: twoStrikes,                       // same finding surviving N and N+2 -> surface, don't auto-patch
  },
  observability: {
    rounds: round, agents: round + (KNOB.verify ? accepted.length * KNOB.jurors : 0),
    verifierTier: KNOB.verify ? 'heterogeneous-panel' : (SKILL ? 'composed-skill-judge' : 'inline-reviewer'),
    composed_unit: SKILL ? `/${SKILL}` : 'inline-reviewer', intent_supplied: Boolean(INTENT),
    goal_contract_supplied: Boolean(NOT_DONE.length || TRAPS.length),
    effects: ['read-only'], per_round: perRound,
  },
}
