#!/usr/bin/env node
// check.mjs — wfgen's ledger-presence smoke check (a light parse-check, not a linter).
// SYNTACTIC, not semantic: it guards the one non-negotiable — every emitted example
// returns a decision-ledger envelope — and that the scripts parse. It is NOT a
// contract linter; it does not validate join semantics.
//
// Usage:  node scripts/check.mjs [file ...]   (defaults to examples/*.js)

import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, basename } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const files = process.argv.slice(2)
const targets = files.length
  ? files
  : readdirSync(join(root, 'examples')).filter(f => f.endsWith('.js')).map(f => join(root, 'examples', f))

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const GLOBALS = ['args', 'agent', 'parallel', 'pipeline', 'phase', 'log', 'budget', 'workflow']
const DESIGN_EQUIV_GUARD = 'Reject any candidate whose key step presupposes a sub-solution as hard as the brief.'

let failed = 0
for (const path of targets) {
  const name = basename(path)
  const src = readFileSync(path, 'utf8')
  const errs = []
  const finalReturn = [...src.matchAll(/\breturn\s*{/g)].at(-1)
  const envelope = finalReturn ? src.slice(finalReturn.index) : ''
  const archetype = envelope.match(/\barchetype:\s*['"]([^'"]+)['"]/)?.[1]

  // 1. parse: strip `export` so the body is a valid async-function body (top-level
  //    return + await are legal there, as they are inside the Workflow harness wrapper).
  try {
    new AsyncFunction(...GLOBALS, src.replace(/export\s+const\s+meta/, 'const meta'))
  } catch (e) { errs.push(`syntax: ${e.message}`) }

  // 2. meta literal with name + description
  if (!/export const meta\s*=/.test(src)) errs.push('missing `export const meta`')
  if (!/name:\s*['"]/.test(src)) errs.push('meta missing name')
  if (!/description:\s*['"]/.test(src)) errs.push('meta missing description')

  // 3. returns a ledger envelope (the non-negotiable) — never a bare synthesize
  if (!envelope) errs.push('no return envelope')
  if (!/\barchetype:/.test(envelope)) errs.push('envelope missing archetype')
  if (!/\bledger:\s*{/.test(envelope)) errs.push('NO DECISION LEDGER in return (the one thing that cannot slip)')
  // accept both `field: x` and shorthand `field,` / `field }`
  for (const field of ['accepted', 'rejected', 'minority', 'nextAction'])
    if (!new RegExp(`\\b${field}\\s*[:,}]`).test(envelope)) errs.push(`ledger missing \`${field}\``)

  // 4. effects declared on the run (record what you touch)
  if (!/\beffects:\s*\[/.test(envelope)) errs.push('observability missing `effects`')

  // 5. review archetype must COMPOSE a skill, not reimplement review
  if (archetype === 'review' && !/(reviewSkill|code-review)/.test(src))
    errs.push('review example does not name a composed review skill')

  // 6. goal-contract seam + design's equivalent-strength guard
  if (!/\bA\.notDone\b/.test(src)) errs.push('goal-contract seam missing `notDone`')
  if (['review', 'design'].includes(archetype) && !/\bA\.traps\b/.test(src))
    errs.push(`${archetype} goal-contract seam missing \`traps\``)
  if (archetype === 'design' && !src.includes(DESIGN_EQUIV_GUARD))
    errs.push('design verifier missing the verbatim equivalent-strength guard')
  if (!/\bgoal_contract_supplied\s*:/.test(envelope))
    errs.push('observability missing `goal_contract_supplied`')

  if (errs.length) { failed++; console.error(`✗ ${name}`); errs.forEach(e => console.error(`    - ${e}`)) }
  else console.log(`✓ ${name}`)
}

console.log(failed ? `\n${failed} file(s) failed the ledger smoke check.` : `\nAll ${targets.length} example(s) pass.`)
process.exit(failed ? 1 : 0)
