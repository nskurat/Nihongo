#!/usr/bin/env bash
# Lands a pull request once its checks pass, then tidies up the local checkout:
#
#   npm run land -- <PR number> [--keep]
#
# 1. Waits for the PR's `checks` and `smoke` jobs; stops if any check fails or the PR conflicts.
# 2. Merges exactly the commit they passed on (merge commit).
# 3. Fast-forwards local main, if the root checkout is on it with no tracked changes.
# 4. Waits for the Pages deploy of that merge and says how it ended.
# 5. Removes the PR branch's worktree if it has no uncommitted changes, and the merged local
#    branch. --keep leaves both, for a session that goes on to its next PR in the same worktree.
#
# Without --keep, the worktree it was started from may be gone afterwards: make it the last
# command there. Run it only when the owner has said to merge.
set -euo pipefail

REQUIRED="checks smoke" # job names in .github/workflows/ci.yml
poll="${LAND_POLL_SECONDS:-15}"

pr=""; keep=""
for a in "$@"; do
  case "$a" in
    --keep) keep=1 ;;
    *[!0-9]*|"") echo "unknown argument: $a"; exit 1 ;;
    *) pr="$a" ;;
  esac
done
[ -n "$pr" ] || { echo "usage: npm run land -- <PR number> [--keep]"; exit 1; }

root="$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd -P)"
cd "$root"

branch="$(gh pr view "$pr" --json headRefName -q .headRefName)"
echo "PR $pr ($branch): waiting for checks"

# Reads each check itself: `gh pr checks` can say "no checks", or list only some, right after a push.
verdict=""; head=""; states=""
for _ in $(seq 120); do
  seen="$(gh pr view "$pr" --json headRefOid,mergeable,statusCheckRollup -q '
    .headRefOid, .mergeable, (.statusCheckRollup[]
      | (.name // .context) + "=" + (if (.conclusion // "") != "" then .conclusion else (.state // .status // "PENDING") end))' || true)"
  head="$(sed -n 1p <<<"$seen")"
  [ "$(sed -n 2p <<<"$seen")" != CONFLICTING ] || { echo "conflicts with main: not merging"; exit 1; }
  states="$(sed 1,2d <<<"$seen")"
  if grep -qE '=(FAILURE|ERROR|CANCELLED|TIMED_OUT|ACTION_REQUIRED|STARTUP_FAILURE|STALE)$' <<<"$states"; then
    verdict=fail; break
  fi
  waiting=""
  for name in $REQUIRED; do grep -qx "$name=SUCCESS" <<<"$states" || waiting=1; done
  if [ -z "$waiting" ] && ! grep -vqE '=(SUCCESS|NEUTRAL|SKIPPED)$' <<<"$states"; then
    verdict=pass; break
  fi
  sleep "$poll"
done
echo "checks: $(tr '\n' ' ' <<<"$states")-> ${verdict:-timed out}"
[ "$verdict" = pass ] || { echo "not merging"; exit 1; }

# The merge's own exit code is not enough either way; the PR's state is what counts.
gh pr merge "$pr" --merge --match-head-commit "$head" || true
state="$(gh pr view "$pr" --json state -q .state)"
[ "$state" = MERGED ] || { echo "PR $pr is $state: not merged (a newer commit also stops it)"; exit 1; }
merge="$(gh pr view "$pr" --json mergeCommit -q .mergeCommit.oid)"
echo "merged as ${merge:0:7}"

git fetch -q origin
clean() { [ -z "$(git -C "$1" status --porcelain "${@:2}")" ]; }

# A PR built in the root checkout itself: go back to main there.
if [ -z "$keep" ] && [ "$(git branch --show-current)" = "$branch" ] && clean . ; then git switch -q main; fi
if [ "$(git branch --show-current)" = main ] && clean . --untracked-files=no; then
  if git merge -q --ff-only origin/main; then echo "local main is at $(git rev-parse --short HEAD)"
  else echo "local main could not fast-forward: left as it is"; fi
else
  echo "root checkout is not on a clean main: left as it is"
fi

# A failed deploy does not undo the merge, so it is reported and sets the exit code at the end.
deploy=""
for _ in $(seq 40); do
  deploy="$(gh run list --workflow deploy.yml --commit "$merge" --limit 1 --json status,conclusion \
    -q '.[0] | select(.status == "completed") | .conclusion' || true)"
  [ -z "$deploy" ] || break
  sleep "$poll"
done
echo "deploy: ${deploy:-not finished; see gh run list --workflow deploy.yml}"

if [ -z "$keep" ]; then
  wt="$(git worktree list --porcelain | awk -v b="branch refs/heads/$branch" '/^worktree /{w=substr($0,10)} $0==b{print w}')"
  if [ -n "$wt" ] && [ "$wt" != "$root" ]; then
    if clean "$wt" && git worktree remove "$wt"; then echo "removed worktree $wt"
    else echo "kept worktree $wt: it has uncommitted changes"; fi
  fi
  if git branch -d "$branch" >/dev/null 2>&1; then echo "deleted local branch $branch"; fi
fi
[ "$deploy" = success ]
