---
title: wfgen V0 — composer for multi-agent Workflow scripts
type: feat
status: built
date: 2026-06-15
---

# wfgen V0 — build plan & decision record

Built from a long design arc: foundation → architecture → 5 GPT Pro extended-thinking
rounds → 2 workflows (scope-revisit, prior-art loot) → deflation. This Architecture
Decision is written to **graduate into an ADR** once dogfooded.

## Architecture Decision

**Approach:** a composer skill whose **four runnable example scripts are the product.**
Classify a task to one of four shapes (understand/design/review/migrate), adapt the
matching example, emit. The foundation — *contracts at the joins* — is carried **by
the examples** (every reducer emits a decision ledger), not by machinery.

**Rejected:** formal IR / `meta.joins` / preflight contract-linter (deflation +
"the orchestrator is an LLM, no runtime IR layer"); loopgen's heavy internals
(primitives/ axis-vocabulary, archetypes/ dir, templates/ assembly engine) — "like
loopgen" means *own-project packaging*, not those internals; bootstrap location
(chose own repo for independence, accepting manual install / no auto codex-pi parity).

**The one thing not cuttable** (GPT Pro round-4 + the loot, converged): the
**decision-ledger reduce** — reconciled as *demonstrated in examples + smoke-checked*,
not *enforced by a linter*. "schema'd returns are enough" is false (format ≠ epistemic).

## Units (all built)

- **U1 SKILL.md** — classify→adapt→emit; verification hierarchy; effort knob; skill-as-stage seam; firing gated. desc 197 ≤200. ✓
- **U2 references** — `script-shape.md` (script skeleton + ledger idiom + canonical envelope + reducer invariant), `borrowed-schemas.md` (FINDING/SCORECARD/PASS-REVISE-BLOCK, QualityRating, convergence predicate, tier→effort map, per-archetype evidence schemas). ✓
- **U3 examples/review-until-dry.js** — FLAGSHIP, composes `/code-review`: loop owns rounds+SEEN-dedup+budget+convergence; fresh-fork rounds; **no nested reducer** but the **outer loop emits a ledger**; fingerprint as public seam + local fallback; high=heterogeneous re-verify. ✓
- **U4 examples/understand.js + design.js** — pipeline→verify→synthesize; reducers emit ledgers (understand cites shards + preserves caveats; design records rejected tradeoffs + minority); verify-once default. ✓
- **U5 examples/migrate.js** — per-item fan-out, inject-ids-in-code (`{...r, item_id}`), `isolation:'worktree'`, effects declared, bounded apply→execute→repair, singleton-fallback (one-item ledger). ✓
- **U6 packaging** — `agents/openai.yaml`, `install.sh` (ln -sfn into claude/codex/pi), `README.md`. Not bootstrap-managed. ✓
- **U7 scripts/check.mjs** — ledger-presence smoke check (syntactic): parses each example, asserts meta + ledger envelope (accepted/rejected/minority/nextAction) + effects + review-composes-a-skill. NOT a contract linter. ✓

## Amendments folded (GPT Pro plan review)

1. U3 "no nested reducer" = don't re-reduce `/code-review`'s fan-out; the **outer loop still has a ledger**. ✓
2. U3 fingerprint = **public seam** (advisory + `sourceSkillVersion`) with local fallback; never depend on internals. ✓
3. U4 synthesize = `verified → reduce → ledger → answer`, never a bare final `agent()`. ✓
4. U5 singleton emits a one-item ledger; id-injection bug fixed (`{...r, item_id}`, id last). ✓
5. U2 per-archetype **evidence schemas** (generic ledger necessary, not sufficient). ✓
6. Canonical envelope + reducer invariant defined once in `script-shape.md`. ✓
7. U7 ledger-presence smoke check guards the non-negotiable. ✓

## Scope boundaries
Not built (deferred / v2 if earned): diagnose mode, route/decide + iterate/repair
archetypes, weighted-Hamming classifier, axis-vocabulary primitives, template-assembly
engine, `meta.joins`, contract linter, formal IR, the `/scope` workflow.json handshake.

## Amendment 2026-07-17 — portfolio-search candidate

Distilled OpenAI's CDC-conjecture prompt (the 64-agent orchestration that produced
the claimed proof) into `references/portfolio-search.md`: a fifth candidate shape —
**fan out rival whole attempts over non-separable work with a hard verifier** —
filling the gap in the decision tree ("coupled → don't fan out" was incomplete).
Documented-not-built; `search.js` gated on a real search-shaped task. Immediate
prompt-level steals for the existing four (notDone goal contract, task-specific
trap checklists, equivalent-strength guard) ranked in that reference. Evidence
caveat recorded there: N=1, no ablation, proof not yet peer-reviewed.

## Lineage
Originality is narrow: **the skill-composition seam + verification-hierarchy-as-knob,
emitted as runnable scripts.** Everything else lifted from prior art (see `references/`).
