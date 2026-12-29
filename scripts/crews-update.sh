#!/usr/bin/env bash
# Moves jbosley/crews onto a new upstream release: rebase, install, build, check, push to the fork.
#   scripts/crews-update.sh          the release matching the installed desktop app
#   scripts/crews-update.sh v0.1.18  that release
# Stops at the first problem and leaves the checkout as it is. Once that is fixed and committed, run
# it again: it carries on from the rebased branch. See docs/user/crews-fork.md.
set -euo pipefail

BRANCH="jbosley/crews"
APP="${T3_APP:-/Applications/T3 Code (Beta).app}"

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }

# In a function, so bash has read all of it before the rebase swaps this file.
main() {
  cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
  export PATH="$HOME/.local/share/vite-plus/bin:$PATH"
  local routes="apps/web/src/routeTree.gen.ts" dist="$PWD/apps/web/dist" git_dir node
  git_dir="$(git rev-parse --absolute-git-dir)"

  if [ -d "$git_dir/rebase-merge" ] || [ -d "$git_dir/rebase-apply" ]; then
    die "a rebase is in progress. Finish it (git rebase --continue) or drop it (git rebase --abort), then run this again."
  fi
  [ "$(git branch --show-current)" = "$BRANCH" ] || die "check out $BRANCH first."
  [ -z "$(git status --porcelain)" ] || die "uncommitted changes. Commit or stash them first."
  command -v vp >/dev/null || die "Vite+ (vp) is not installed. See docs/operations/00_development.md."

  local tag="${1:-}"
  if [ -z "$tag" ]; then
    tag="v$(defaults read "$APP/Contents/Info.plist" CFBundleShortVersionString)" ||
      die "cannot read the version of $APP. Pass the tag instead."
  fi

  say "Fetching upstream tags"
  git fetch --quiet upstream main --tags || die "could not fetch upstream."
  git rev-parse --quiet --verify "refs/tags/$tag^{commit}" >/dev/null ||
    die "upstream has no tag $tag. The app may be a local or preview build."

  # The upstream commit the fork's own commits sit on.
  local first_own base target
  first_own="$(git rev-list --topo-order HEAD --not --remotes=upstream --tags | tail -n 1)"
  [ -n "$first_own" ] || die "$BRANCH has no commits of its own."
  base="$(git rev-parse "$first_own^")"
  target="$(git rev-parse "refs/tags/$tag^{commit}")"

  if [ "$base" != "$target" ]; then
    say "Rebasing $BRANCH onto $tag"
    # The route tree is generated: keep upstream's here, and the build below adds the page back.
    local attributes
    attributes="$(mktemp)"
    echo "$routes merge=keep-upstream" >"$attributes"
    git -c core.attributesFile="$attributes" -c merge.keep-upstream.driver=true \
      rebase --onto "$target" "$base" ||
      die "the rebase onto $tag has conflicts. Resolve them, git rebase --continue, then run this again with $tag."
  elif [ "$(git rev-parse HEAD)" = "$(git rev-parse --quiet --verify "refs/remotes/origin/$BRANCH")" ] &&
    [ -f "$dist/index.html" ]; then
    say "Already up to date: $BRANCH is based on $tag."
    echo "Build folder: $dist"
    return 0
  else
    say "$BRANCH is already on $tag but not built and pushed yet, carrying on"
  fi

  node="$(sed -nE 's/^ *"node": "([0-9.]+)".*/\1/p' package.json | head -n 1)"
  [ -n "$node" ] || die "no exact Node version under engines in package.json."
  run_vp() { vp env exec --node "$node" vp "$@"; }
  # Either one would bake a fixed server address into the build.
  unset VITE_HTTP_URL VITE_WS_URL

  say "Installing dependencies"
  run_vp i || die "the install failed."
  say "Building the web app"
  (cd apps/web && run_vp build) || die "the build failed."
  if [ "$(git status --porcelain)" = " M $routes" ]; then
    git commit --quiet -m "Regenerate route tree" -- "$routes" || die "could not commit $routes."
  fi
  [ -z "$(git status --porcelain)" ] ||
    die "the build changed tracked files. Commit or drop the changes, then run this again with $tag."

  say "Checking the web app"
  (cd apps/web && run_vp exec playwright install chromium-headless-shell) ||
    die "could not install the test browser."
  local log check
  log="$(mktemp)"
  run_vp run check apps/web >"$log" 2>&1 &
  check=$!
  local tests=0
  (cd apps/web && run_vp test run src/components/crews src/components/Sidebar src/components/sidebar src/components/CommandPalette) || tests=$?
  wait "$check" || { cat "$log"; die "format, lint or type errors on $tag."; }
  [ "$tests" = 0 ] || die "crews, sidebar or command palette tests fail on $tag."

  say "Pushing $BRANCH to the fork"
  git push --force-with-lease origin "$BRANCH" || die "the push to the fork was refused."
  say "Done: $BRANCH is on $tag."
  echo "Build folder: $dist"
}

main "$@"
exit
