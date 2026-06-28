# Emitted-script shape + the ledger idiom

The dialect every wfgen-emitted Workflow script follows — the de-facto shape of a
deterministic dynamic-Workflow script, plus the determinism rule that makes runs
resumable.

## The skeleton

```js
// 1. Leading HOW-TO-RUN comment (what args it takes, ultracode on/off forms).
// Workflow scripts are plain JS: NO Date.now / Math.random / new Date
// (they break resume — pass timestamps via args, vary by index instead).

export const meta = {           // 2. pure literal — no vars, calls, or interpolation
  name: '<name>',
  description: '<one line>',
  phases: [{ title: '...' }],
}

const A = (typeof args === 'string' ? JSON.parse(args) : args) || {}   // 3. args + defaults
const EFFORT = A.effort || 'med'
const INTENT = A.intent || ''      // optional author/user goal; context, not proof

const FINDING = { type: 'object', additionalProperties: false, required: [...], properties: {...} }  // 4. schema consts

function preflight(x) { /* cheap regex/string gate; runs before any agent; fail-closed */ }  // 5.

phase('...')                    // 6. orchestration body: parallel()/pipeline()/agent()/log()
// ... reducers go through reduceWithContract (below)

return {                        // 7. canonical envelope (see below)
  ok, archetype, effort, result, ledger, observability,
}
```

## The reducer invariant

> Any step that **combines / filters / selects / summarizes / deduplicates /
> accepts / rejects / passes worker output downstream is a reducer** and must
> produce or update a **decision ledger.** Never `return await agent("synthesize…")`.

## Intent context

If the task supplies author/user intent, thread it into reviewer, verifier, and
migration prompts as `args.intent`. Treat intent as **context, not proof**: it helps
workers distinguish deliberate choices from mistakes, but execution/evidence still
wins. If intent is absent, say so explicitly and instruct workers to infer cautiously
rather than invent product requirements.

## The ledger idiom (inline, copyable — not a runtime framework)

```js
// Keep this in the emitted script itself (self-contained — Workflow runs it inline).
async function reduceWithContract({ id, inputs, verify, reduce, schema, phase }) {
  // verify() returns { kept[], dropped[] } — the verification tier (execution > … > consensus)
  const { kept, dropped } = verify ? await verify(inputs) : { kept: inputs, dropped: [] }
  const decision = await reduce(kept)           // reduce() MUST return a DecisionLedger-shaped object
  const ledger = {
    id,
    accepted:  decision.accepted  ?? kept,
    rejected:  decision.rejected  ?? dropped,
    conflicts: decision.conflicts ?? [],
    minority:  decision.minority  ?? [],         // credible dissent / high-severity singletons — preserved, never dropped
    evidence:  decision.evidence  ?? [],
    nextAction: decision.nextAction ?? 'accept', // accept | retry | revise | block | escalate
  }
  return { result: decision.result, ledger: schema ? schema_ok(ledger) : ledger }
}
// schema validation is advisory here (no runtime validator in-loop); the parse-check
// in scripts/check.mjs is the structural guard. Keep schema_ok a light shape assert.
```

**Singleton fallback:** an item that clusters with nothing becomes its own one-item
ledger entry (`accepted:[item]`, everything else empty) — it does **not** bypass the
ledger. "Reduce never silently drops a finding" is the contract.

**Inject ids in CODE, never trust the agent to echo them.** Fan out one agent per
item, keep the schema clean, spread the id back — id LAST so a stray `r.item_id`
can't clobber it:

```js
items.map(it => () => agent(prompt(it), { schema }).then(r => ({ ...r, item_id: it.id })))
```

## The canonical return envelope

```js
{
  ok: boolean,
  archetype: 'understand' | 'design' | 'review' | 'migrate',
  effort: 'low' | 'medium' | 'high',
  result: unknown,                  // the answer / merged artifact
  ledger: {                         // the decision record — "what we accepted and why; what we dropped"
    accepted, rejected, conflicts, minority, evidence,
    nextAction: 'accept' | 'retry' | 'revise' | 'block' | 'escalate',
  },
  observability: { rounds?, agents?, verifierTier?, effects?, isolation?, intent_supplied? },
}
```

Always emit `observability.effects` (what side-effecting tools fanned out) and, for
worktree work, `observability.isolation` — "record what you drop" extends to "record
what you touched."
