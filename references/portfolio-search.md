# Portfolio search — the fifth shape (candidate)

**Status: candidate archetype, documented-not-built.** Distilled from the prompt
OpenAI used for its claimed Cycle Double Cover Conjecture proof (GPT 5.6 Sol Ultra,
64 concurrent agents; prompt PDF published July 2026). Caveat carried honestly:
that's one prompt, one run, no ablation, on a foreign runtime, and the proof is
not yet peer-reviewed. What it gives us is not evidence of outcome — it's the
**most complete public reference for managing a fan-out over a problem that
cannot be decomposed**, and that is a hole in wfgen's current decision tree.

---

## The categorization

wfgen's four archetypes all fan out over **separable** work:

| archetype | unit of fan-out | why it sums up |
|---|---|---|
| understand | data shard | shards partition the corpus |
| design | candidate (one round) | all candidates viable; judging picks best |
| review | finding / round | findings accumulate independently |
| migrate | call site | sites are independent; tests check each |

SKILL.md then says: coupled work → *don't fan out*, hand back to a single agent.
The CDC prompt demonstrates the missing third branch:

> **Coupled work + a hard verifier → fan out *rival whole attempts*, not pieces.**

Parallelism here is **hypothesis competition, not division of labor**. Nobody
gets a shard; everybody gets the whole problem, from a forced-different angle,
and most attempts are *expected to die*. The orchestrator's job flips from
"merge the pieces" to "manage a portfolio of mortal routes": protect diversity,
starve crowded families, ledger blocked ones, and let a winner emerge only
through adversarial audit.

**search** (portfolio search): *N rival routes over the same non-separable goal →
develop each independently in rounds → adversarial audit per route → registry
update (live / blocked+reopenIf / merged) → reallocate → until one route survives
the full audit, or the budget floor is hit and the strongest proven partial +
exact gap is returned.*

### When it applies (all four must hold)

1. **All-or-nothing goal predicate** — "done" is a checkable statement, not a
   gradient (proof holds; bug reproduced-then-fixed; p99 < 200ms; build green).
2. **Unknown solution path** — you can't decompose, because you don't know the
   shape of the answer yet.
3. **Verification ≪ production** — checking a candidate is much cheaper than
   producing one (in SWE usually *stronger* than the math case: tests, benchmarks,
   repro scripts are execution oracles).
4. **High expected mortality** — most plausible approaches fail; a single-round
   design → judge → synthesize would just crown the least-dead of round one.

### SWE tasks that are this shape

| task | routes = | oracle |
|---|---|---|
| hard debugging (heisenbug, "impossible" state) | rival causal hypotheses | repro script flips |
| performance target ("p99 under X") | algorithmic / caching / IO / schema strategies, each tried whole in a worktree | benchmark |
| dependency hell / "make the build green" | rival resolution strategies | build + tests |
| flaky test → deterministic | rival non-determinism sources | N consecutive green runs |
| security ("find the exploit" / "prove it's absent") | attack routes | working PoC / audited absence |
| architecture spike under hard constraints | rival designs developed multi-round | constraint checklist + adversarial audit |

Not this shape: ordinary reviews, migrations, corpus mapping, one-shot design
choices — the four existing archetypes stay the default. Reach for search only
when a fan-out of *pieces* is impossible and giving the whole problem to one
agent has already stalled (or predictably will).

---

## The primitive vocabulary (from the CDC prompt, generalized)

Five families, eighteen moves. Compose-time checklist when emitting a search
script — and a steal-list for the existing four (marked ↩).

### A. Goal contract — contract the *goal*, not just the joins

1. **Inline exact definitions** — pin every ambiguous term in the prompt itself,
   including edge cases.
2. **Negative acceptance criteria (`notDone`)** ↩ — enumerate the near-misses that
   do NOT count (special-case fix, reduction to an equally-hard subproblem,
   "works on my machine", passes-except-one-flake). Workers see it; the audit
   checks survivors against it. *The single cheapest upgrade to all four
   existing examples.*
3. **Solvability presupposition** — "assume a solution exists"; deletes the
   give-up attractor. (For truly open-ended goals; loopgen's `frontier` also
   carries this.)
4. **Contamination guard** — external search for background only, never for the
   answer or for "is this known to be hard."

### B. Portfolio management — how attention is spent

5. **Dynamic allocation** — never a fixed "N agents per strategy"; the
   orchestrator reallocates every round.
6. **Diversity by idea-family** — routes are grouped by *underlying mechanism*,
   not surface wording; the opening portfolio must span genuinely different
   families.
7. **Information hiding** — most workers are never told the currently-favored
   route; early rounds stay independent instead of herding. (review-until-dry's
   fresh-fork rule is this move.)
8. **Family registry with rebalancing** — if many routes converge into one
   family, redirect some to underexplored families.
9. **Delayed cross-pollination** — keep incompatible routes alive multiple
   rounds; merge ideas only after each has matured enough to expose its real
   gaps. (Upgrade path for design: multi-round before synthesize-from-winner.)

### C. Progress honesty — the family wfgen lacked

10. **Equivalent-strength guard** ↩ — a route whose key step assumes a
    sub-solution as hard as the goal has made *zero* progress, however elegant
    ("step 2: draw the rest of the owl"). One line in every judge/adversary
    prompt.
11. **Blocked-route ledger with reopen conditions** — a stalled route is marked
    `blocked` with its exact gap and a `reopenIf` ("materially new mechanism"),
    and gets no more agents until one appears. This is what makes round 5
    different from round 2 — persistence without it is just repetition.
12. **Anti-elegance guard** — elegance is a named allocation bias, not a merit.

### D. Verification

13. **Task-specific trap checklist** ↩ — at compose time, derive the named
    failure modes for THIS task and hand them to the skeptics (the CDC prompt
    names "repeated-edge trails masquerading as cycles", "bridges introduced by
    reductions", "circular use of an equivalent statement"). Generic refute
    angles are the weak default, not the ceiling.
14. **Artifact-only returns** ↩ — workers return lemmas / diffs / repro scripts /
    counterexamples; status reports, vague optimism, and "this step is routine"
    are rejected at the gate.
15. **Return gate + honest failure envelope** — return either a winner that
    survived the full audit, or the strongest *rigorously verified* partial and
    its *exact* remaining gap. Never a best-effort summary. (wfgen's ledger +
    `nextAction: escalate` already is this envelope.)

### E. Persistence — inverted stopping

16. **Root loop** — synthesize → challenge → redirect → relaunch; the first
    failed wave is data, not a stop condition.
17. **Effort floor** — a *minimum* spend before returning is permitted. The
    inverse of wfgen's usual budget ceiling; correct here because the failure
    mode of search is premature convergence, not overrun. Both guards coexist:
    floor ≤ spend ≤ ceiling.
18. **Enumerated non-return excuses** — the specific early-quit rationales
    ("approaches fail", "agents report gaps") are listed and banned.

---

## Script shape (sketch, for when it earns an example)

```js
// search.js — rival routes over a non-separable goal; registry-managed rounds.
// args: { goal, notDone[], traps[], families?, effort }
// registry entry: { family, status: 'live'|'blocked'|'merged',
//                   bestArtifact, gap, reopenIf, agentsSpent }
phase('Portfolio')   // N routes from DISTINCT families, blind to each other
while (!winner && spend < ceiling && (spend < floor || liveRoutes > 0)) {
  // Develop: one fresh-fork round per live route — artifact-only returns
  // Audit:   adversaries per artifact — traps[] + notDone[] + equivalent-strength guard
  // Registry: block stalled routes w/ exact gap + reopenIf; reopen ONLY on new mechanism
  // Reallocate: starve crowded families, seed a fresh family if diversity collapsed
  // Cross-pollinate: only between routes that matured ≥2 rounds
}
// REDUCER: winner + full audit trail, or strongest-proven partial + exact gap
return { ok, archetype: 'search', result,
  ledger: { accepted, rejected, blockedRoutes /* w/ reopenIf */, minority,
            evidence, nextAction },
  observability: { rounds, agents, families, verifierTier, effects } }
```

Everything non-negotiable elsewhere in wfgen stays non-negotiable here: the
reducer emits the ledger, effects are declared, determinism rules hold. The two
genuinely new pieces of state are the **route registry** (richer than review's
`seen` dedup set) and the **floor-based stop**.

Until an example is earned, compose the shape by hand from the two nearest
examples: review-until-dry's loop chassis (rounds, budget, fresh forks,
outer reducer) + design's rival-candidates portfolio, plus the registry.

---

## Upgrade path (ranked, confidence-per-cost)

Each steal was A/B-probed at vignette scale (Sonnet subagents, 42 trials; the raw
run log remains local/ephemeral by repository policy). Headline:
**no steal flipped a verdict — Sonnet's defaults caught every planted trap.**
The measured value is calibration and audit-grade reasons, not detection.

1. **Task-specific trap checklists** (↩ review, design) — compose-time step:
   derive named traps for this task; feed skeptics traps, not just the generic
   three angles. *The only measured A/B win:* under batch dilution the checklist
   arm had 0/3 false positives vs 1/3 default (T2d). **Include carve-outs**
   ("a measured, explained X is NOT this trap"), not just traps.
2. **`notDone` goal contract** (↩ all four examples) — accept/derive an optional
   `args.notDone`, paste into worker prompts, audit survivors against it.
   Zero verdict lift measured (T1/T1h); adopt for ledger-grade reasons. Caution
   (measured): phrase items as **checks to evaluate, never claims** — 2/3 trials
   asserted a conditional contract item as fact.
3. **Equivalent-strength guard** (↩ design) — one judge/adversary prompt line.
   Sonnet judges rejected the owl 8/8 unprompted (T3); keep as insurance for
   weaker judge tiers + sharper rejection reasons.
4. **Blocked-route registry** — new state for loop-shaped workflows; the core of
   a future `search.js`. Measured (T4): the default allocator already avoids dead
   routes; the registry's value is named reopen mechanisms + fresh-family
   seeding — ledger structure and diversity pressure, not rescued judgment.
5. **Multi-round design with delayed grafting** — high-effort design variant;
   needs a real use case first. Its underlying mechanism was probed (T5):
   information hiding alone did NOT decorrelate same-model agents (3/3 identical
   hypotheses); **forced angle assignment** is what works — design.js's `ANGLES`
   stays the load-bearing move, and a future search.js must assign families, not
   merely withhold the favorite.

Items 1–3 are prompt-level and thesis-aligned (contracts at the joins, extended
to the goal). Items 4–5 are structural; gate them on a real search-shaped task.
