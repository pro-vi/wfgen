# Schemas & predicates (established, convergent practice)

These shapes recur across mature multi-agent orchestration — they're not novel, and
wfgen doesn't reinvent them. Use them as-is; wfgen's contribution is the composition
seam + the verification-hierarchy knob, not these primitives.

## FINDING (review/audit unit)
```js
const FINDING = { type: 'object', additionalProperties: false,
  required: ['id', 'severity', 'location', 'finding'],
  properties: {
    id:        { type: 'string' },
    severity:  { type: 'string', enum: ['CRITICAL', 'MAJOR', 'MINOR'] },  // one severity vocabulary
    location:  { type: 'string' },                                        // file:line
    finding:   { type: 'string' },
    evidence:  { type: 'string' },                                        // why it's real
    fingerprint: { type: 'string' },                                      // public seam for cross-round dedup
    confidence:{ type: 'string', enum: ['low', 'medium', 'high'] },
  } }
```

## Intent context for review/migrate
Review and migration findings should be interpreted against `args.intent` when the
caller supplies it. Intent is **context, not proof**: it helps distinguish deliberate
choices from mistakes, while evidence/execution remains the verifier. When intent is
absent, prompts should say so explicitly and ask workers to infer cautiously rather
than invent requirements.

## SCORECARD + gate predicate
The gate is a **deterministic function of typed findings**, not a re-judgment:
```js
const verdict = f =>
  f.some(x => x.severity === 'CRITICAL') ? 'BLOCK'
  : f.some(x => x.severity === 'MAJOR')  ? 'REVISE'
  : 'PASS'
```
Add **EXPLAINED**: a verifier may disagree-with-a-named-reason without gate-refusing
(out-of-tolerance but with a named alternative → surfaced, non-gating).

## QualityRating (verifier verdict)
```js
const RATINGS = ['POOR', 'FAIR', 'GOOD', 'EXCELLENT']   // ordinal
const EVAL = { type: 'object', additionalProperties: false,
  required: ['rating', 'needs_improvement'],
  properties: {
    rating: { type: 'string', enum: RATINGS },
    feedback: { type: 'string' },
    needs_improvement: { type: 'boolean' },
    focus_areas: { type: 'array', items: { type: 'string' } },  // turns a verdict into next-round work
  } }
const meets = (r, min) => RATINGS.indexOf(r) >= RATINGS.indexOf(min)  // min_rating = effort threshold
```
**Return best-so-far, never last-seen.** A too-high `min_rating` loops forever — default
the bar to `FAIR`/`GOOD`, not `EXCELLENT`. On parse failure, default toward more-work
(`POOR` / `needs_improvement: true`).

## Convergence predicate (loop-until-dry)
Stop after **K consecutive dry rounds** (default `dryStop: 2`); a dry round adds
**0 findings not already in SEEN**, deduped on `location + normalize(finding)`.
Backstops: hard `maxRounds`, `budget.remaining() < floor`, and **two-strikes** (same
finding surviving rounds N and N+2 → escalate to the user, don't auto-patch a third
time). **Known failure mode:** per-(unit × lens) looping *floods* at large scale — so
loop-until-dry is the `review` archetype's tool, NOT a default for `understand`/`design`
(those verify-once).

## Verification tier → effort map
| effort | tiers reached |
|---|---|
| low | execution + tool (deterministic preflight first, fail-closed) |
| med | + single judge |
| high | + heterogeneous panel + post-judge hallucination gate + consensus |

## Adversarial-verify (heterogeneous majority-skeptic)
Fixed refutation lenses, one agent per lens in parallel; a finding survives iff
`refuted < ceil(N/2)`; refuted items go to `refutedLog` (record what you drop).
A juror who **can't re-locate** the cited context (missing files, moved code, drifted
line numbers) must **not** refute on that basis — that is an applicability note, not
counter-evidence. Refute only on *semantic* doubt: a wrongly-refuted finding lands in
`refutedLog` looking legitimate (`refuted 2/3`) while the run still reports success, so
dogfooding never surfaces it.
```js
const ANGLES = ['misreading', 'already-addressed', 'scope-or-severity']
```
Plus the **post-judge hallucination gate**: re-verify any *judge-introduced* CRITICAL
in a fresh fork; drop to `[JUDGE-HALLUCINATED]` if ungrounded.

## Per-archetype evidence schemas (generic ledger is necessary, not sufficient)
Each example carries its own evidence-item shape so it can't collapse to format-only:

- **understand:** `{ claim, shard_id, quote, caveat, confidence_basis }`
- **design:** `{ candidate, scorecard, rejected_tradeoff, minority_objection, rationale }`
- **review:** `{ id, severity, location, evidence, round_found, dup_or_reject_reason }`
- **migrate:** `{ item_id, planned_change, diff_summary, command, test_result, repair_attempt, residual_risk }`

## Effort / escalation vocabulary
Action enum `CONTINUE | REPLAN | FORCE_COMPLETE | EMERGENCY_STOP`; a budget triple
(`max_tokens / max_cost / max_time` + `remaining()`); per-stage `fail_action: retry |
escalate | abort`. Port as ~vocabulary, not a subsystem.
