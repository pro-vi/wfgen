// understand.js — wfgen archetype: UNDERSTAND.
// Parallel readers over independent shards -> barrier -> evidence-synthesis.
// Read-only; the answer is RETURNED DATA. Default verify-once (NOT loop-until-dry —
// looping floods at corpus scale). The reducer preserves the lone
// caveat/exception and cites shard evidence — it does NOT average summaries.
//
// HOW TO RUN (ultracode): Workflow({ scriptPath: this, args: { shards, question, notDone, traps, effort } })
//   args.shards    array of { id, pointer } to read in parallel   [required]
//   args.question  what the synthesis must answer                 [required]
//   args.notDone   OPTIONAL — near-miss checks to evaluate, not facts to assume
//   args.traps     OPTIONAL — failure modes, each paired with a legitimate carve-out
//   args.effort    'low' | 'med' | 'high'  (high adds an adversarial completeness pass)
// Plain JS: no Date.now / Math.random / new Date.

export const meta = {
  name: 'understand',
  description: 'Parallel readers over shards, then an evidence-preserving synthesis with a decision ledger.',
  phases: [{ title: 'Read' }, { title: 'Synthesize' }],
}

const A = (typeof args === 'string' ? JSON.parse(args) : args) || {}
const SHARDS = A.shards || []
const QUESTION = A.question || 'Summarize these sources faithfully.'
const HIGH = (A.effort || 'med') === 'high'
const NOT_DONE = Array.isArray(A.notDone) ? A.notDone : (A.notDone ? [A.notDone] : [])
const TRAPS = Array.isArray(A.traps) ? A.traps : (A.traps ? [A.traps] : [])
const safeStringify = value => {
  try { return JSON.stringify(value) ?? '"[unserializable goal-contract input]"' }
  catch { return '"[unserializable goal-contract input]"' }
}
const GOAL_CONTRACT = NOT_DONE.length || TRAPS.length
  ? '\nGoal contract — evaluate these as checks; never assume them as facts:\n'
    + `Near-miss checks (notDone): ${safeStringify(NOT_DONE)}\n`
    + `Failure traps (each includes its legitimate carve-out): ${safeStringify(TRAPS)}\n`
  : '\nGoal contract: not supplied. Do not invent near-miss checks or task-specific traps.\n'
const EVIDENCE_GROUNDING = 'Cite only observations; unexplained state change -> `cause: unknown`.'

// understand's evidence-item schema (generic ledger is necessary, not sufficient).
const CLAIM = { type: 'object', additionalProperties: false,
  required: ['claim', 'shard_id'],
  properties: {
    claim: { type: 'string' }, shard_id: { type: 'string' },
    quote: { type: 'string' },                                  // the source span that backs it
    caveat: { type: 'string' },                                 // exception / contradiction / blocker — never dropped
    confidence_basis: { type: 'string' },
  } }
const READ = { type: 'object', additionalProperties: false, required: ['claims'],
  properties: { shard_id: { type: 'string' }, claims: { type: 'array', items: CLAIM } } }

phase('Read')
// one reader per shard; id injected in CODE (id last so the agent can't clobber it).
const reads = (await parallel(SHARDS.map(s => () =>
  agent(`Read shard ${s.id} (${s.pointer}). Extract only claims relevant to: ${QUESTION}\n`
    + GOAL_CONTRACT
    + `For each claim include the source quote and any caveat/exception/contradiction you see.`,
    { label: `read:${s.id}`, phase: 'Read', schema: READ })
    .then(r => ({ ...r, shard_id: s.id }))))).filter(Boolean)

const allClaims = reads.flatMap(r => (r.claims || []).map(c => ({ ...c, shard_id: c.shard_id || r.shard_id })))
const caveats = allClaims.filter(c => c.caveat && c.caveat.trim())   // the lone exceptions — preserved

phase('Synthesize')
// REDUCER (not a bare synthesize): verify-once that every surviving claim is shard-cited,
// then synthesize WHILE preserving caveats + conflicts.
const verified = allClaims.filter(c => c.shard_id && (c.quote || c.confidence_basis))
const dropped = allClaims.filter(c => !(c.shard_id && (c.quote || c.confidence_basis)))

const synth = await agent(
  `Synthesize an answer to: ${QUESTION}\nFrom these SHARD-CITED claims:\n${JSON.stringify(verified)}\n`
  + GOAL_CONTRACT
  + `RULES: every statement traces to a shard_id; surface every caveat as its own line; `
  + `if two shards conflict, name the conflict and the more authoritative source — do not average. `
  + `Restating the question's premise does not count as answering it. ${EVIDENCE_GROUNDING}`,
  { label: 'synthesize', phase: 'Synthesize',
    schema: { type: 'object', additionalProperties: false, required: ['answer'],
      properties: { answer: { type: 'string' }, conflicts: { type: 'array', items: { type: 'string' } } } } })

// optional high-effort completeness critic: "what shard/claim did the synthesis drop?"
let completeness = null
if (HIGH) {
  completeness = await agent(
    `Did this synthesis drop any shard-cited claim or caveat? Restating the question's premise does not count as answering it.\n`
    + `QUESTION:\n${QUESTION}\n`
    + GOAL_CONTRACT
    + `${EVIDENCE_GROUNDING}\n`
    + `SYNTH:\n${synth.answer}\nSHARD-CITED CLAIMS:\n${JSON.stringify(verified)}\n`
    + `CAVEATS:\n${JSON.stringify(caveats)}`,
    { label: 'completeness-critic', phase: 'Synthesize',
      schema: { type: 'object', additionalProperties: false, required: ['omissions'],
        properties: { omissions: { type: 'array', items: { type: 'string' } } } } })
}

return {
  ok: true,
  archetype: 'understand',
  effort: A.effort || 'med',
  result: { answer: synth.answer },
  ledger: {
    accepted: verified,
    rejected: dropped,                                  // un-cited claims, recorded not silently dropped
    conflicts: synth.conflicts || [],
    minority: caveats,                                  // the exceptions/contradictions, preserved
    evidence: verified.map(c => ({ claim: c.claim, shard_id: c.shard_id, quote: c.quote })),
    nextAction: (completeness && completeness.omissions.length) ? 'revise' : 'accept',
    omissions: completeness ? completeness.omissions : [],
  },
  observability: { rounds: 1, agents: SHARDS.length + 1 + (HIGH ? 1 : 0),
    verifierTier: 'tool/citation', goal_contract_supplied: Boolean(NOT_DONE.length || TRAPS.length),
    effects: ['read-only'] },
}
