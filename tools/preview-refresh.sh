#!/usr/bin/env bash
# Rebuild the branch and refresh the test URL:
#   https://raw.githack.com/ahmedshaban-blip/playshots/instinct/preview/dist/index.html
# The build branch holds dist only and is never merged into main.
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCH=$(git branch --show-current)
[ "$BRANCH" = "instinct/preview" ] && { echo "run this from the work branch, not from instinct/preview"; exit 1; }
git diff --quiet || { echo "commit your work on $BRANCH first"; exit 1; }
npm run build >/dev/null
git checkout -q -B instinct/preview "$BRANCH"
git add -f dist
git commit -q -m "preview build of $BRANCH @ $(git rev-parse --short "$BRANCH")" || echo "no build change"
GIT_SSH_COMMAND='ssh -i /tmp/ssh/k -o StrictHostKeyChecking=no -o IdentitiesOnly=yes' \
  git push -f git@github.com:ahmedshaban-blip/playshots.git instinct/preview:instinct/preview
git checkout -q "$BRANCH"
echo "preview refreshed from $BRANCH"
