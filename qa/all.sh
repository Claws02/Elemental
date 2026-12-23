#!/usr/bin/env bash
# Every browser probe CI runs, on this machine: CI's own groups, `JOBS` at a time (3; about one per core, less one).
#   npm run serve &  bash qa/all.sh            all of them
#   bash qa/all.sh arena                       only the groups with that in their name or probes
# Each group's output stays in qa/shots/log-<group>.txt.
cd "$(dirname "$0")/.." || exit 1
mkdir -p qa/shots; t=$SECONDS
sed -n 's/^ *- group: *//p' .github/workflows/ci.yml > qa/shots/.g; sed -n 's/^ *probes: \(.*[a-z0-9]\)$/\1/p' .github/workflows/ci.yml > qa/shots/.p
paste -d' ' qa/shots/.g qa/shots/.p | grep -- "${1:-.}" | PROBE_TIMEOUT=${PROBE_TIMEOUT:-900} xargs -P "${JOBS:-3}" -d '\n' -I{} bash -c '
  set -- {}; g=$1; shift; s=$SECONDS; if bash qa/run.sh "$@" > "qa/shots/log-$g.txt" 2>&1; then echo "ok    $g in $((SECONDS - s)) s"; else echo "FAIL  $g in $((SECONDS - s)) s"; grep "  FAIL\|FAILED\|Error" "qa/shots/log-$g.txt" | cut -c1-300; exit 1; fi'
rc=$?; echo "== $((SECONDS - t)) s: $([ $rc = 0 ] && echo ALL PASS || echo SOME FAILED)"; exit $rc
