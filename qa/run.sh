#!/usr/bin/env bash
# Run the named browser probes one after another; every one runs, whatever the
# others do; fails if any failed. The server must be up (npm run serve).
#   bash qa/run.sh smoke core lesson
#   bash qa/run.sh training:1,2,3        only those parts of one
# They draw about one picture a second (qa/thin.js), so the game runs near a phone's speed on a machine
# without a graphics card; except the ones that judge their pictures. THIN=0 draws everything, as slowly as it comes.
cd "$(dirname "$0")/.." || exit 1
FULL=" look particles speed stories:fire,earth,water,air "
bad=()
for p in "$@"; do
  t=$SECONDS
  thin=(-r ./qa/thin.js); [[ ${THIN:-1} = 0 || $FULL == *" $p "* || $p = stories || $p =~ ^stories:(fire|earth|water|air) ]] && thin=()
  timeout "${PROBE_TIMEOUT:-600}" node "${thin[@]}" "qa/${p%%:*}.js" $([[ $p == *:* ]] && echo "${p#*:}" | tr , " "); rc=$?
  echo "== $p: $([ $rc = 0 ] && echo ok || echo "FAILED ($rc)") in $((SECONDS - t)) s"
  [ $rc = 0 ] || bad+=("$p")
done
[ ${#bad[@]} = 0 ] && { echo "ALL ${#} PROBES PASS"; exit 0; }
echo "FAILED: ${bad[*]}"; exit 1
