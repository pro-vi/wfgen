# Best practices for dynamic workflows

The taste wfgen's examples encode — how to use the dynamic Workflow runtime (the
deterministic JS that fans out subagents via `agent` / `parallel` / `pipeline` /
`phase` / `budget`) *well*. Each is a practice, with the failure it prevents.

## Shape

1. **Pipeline by default; barrier only when a stage needs all prior results.**
   `parallel()` is a barrier — the fast items wait for the slowest. `pipeline()`
   streams each item through all stages independently. Reach for a barrier only to
   dedup/merge across the full set, early-exit on a zero count, or compare items to
   each other. *Prevents: wasting the fast workers' wall-clock.*

2. **Don't fan out tightly-coupled work.** Fan-out *amplifies the decomposition* —
   a bad cut yields locally-correct, globally-inconsistent output (every unit passes,
   the whole is wrong). Only fan out separable subproblems with checkable interfaces;
   one decision that touches everything should stay a single agent. *Prevents:
   confident, fragmented garbage.*

3. **Match the shape to the oracle, not to "breadth."** What ground truth is
   available decides the shape: execution (tests) → migrate; citations → understand;
   a reviewer → review; criteria + judges → design.

## Trust (the load-bearing half)

4. **Verify before you accept. Never `return await agent("synthesize these")`.**
   Every step that combines/filters/selects/dedups/accepts/rejects worker output is a
   *reducer*, and it must emit a **decision ledger** — `{accepted, rejected, conflicts,
   minority, evidence, nextAction}`. *Prevents: a fluent reducer laundering unverified
   output into final truth — the single most common failure.*

5. **Schemas are format discipline, not truth.** A schema proves a worker returned
   `{claim, evidence, confidence}`; it cannot prove the claim is true or the evidence
   sufficient. There is no in-loop validator — the schema is a *target shape* the
   reducer reads. Do the trust work in the reduce, not the schema.

6. **Spend the strongest available verifier; consensus is the weakest.** Tier order:
   **execution > separate verifier > tool/ground-truth > heterogeneous (different
   model/evidence) > judge > bare consensus.** N same-model agents agreeing ≈ one vote
   (correlated errors). Run cheap deterministic gates (regex/string preflight) **first
   and fail-closed**; run the judge **last**, and re-ground any blocking finding it
   *introduces* in a fresh fork (post-judge hallucination gate).

7. **Reduce never silently drops.** Singleton fallback: an item that clusters with
   nothing becomes its own one-item ledger entry. Preserve the minority/dissent — the
   serious thing found *once* must survive, not get averaged away.

8. **Thread intent as context, not proof.** If the caller supplies author/user intent,
   pass it into review, verifier, and migration prompts so deliberate choices aren't
   misclassified as mistakes. Execution/evidence still wins; missing intent must be
   explicit, not silently invented.

9. **Contract the goal, not just the joins.** Derive optional `notDone` near-miss
   checks and task-specific `traps`; show them to workers and verifiers as checks to
   evaluate, never facts to assume. Pair every trap with a legitimate carve-out, state
   contract absence explicitly, and record an unexplained state change as
   `cause: unknown` rather than inventing a mechanism. *Prevents: accepting a polished
   near-miss or turning a conditional into fabricated ledger evidence.* Any contract
   injected into a prompt must remain traceable through the reducer into the envelope:
   preserve its outcomes in the ledger and flag it as `goal_contract_supplied` in
   observability. See the
   [CDC-steal evidence summary](portfolio-search.md#upgrade-path-ranked-confidence-per-cost).

## Effort & budget

10. **Effort raises verification depth, not worker count.** One knob (low/med/high)
    buys deeper verification + cross-model jurors + more rounds — not N clones of the
    same worker. Map it to a budget policy with a *floor* (risk-driven minimum: if tests
    are cheap and available, run them even at low effort) and a *ceiling* (cost/latency).

11. **Guard loops on budget, and log what you drop.** `while (budget.total &&
    budget.remaining() > floor)`. Never silently truncate — if you cap coverage,
    `log()` what was left out, so "we covered everything" doesn't become a lie.

12. **Loop-until-dry only for unknown-size discovery — and it floods at scale.** Stop
    on K consecutive dry rounds + hard `maxRounds` + budget floor + two-strikes
    (same finding rounds N and N+2 → escalate, don't auto-patch). Default
    understand/synthesis tasks to **verify-once**, not loop.

## Determinism, effects, provenance

13. **No `Date.now` / `Math.random` / `new Date`.** They break resume. Pass timestamps
    via `args`; vary candidates by index. Keep results keyed by call-path so a resumed
    run returns the right cached result, not a sibling's.

14. **Inject identifiers in code; never trust the agent to echo them.** Fan out one
    agent per item, keep the schema clean, spread the id back **last**:
    `agent(p, {schema}).then(r => ({ ...r, item_id: it.id }))`.

15. **Isolation is effects-triggered, not default.** Read-only is the safe default
    (agents return data; nothing auto-applies). Use `isolation:'worktree'` for parallel
    file mutation. For irreversible/external effects (API/DB/shell), declare the effect
    on the `agent()` call and gate it **before** the call (dry-run / human) — a
    join-level gate after the fact is too late.

16. **Return an observability envelope.** Emit `{ok, archetype, effort, result,
    ledger, observability:{rounds, agents, verifierTier, effects, isolation,
    intent_supplied?, goal_contract_supplied}}` — so a run is auditable, and "it
    failed" is distinguishable from "one hidden worker hallucinated and the reducer
    trusted it."

## Operating

17. **It runs in the background — don't poll.** You're notified on completion. Read
    each phase's result before deciding the next; chain several focused workflows
    rather than one mega-script.

18. **Compose existing skills as units; don't reimplement them.** `agent()` can invoke
    a Skill. The loop owns convergence/verify/reduce; the skill owns its own pass. If
    the composed skill is *itself* a fan-out orchestrator, don't nest a second reducer
    over it — consume its already-merged output.
