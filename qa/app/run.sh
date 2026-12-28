#!/usr/bin/env bash
# On a Mac with Xcode: builds the app with the check inside it, runs it in the simulator, and says what it found.
#   bash qa/app/run.sh ["iPhone 17"] [folder for pictures]
set -eo pipefail
cd "$(dirname "$0")/../.."; PHONE="${1:-iPhone 17}"; OUT="${2:-qa/shots/app}"; ID=com.clawengineering.elemental; mkdir -p "$OUT"
at() { echo "[$SECONDS s] $*"; }
node scripts/build-web.js; cp qa/app/check.js www/app-check.js
sed -i.bak 's#</body>#<script type="module" src="app-check.js"></script></body>#' www/index.html && rm www/index.html.bak
npx cap sync ios
at "the phone starts while the app is built"; (xcrun simctl boot "$PHONE" 2>/dev/null || true) &
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination "generic/platform=iOS Simulator" -derivedDataPath build/ios ARCHS="$(uname -m)" CODE_SIGNING_ALLOWED=NO -quiet build
at "built"; wait; xcrun simctl bootstatus "$PHONE" -b >/dev/null; at "the phone is up"
xcrun simctl uninstall "$PHONE" $ID 2>/dev/null || true; xcrun simctl install "$PHONE" build/ios/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl io "$PHONE" screenshot "$OUT/home.png" >/dev/null 2>&1 </dev/null || true          # the first picture takes half a minute; not while the app waits
at "the app starts"; LOG="$OUT/log.txt"; : > "$LOG"; xcrun simctl launch --console-pty "$PHONE" $ID > "$LOG" 2>&1 & PID=$!
seen=0
for _ in $(seq 1 240); do
  while read -r n; do seen=$((seen + 1)); xcrun simctl io "$PHONE" screenshot "$OUT/$n.png" >/dev/null 2>&1 </dev/null; done < <(grep -oE 'APPCHECK SHOT [a-z]+' "$LOG" | awk '{print $3}' | tail -n +$((seen + 1)))
  grep -q 'APPCHECK END' "$LOG" && break; sleep 1
done
at "it has said what it found"; kill $PID 2>/dev/null || true; xcrun simctl terminate "$PHONE" $ID 2>/dev/null || true
grep -oE 'APPCHECK (ok|FAIL).*' "$LOG" || { echo "nothing heard from the app"; tail -40 "$LOG"; exit 1; }
grep -q 'APPCHECK END' "$LOG" || { echo "it never finished"; tail -20 "$LOG"; exit 1; }
if grep -q 'APPCHECK FAIL' "$LOG"; then echo "APP FAIL"; exit 1; fi; echo "APP PASS"
