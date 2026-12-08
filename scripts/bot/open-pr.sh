#!/usr/bin/env bash
# Check, commit, push and open a pull request for the bot's change on the current bot/ branch.
#   scripts/bot/open-pr.sh "<title>" <body-file>
# Refuses to run on main, refuses changes outside the content files, and runs the content check first.
set -euo pipefail
cd "$(dirname "$0")/../.."

title="${1:?usage: open-pr.sh \"<title>\" <body-file>}"
body="${2:?usage: open-pr.sh \"<title>\" <body-file>}"
[ -f "$body" ] || { echo "body file $body not found" >&2; exit 2; }

branch="$(git rev-parse --abbrev-ref HEAD)"
[[ "$branch" == bot/* ]] || { echo "not on a bot/ branch (on $branch); run start-branch.sh first" >&2; exit 1; }

# Paths the bot may change. Code, styles and config stay Kiya's.
allowed='^(content/[a-z-]+\.json|public/[A-Za-z0-9._-]+\.(png|jpe?g|webp|avif)|app/work/[a-z0-9-]+/page\.mdx|scripts/bot/ignore\.json)$'
changed="$(git status --porcelain --untracked-files=all | sed -E 's/^.. //; s/.* -> //')"
[ -n "$changed" ] || { echo "nothing to commit" >&2; exit 1; }
bad="$(printf '%s\n' "$changed" | grep -Ev "$allowed" || true)"
if [ -n "$bad" ]; then
  echo "refusing: these paths are outside what the bot may change:" >&2
  printf '  %s\n' $bad >&2
  exit 1
fi

node scripts/bot/check-content.mjs

printf '%s\n' "$changed" | xargs git add --
git commit --quiet -m "$title"
git push --quiet -u origin "$branch"

gh label create bot --color 8BA67E --description "Opened by Kiya's portfolio bot" >/dev/null 2>&1 || true
gh pr create --base main --head "$branch" --title "$title" --body-file "$body" --label bot
