#!/usr/bin/env bash
# Every gate of CI's `checks` job: npm run check
# The first four don't depend on each other, so they run at the same time. The build comes after
# them because it rewrites the generated search index. Prints the output of whatever fails.
set -uo pipefail
cd "$(dirname "$0")/.."
logs="$(mktemp -d)"
trap 'rm -rf "$logs"' EXIT
failed=""
report() { # name, exit code
  if [ "$2" = 0 ]; then echo "ok    $1"; else echo "FAIL  $1"; cat "$logs/$1"; failed=1; fi
}

names=(typecheck lint test validate:data)
pids=()
for name in "${names[@]}"; do
  npm run -s "$name" >"$logs/$name" 2>&1 &
  pids+=($!)
done
for i in "${!names[@]}"; do
  wait "${pids[$i]}"
  report "${names[$i]}" $?
done
[ -z "$failed" ] || exit 1

for name in build check:bundle; do
  npm run -s "$name" >"$logs/$name" 2>&1
  report "$name" $?
  [ -z "$failed" ] || exit 1
done
