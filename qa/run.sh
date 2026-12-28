#!/usr/bin/env bash
# Run the named browser probes one after another; every one runs, whatever the
# others do; fails if any failed. The server must be up (npm run serve).
#   bash qa/run.sh smoke core lesson
#   bash qa/run.sh training:1,2,3        only those parts of one
#   LANES=2 bash qa/run.sh …             two at a time, for a machine with four cores
# They draw about one picture a second (qa/thin.js), so the game runs near a phone's speed on a machine
# without a graphics card; except the ones that judge their pictures. THIN=0 draws everything, as slowly as it comes.
cd "$(dirname "$0")/.." || exit 1
FULL=" look particles speed stories:fire,earth,water,air "
# These draw everything, which takes a whole machine, or go by the real clock: never two at a time.
ALONE=" look particles speed swim terrain stories stories:fire stories:earth stories:water stories:air stories:fire,earth,water,air "
one() {
  p=$1; t=$SECONDS
  thin=(-r ./qa/thin.js); [[ ${THIN:-1} = 0 || $FULL == *" $p "* || $p = stories || $p =~ ^stories:(fire|earth|water|air) ]] && thin=()
  timeout "${PROBE_TIMEOUT:-600}" node "${thin[@]}" "qa/${p%%:*}.js" $([[ $p == *:* ]] && echo "${p#*:}" | tr , " "); rc=$?
  echo "== $p: $([ $rc = 0 ] && echo ok || echo "FAILED ($rc)") in $((SECONDS - t)) s"
  return $rc
}
bad=()
if [ "${LANES:-1}" -gt 1 ]; then
  # Several at a time, the first named first; what each says is kept together.
  d=$(mktemp -d); n=0; last=()
  for p in "$@"; do
    [[ $ALONE == *" $p "* ]] && { last+=("$p"); continue; }
    while [ "$(jobs -rp | wc -l)" -ge "$LANES" ]; do wait -n; done
    n=$((n + 1)); ( one "$p" > "$d/$n" 2>&1; rc=$?; cat "$d/$n"; [ $rc = 0 ] || echo "$p" >> "$d/bad" ) &
  done
  wait; [ -e "$d/bad" ] && mapfile -t bad < "$d/bad"
  for p in "${last[@]}"; do one "$p" || bad+=("$p"); done
else
  for p in "$@"; do one "$p" || bad+=("$p"); done
fi
[ ${#bad[@]} = 0 ] && { echo "ALL ${#} PROBES PASS"; exit 0; }
echo "FAILED: ${bad[*]}"; exit 1
