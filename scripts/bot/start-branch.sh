#!/usr/bin/env bash
# Start a bot change on a fresh branch from the latest main.
#   scripts/bot/start-branch.sh <short-slug>      e.g. genesis-status
set -euo pipefail
cd "$(dirname "$0")/../.."

slug="${1:?usage: start-branch.sh <short-slug>}"
[[ "$slug" =~ ^[a-z0-9-]+$ ]] || { echo "slug must be lowercase letters, digits and dashes" >&2; exit 2; }

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "the working tree has uncommitted changes; finish or discard them first:" >&2
  git status --short >&2
  exit 1
fi

git fetch --quiet origin main
branch="bot/$(date +%Y%m%d)-$slug"
git switch --quiet -C "$branch" origin/main
echo "$branch"
