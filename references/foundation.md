# wfgen — Foundation

The conceptual spine for `wfgen`: a skill that **composes ready-to-run multi-agent
Workflow scripts** for the ultracode Workflow tool (deterministic JS orchestration
of many LLM subagents — `agent()` / `parallel()` / `pipeline()` / `phase()`, schema'd
structured returns, optional git-worktree isolation, budget-scaled effort).

`wfgen` is the **workflow-family sibling of `loopgen`**. loopgen composes autonomous
*loop* prompts; wfgen composes *workflow* scripts. Same job shape — classify a task,
compose from a primitive vocabulary, emit with provenance — different engine.

---

## The anchor structure (mirroring loopgen)

loopgen anchors on a matched pair, each playing a distinct role:

| role | loopgen | wfgen |
|---|---|---|
| **execution model** (how it runs) | Ralph — stateless iteration, state externalized to artifacts | typed dataflow over stateless workers; the orchestrator script holds state and *schedules*, it is not the source of truth |
| **honesty oracle** (what keeps it from fooling itself) | Karpathy — a frozen, ungameable held-out metric to converge against | **contracts at the joins** — each artifact is accepted only when it satisfies an explicit contract (execution / verifier / invariant / citation / diff / human gate); consensus is the *weakest* contract, not the oracle |

loopgen's native motion is **iterate-to-convergence over time**. wfgen's is
**decompose → verify-at-the-joins → reduce**, gated by *dependency topology* (how
separable the task is), not by a naive "breadth" slogan.

---

## The single principle

> **A workflow is only as trustworthy as the externalized contracts at its joins.**

Breadth, parallelism, agent count, debate, worktrees, schemas, and budget are all
secondary. The core question at every join is: *what makes it valid to accept,
reject, merge, or retry this artifact?* If the answer is "the orchestrator thinks
so," the foundation is weak. If it is "this node satisfied an explicit contract,"
the foundation is strong.

Reframed thesis (the load-bearing sentence):

> Workflows **allocate test-time compute across a typed, replayable dependency
> graph**; confidence comes from **contract-satisfying joins, external verification,
> and measured diversity** — not from agent count or nominal independence.

---

## The corrected anchors

This foundation was stress-tested (GPT Pro extended-thinking, 2026-06-14). The naive
v0 ("decompose to confidence over breadth; independence is the oracle") was corrected
on every axis:

| anchor | naive v0 | corrected |
|---|---|---|
| **Axis** | loop=time / workflow=breadth | **dependency topology** — is the task separable into subproblems with *checkable interfaces*? "Breadth" overuses fan-out on coupled work (coding, architecture, design synthesis). Loops and workflows are different *control surfaces*, not reasoning modes; loops fan out, workflows nest loops (evaluator-optimizer). |
| **Engine** | orchestrator–worker fan-out | **typed dataflow + explicit reduce contracts.** Orchestrator-worker says *who delegates*, not *what's correct*. The reduce step is part of the computation, not a clerical merge. The orchestrator is a **scheduler over artifacts/contracts/verifiers/escalation**, not the source of truth (it is itself a failure point). |
| **Honesty** | independence is the oracle | **contracted verification > consensus.** Independence is a *weak evidence amplifier*: same-base-model agents share correlated failure modes (a judge-panel study found 9 frontier judges behaved like ~2 independent votes, 8–22 pts below the independent ideal). Grounding hierarchy below. |
| **Scaling** | budget → more agents (fixed fleet) | **adaptive effort, not a fixed fleet.** More agents scale *coverage*, not correctness; a fixed fleet wastes money on easy tasks and can make adversarial ones worse. Spend on verification depth, difficulty-matched allocation, and heterogeneous (cross-model) jurors. |

### The verification grounding hierarchy (strongest → weakest)

1. **Execution** — tests pass, code runs, the diff applies (the only *hard* oracle a workflow can manufacture).
2. **Generator–verifier asymmetry** — a separate verifier/process-supervisor checks the generator's output (cheaper to check than to produce).
3. **Tool / ground-truth grounding** — citations resolve, tool output confirms, external source agrees.
4. **Heterogeneous review** — *different* model family / evidence / objective / stricter acceptance contract (not N copies of the same model).
5. **Calibrated judges** — LLM-as-judge with position-bias controls.
6. **Bare consensus** — N agents agree. The weakest signal; a *fallback*, never relabeled as "verified."

Where no executable check exists, expose **lower-confidence modes** (triangulation,
heterogeneous review, human escalation, explicit uncertainty) — never launder
"three agents agree" into "verified."

---

## The four anchors the naive version was missing

1. **Decomposition quality is the true bottleneck.** Fan-out *amplifies* the cut: a
   bad decomposition yields locally-correct, globally-inconsistent output (every unit
   passes, the whole is wrong). Decomposition is a **first-class, reviewed artifact**,
   not a hidden prompt step. This is why a **decomposition step feeds `wfgen`** — an
   upstream scoper (a `/scope`-style skill, if you have one) owns the cut; wfgen
   enforces the joins over its units.
2. **Synthesis/reduce is its own hard problem.** The reducer is a *decision procedure
   under uncertainty*, not a summarizer: it must decide which claims survive, which
   minority report is right, and whether to **refuse to decide**. The final answer can
   be worse than the best worker (averaging incompatible proposals, dropping correct
   dissent, converting uncertainty into fluent confidence).
3. **Provenance / replayability.** Deterministic *control flow* ≠ deterministic
   *truth*. Value is artifact-level: log every node's input, output schema, tool
   result, model version, budget, verifier verdict, and diff — replayable — or "the
   workflow failed" is indistinguishable from "one hidden worker hallucinated and the
   reducer trusted it." Worktrees isolate writes; they do not solve semantic merges.
4. **Escalation is a primitive, not an afterthought.** A principled workflow knows
   when to stop, expand, verify, loop, or ask a human: run one worker → check
   confidence/evidence → fan out only if uncertainty remains → escalate to
   tools/tests/human if disagreement is irreducible.

---

## The effort knob (the lever)

wfgen exposes **one user-facing intensity dial**, analogous to a model's
`reasoning_effort` / thinking-mode — *not* a raw worker count. The knob sets intent;
adaptive policy spends it:

- **low** — one worker + a cheap check; minimal fan-out.
- **medium** — fan-out across the natural decomposition + verifier-tier checks.
- **high** — deeper verification tiers, cross-model jurors, higher loop-until-dry
  threshold, budget-saturating *where uncertainty/value justifies it*.

The knob's contract: it raises the **ceiling and the verification tier**, and the
workflow allocates adaptively underneath (difficulty-matched). "I have spare tokens"
buys *contracts and cross-model checks*, never N clones of the same model — because
correlated errors mean clones ≈ one vote.

---

## Crystallization

> wfgen composes a **typed, replayable dependency graph that allocates compute
> adaptively and accepts each artifact only when it satisfies an explicit join
> contract — execution first, consensus last.** Decomposition quality (upstream, an
> external scoper) and synthesis-under-uncertainty (downstream, the reduce) are the
> two places correctness is won or lost.

---

## V0 lock (2026-06-15) — the ledger correction

The aggressive deflation cut nearly everything to a V0 of *4 example scripts +
verification-hierarchy guidance + an effort knob.* Two independent reviews (GPT Pro
round-4 + the prior-art loot) agreed every cut was safe **except one**: the
**decision-ledger reduce** is not deferrable. *"schema'd returns are enough" is false
— schemas are format discipline, not epistemic discipline.* A bare
`agent("synthesize these")` launders unverified worker output into fluent truth.

The reconciliation that keeps the deflation intact: the ledger lives **in the example
scripts** (the demonstrated reduce shape), guarded by a **syntactic smoke check**
(`scripts/check.mjs`) — *not* by a formal IR, `meta.joins`, or a contract linter
(all cut). The examples set the copying grammar; "the examples are the product."

**Cut and staying cut (v2 if earned):** formal contract IR, `meta.joins`, preflight
contract-linter, weighted-Hamming classifier, axis-vocabulary `primitives/`,
`archetypes/` dir, template-assembly engine, route/decide + iterate/repair archetypes,
full diagnose mode. **Kept:** the ordered verification hierarchy, effects-per-agent,
the decision-ledger-in-every-reducer, the effort knob, the skill-composition seam.

So the buildable V0 truth, narrower than the crystallization above but real:

> wfgen = **four opinionated runnable example scripts whose reducers emit decision
> ledgers + a verification-hierarchy effort knob + a skill-composition seam.** The
> contracts live in the examples, not in machinery.
