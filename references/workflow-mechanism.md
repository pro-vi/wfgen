# Workflow mechanism — official / blog breakdown

How the ultracode Workflow tool actually works, grounded in public Anthropic
sources. The tool itself isn't separately documented, but its mechanism is the
union of three official references — and they map 1:1 onto its primitives.

---

## (a) The patterns — *Building effective agents* (Anthropic)

The load-bearing distinction:

> **Workflows** = "LLMs and tools orchestrated through **predefined code paths**."
> **Agents** = "LLMs dynamically direct their own processes and tool usage."

The Workflow tool is squarely the *workflow* side — the JS script **is** the
predefined code path. Its five named patterns map directly onto the tool's
primitives:

| pattern (Anthropic) | what it is | wfgen / Workflow primitive |
|---|---|---|
| **Prompt chaining** | sequential steps, each on the prior output, with gates | sequential `agent()` calls / `pipeline` stages |
| **Routing** | classify input → specialized downstream path | conditionals in the script |
| **Parallelization** | *sectioning* (split independent subtasks) + *voting* (run same task N times) | `parallel()` |
| **Orchestrator-workers** | central LLM decomposes *dynamically*, delegates, synthesizes | the script-as-orchestrator |
| **Evaluator-optimizer** | generate ↔ critique loop until criteria met | loop-until-dry / the verify stage |

Settles a foundational point: **evaluator-optimizer and voting are first-class
patterns**, so loops nest inside workflows — "workflow ≠ single-shot fan-out."

Source: <https://www.anthropic.com/engineering/building-effective-agents>

---

## (b) The engine + economics — *How we built our multi-agent research system*

Mechanism: lead agent analyzes → spawns parallel subagents (each gets "an objective,
output format, guidance on tools/sources, and clear task boundaries") → synthesizes →
a separate CitationAgent attributes sources.

Hard numbers and rules (these become wfgen design constraints):

- **~15× the tokens** of a chat (agents broadly ~4×). "Multi-agent systems require
  tasks where the value is high enough to pay for the increased performance."
- Lead+subagents (Opus lead, Sonnet subagents) **beat single-agent Opus by 90.2%**
  on breadth-first tasks; parallelism **cut research time up to 90%**.
- **Helps:** breadth-first queries, information exceeding one context window,
  interfacing with many complex tools.
- **Hurts:** tasks needing **shared context or many dependencies** — "most coding
  tasks involve fewer truly parallelizable tasks than research." (→ the
  dependency-topology axis.)
- **Delegation must be prompt-engineered** with per-difficulty scaling rules:
  "simple fact-finding → 1 agent, 3–10 tool calls; direct comparisons → 2–4 subagents,
  10–15 calls each." (→ the adaptive effort knob, not a fixed fleet.)
- **"Errors compound"** in long runs → durable execution + checkpoint/resume.
  (→ provenance/replayability anchor.)
- Non-deterministic behavior demands **full production tracing**. (→ provenance.)

Source: <https://www.anthropic.com/engineering/multi-agent-research-system>

---

## (c) The runtime primitive — Claude Agent SDK

`@anthropic-ai/claude-agent-sdk` is what actually spawns and drives subagents — the
concrete runtime the patterns compile to:

- `query()` — the core driver; streaming-input mode for mid-run follow-ups.
- Subagents — `ListSubagents` / `GetSubagentMessages`; fork/session options.
- `query.interrupt()` — abort a turn without ending the session (→ escalation).
- MCP server config, hooks, permission modes, `SDKMessage` union.

It's widely adopted in production agent harnesses (streaming input, mid-run
`interrupt()`, worker-thread-hosted sessions).

So: the Workflow tool ≈ **a deterministic script over the Agent SDK, shaped by the
*Building effective agents* patterns, with the orchestration economics of the
multi-agent research system.**

Source: <https://docs.claude.com/en/api/agent-sdk/overview>

---

## How this corroborates the foundation

The official sources independently confirm the corrected anchors in `foundation.md`:

- 15× tokens + "value must justify spend" + per-difficulty scaling → **adaptive
  effort knob** (not a fixed fleet).
- "errors compound" + durable execution + tracing → **provenance / replayability** +
  **escalation**.
- "poor fit when agents need shared context / many dependencies" → **dependency-
  topology axis** + **decomposition-quality** bottleneck.
- evaluator-optimizer + voting as distinct patterns → **loops nest inside workflows**.

---

## Sources

- Building effective agents — <https://www.anthropic.com/engineering/building-effective-agents>
- How we built our multi-agent research system — <https://www.anthropic.com/engineering/multi-agent-research-system>
- Claude Agent SDK overview — <https://docs.claude.com/en/api/agent-sdk/overview>
