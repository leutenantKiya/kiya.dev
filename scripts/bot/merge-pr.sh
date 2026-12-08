#!/usr/bin/env bash
# Merge a bot pull request after Kiya approved it in chat.
#   scripts/bot/merge-pr.sh <number>
# Only merges PRs labelled "bot", only when every check has passed, and squashes them into main.
set -euo pipefail
cd "$(dirname "$0")/../.."

pr="${1:?usage: merge-pr.sh <number>}"
[[ "$pr" =~ ^[0-9]+$ ]] || { echo "PR number must be digits" >&2; exit 2; }

field() { gh pr view "$pr" --json "$1" --jq "$2"; }
state="$(field state .state)"
[ "$state" = OPEN ] || { echo "PR #$pr is $state, not open" >&2; exit 1; }
[ "$(field labels '[.labels[].name] | index("bot") != null')" = true ] || {
  echo "PR #$pr is not a bot PR; merge it on GitHub instead" >&2
  exit 1
}
[ "$(field mergeable .mergeable)" != CONFLICTING ] || { echo "PR #$pr has merge conflicts" >&2; exit 1; }

# Every check must have finished and passed (the Vercel preview build is one of them).
# gh pr checks exits 0 when all passed, 8 while some are pending, 1 when one failed.
set +e
gh pr checks "$pr" >/dev/null 2>&1
checks=$?
set -e
if [ "$checks" -ne 0 ]; then
  [ "$checks" -eq 8 ] && echo "checks on PR #$pr are still running" >&2 || echo "checks on PR #$pr failed:" >&2
  gh pr checks "$pr" >&2 || true
  exit 1
fi

gh pr merge "$pr" --squash --delete-branch
echo "merged $(field url .url)"
