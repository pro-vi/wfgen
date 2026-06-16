#!/usr/bin/env bash
# wfgen install — symlink this skill into Claude / Codex / pi (mirrors loopgen).
# wfgen is its OWN repo, not bootstrap-managed; run this after cloning/pulling.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NAME="wfgen"

link() {
  local target_dir="$1"
  [[ -d "$target_dir" ]] || { echo "skip (no dir): $target_dir"; return 0; }
  local dest="$target_dir/$NAME"
  if [[ -e "$dest" && ! -L "$dest" ]]; then echo "skip (not a symlink): $dest"; return 0; fi
  ln -sfn "$SRC" "$dest"
  echo "linked: $dest -> $SRC"
}

link "$HOME/.claude/skills"
link "$HOME/.codex/skills"
link "$HOME/.pi/agent/skills"

echo "running ledger smoke check..."
node "$SRC/scripts/check.mjs"
echo "wfgen installed. /wfgen available next session (composing; firing is ultracode-gated)."
