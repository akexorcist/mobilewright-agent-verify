#!/bin/bash
# Reproduces the before/after benchmark: installs the test app, then runs the
# same benchmark against the mobilecli server in BOTH backends (agent, adb) and
# prints the comparison.
#
# Usage:
#   MOBILECLI=/path/to/mobilecli ./run.sh
#
# Env:
#   MOBILECLI        path to the mobilecli binary built from the PR (required)
#   ANDROID_SERIAL   device serial (optional; auto-detected if one device)
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
MOBILECLI=${MOBILECLI:-mobilecli}
PORT=12000
PKG=dev.mobilewright.testapp

command -v "$MOBILECLI" >/dev/null 2>&1 || { echo "Set MOBILECLI to the built mobilecli binary."; exit 1; }

# resolve device serial
if [ -z "$ANDROID_SERIAL" ]; then
  ANDROID_SERIAL=$(adb devices | awk '/\tdevice$/{print $1}' | head -1)
fi
[ -n "$ANDROID_SERIAL" ] || { echo "No device. Connect one (adb devices)."; exit 1; }
export ANDROID_SERIAL
echo "device: $ANDROID_SERIAL"

echo "==> install test app"
adb -s "$ANDROID_SERIAL" install -r "$HERE/app/prebuilt/mw-testapp.apk" >/dev/null 2>&1 \
  || adb -s "$ANDROID_SERIAL" install -r "$HERE/app/mw-testapp.apk"

# resolve mobilecli device id
DEVICE_ID=$("$MOBILECLI" devices 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin)['data']['devices']; print(next(x['id'] for x in d if x['platform']=='android' and x['state']=='online'))")
export DEVICE_ID
echo "mobilecli device id: $DEVICE_ID"

run_backend() {
  local backend=$1 disable=$2
  "$MOBILECLI" server kill >/dev/null 2>&1 || true; pkill -f "mobilecli server" >/dev/null 2>&1 || true; sleep 1
  # clear any prior agent process so backends don't conflict
  for pid in $(adb -s "$ANDROID_SERIAL" shell "ps -A -o PID,USER,NAME | grep app_process | grep shell" 2>/dev/null | awk '{print $1}'); do
    adb -s "$ANDROID_SERIAL" shell "kill -9 $pid" >/dev/null 2>&1 || true
  done
  adb -s "$ANDROID_SERIAL" forward --remove-all >/dev/null 2>&1 || true
  if [ "$disable" = "1" ]; then
    MOBILECLI_DISABLE_AGENT=1 nohup "$MOBILECLI" server start --listen localhost:$PORT >/tmp/mw-$backend.log 2>&1 &
  else
    nohup "$MOBILECLI" server start --listen localhost:$PORT >/tmp/mw-$backend.log 2>&1 &
  fi
  sleep 2
  node "$HERE/tests/bench.mjs" "$backend" 2>&1 | tee /tmp/bench-$backend.txt
}

echo ""; echo "################ BEFORE: adb backend ################"
run_backend "adb" 1
echo ""; echo "################ AFTER: agent backend ################"
run_backend "agent" 0

"$MOBILECLI" server kill >/dev/null 2>&1 || true; pkill -f "mobilecli server" >/dev/null 2>&1 || true

echo ""; echo "################ before/after ################"
ADB=$(grep '^JSON ' /tmp/bench-adb.txt | sed 's/^JSON //')
AGENT=$(grep '^JSON ' /tmp/bench-agent.txt | sed 's/^JSON //')
node -e "
const adb=$ADB, ag=$AGENT;
const names={dump:'dump.ui',tap:'io.tap',button:'io.button',gesture:'io.gesture',screenshot:'screenshot'};
console.log('  op'.padEnd(14)+'adb'.padStart(10)+'agent'.padStart(10)+'speedup'.padStart(10));
for(const k of Object.keys(names)){const a=adb[k],g=ag[k];console.log('  '+names[k].padEnd(12)+String(a).padStart(10)+String(g).padStart(10)+(a/g).toFixed(1).padStart(9)+'x');}
"
