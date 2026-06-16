// design.js — wfgen archetype: DESIGN.
// Generate N candidates -> judge panel scores them -> synthesize from the winner
// while GRAFTING the best of the runners-up. No execution oracle, so honesty comes
// from explicit criteria + adversarial review + a ledger that RECORDS rejected
// tradeoffs and minority objections (never a judge-as-oracle "best wins" collapse).
//
// HOW TO RUN (ultracode): Workflow({ scriptPath: this, args: { brief, criteria, n, effort } })
//   args.brief     what to design                        [required]
//   args.criteria  the taste/constraints, pasted to every juror   [required]
//   args.n         candidates to generate (default 4)
//   args.effort    'low'|'med'|'high'  (high adds adversarial review of the winner)
// Plain JS: no Date.now / Math.random / new Date (vary candidates by index).

export const meta = {
  name: 'design',
  description: 'Generate N candidate designs, judge-panel score, synthesize from the winner; ledger records rejected tradeoffs + minority.',
  phases: [{ title: 'Generate' }, { title: 'Judge' }, { title: 'Synthesize' }],
}

const A = (typeof args === 'string' ? JSON.parse(args) : args) || {}
const BRIEF = A.brief || 'Design the thing.'
const CRITERIA = A.criteria || 'Simplicity, correctness, fit with existing patterns.'
const N = A.n || 4
const HIGH = (A.effort || 'med') === 'high'
const ANGLES = ['MVP-first', 'risk-first', 'user-first', 'simplicity-first']  // diverse generation angles

const CAND = { type: 'object', additionalProperties: false, required: ['design'],
  properties: { design: { type: 'string' }, key_tradeoff: { type: 'string' } } }
const SCORE = { type: 'object', additionalProperties: false, required: ['winner', 'reason'],
  properties: { winner: { type: 'string', enum: ['X', 'Y'] },
    margin: { type: 'string', enum: ['narrow', 'clear', 'decisive'] }, reason: { type: 'string' } } }

phase('Generate')
// N candidates from DIFFERENT angles (diversity > N identical samples). id injected in code.
const candidates = (await parallel(Array.from({ length: N }, (_, i) => () =>
  agent(`Design for this brief from a ${ANGLES[i % ANGLES.length]} angle:\n${BRIEF}\nCriteria:\n${CRITERIA}`,
    { label: `cand:${i}`, phase: 'Generate', schema: CAND })
    .then(r => ({ ...r, id: `C${i}`, angle: ANGLES[i % ANGLES.length] }))))).filter(Boolean)

phase('Judge')
// pairwise judging, position-bias-cancelled (each pair judged both orderings).
const wins = Object.fromEntries(candidates.map(c => [c.id, 0]))
const pairs = []
for (let i = 0; i < candidates.length; i++)
  for (let j = i + 1; j < candidates.length; j++) pairs.push([candidates[i], candidates[j]])
const judged = (await parallel(pairs.flatMap(([a, b]) => [[a, b], [b, a]].map(([X, Y]) => () =>
  agent(`Judge by these criteria:\n${CRITERIA}\nX:\n${X.design}\n---\nY:\n${Y.design}\nReturn winner X|Y + reason.`,
    { label: `judge:${X.id}v${Y.id}`, phase: 'Judge', schema: SCORE })
    .then(r => ({ winnerId: r.winner === 'X' ? X.id : Y.id, loserId: r.winner === 'X' ? Y.id : X.id, reason: r.reason })))))).filter(Boolean)
judged.forEach(j => { wins[j.winnerId] += 1 })
const ranked = [...candidates].sort((a, b) => wins[b.id] - wins[a.id])
const winner = ranked[0], runnersUp = ranked.slice(1)

// adversarial review of the winner (high effort) — does the chosen design have a fatal flaw?
let objection = null
if (HIGH) {
  objection = await agent(`Adversarially review this winning design for a fatal flaw the judges missed:\n${winner.design}\nCriteria:\n${CRITERIA}`,
    { label: 'adversary', phase: 'Judge',
      schema: { type: 'object', additionalProperties: false, required: ['fatal'],
        properties: { fatal: { type: 'boolean' }, objection: { type: 'string' } } } })
}

phase('Synthesize')
// REDUCER: synthesize from winner + graft best of runners-up; emit the decision ledger.
const synth = await agent(
  `Produce the final design. Base it on the WINNER, but graft any clearly-better element from the runners-up.\n`
  + `WINNER (${winner.angle}):\n${winner.design}\nRUNNERS-UP:\n${JSON.stringify(runnersUp.map(c => ({ id: c.id, angle: c.angle, design: c.design })))}`,
  { label: 'synthesize', phase: 'Synthesize',
    schema: { type: 'object', additionalProperties: false, required: ['design', 'rationale'],
      properties: { design: { type: 'string' }, rationale: { type: 'string' }, grafted: { type: 'array', items: { type: 'string' } } } } })

return {
  ok: true,
  archetype: 'design',
  effort: A.effort || 'med',
  result: { design: synth.design },
  ledger: {
    accepted: [{ candidate: winner.id, angle: winner.angle, rationale: synth.rationale }],
    rejected: runnersUp.map(c => ({ candidate: c.id, angle: c.angle, rejected_tradeoff: c.key_tradeoff, wins: wins[c.id] })),
    conflicts: [],
    minority: runnersUp.filter(c => wins[c.id] >= wins[winner.id] - 1)        // near-ties: credible dissent, preserved
      .map(c => ({ candidate: c.id, angle: c.angle, why: 'within one win of the winner' })),
    evidence: judged.map(j => ({ winner: j.winnerId, over: j.loserId, reason: j.reason })),
    grafted: synth.grafted || [],
    nextAction: (objection && objection.fatal) ? 'revise' : 'accept',
    objection: objection && objection.fatal ? objection.objection : null,
  },
  observability: { rounds: 1, agents: N + pairs.length * 2 + 1 + (HIGH ? 1 : 0),
    verifierTier: HIGH ? 'judge+adversarial' : 'judge', effects: ['read-only'] },
}
