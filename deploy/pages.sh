#!/bin/sh
# Builds the copy without a server and puts it on the gh-pages branch, which GitHub Pages serves.
# It uses your own git sign-in. The branch holds only the latest files, so the repository stays small.
set -e
cd "$(dirname "$0")/.."
npm run export
at=$(git rev-parse --short HEAD); to=${PAGES_REMOTE:-$(git remote get-url origin)}; name=$(git config user.name || echo Pages); mail=$(git config user.email || echo pages@users.noreply.github.com)
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$mail" commit -qm "Site from $at"
git push -qf "$to" gh-pages
rm -rf .git
echo "Published $at"
