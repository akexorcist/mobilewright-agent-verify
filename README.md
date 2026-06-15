# mobilewright-agent-verify

**Clone this to reproduce, on your own device, the before/after speed numbers
from the mobilecli on-device-agent PR.** It's self-contained — no app of ours to
install, no proprietary code.

It ships a tiny generic Android app (a counter button, a text field, a list) and
a benchmark that drives it through the mobilecli WebSocket server, measured
against **both backends**:

- **adb** (the current per-command path) — `MOBILECLI_DISABLE_AGENT=1`
- **agent** (the PR's persistent on-device agent) — default

The same test app and the same benchmark are used for both — only the server's
backend changes.

## Prerequisites

- An Android device or emulator connected via `adb` (one is fine).
- A `mobilecli` binary **built from the PR branch** (`feat/android-ondevice-agent`):
  ```sh
  git clone <your mobilecli fork> && cd mobilecli
  git checkout feat/android-ondevice-agent
  go build -o /tmp/mobilecli .
  ```
- Node ≥ 18 (the benchmark uses Node's built-in `WebSocket` — **no npm install**).
- (Only to rebuild the app) a JDK + Android SDK. A prebuilt APK is already in
  `app/prebuilt/`, so this isn't required.

## 1. Reproduce the benchmark (before vs after)

```sh
MOBILECLI=/tmp/mobilecli ./run.sh
```

This installs the test app, then runs the benchmark with the **adb** backend and
the **agent** backend back-to-back and prints a comparison. Example output
(emulator, API 33):

```
op                  adb       agent   speedup
dump.ui          ~800 ms      ~5 ms    ~150x
io.tap            ~37 ms      ~3 ms     ~12x
io.button        ~200 ms      ~5 ms     ~40x
io.gesture       ~165 ms      ~7 ms     ~24x
screenshot       ~260 ms    ~120 ms      ~2x
```

The benchmark also prints a functional check (`tap "TAP ME"` → `Count: 1`) so you
can see the operations actually drive the app, not just return fast.

> Numbers vary by device/host, but the **shape** is the point: the UI dump — the
> operation assertions poll constantly — drops from ~hundreds of ms / seconds to
> single-digit ms, because the agent keeps one connection open and reads the live
> accessibility tree instead of spawning a process per command.

### Run a single backend manually

```sh
# start the server (agent backend = default; add MOBILECLI_DISABLE_AGENT=1 for adb)
/tmp/mobilecli server start --listen localhost:12000 &
# find the device id, then run the benchmark
/tmp/mobilecli devices
DEVICE_ID=<id> node tests/bench.mjs agent
```

## 2. (Optional) Run the same test through the mobilewright runner

`tests/src/android/flow.test.ts` is an idiomatic `@mobilewright/test` test —
**identical code regardless of backend**. Until mobilewright is published, point
it at your local checkout:

```sh
cd tests
MOBILEWRIGHT_DIR=/path/to/mobilewright node setup.mjs   # links node_modules
# with a mobilecli server already running:
npm test                                                # playwright test
```

## Layout

```
app/      generic test app — source, no-Gradle build.sh, prebuilt/mw-testapp.apk
tests/    bench.mjs (zero-dep benchmark), flow.test.ts (mobilewright test),
          mobilewright.config.ts, setup.mjs
run.sh    installs the app + runs the before/after comparison
```

## Notes

- The benchmark talks to mobilecli over its WebSocket JSON-RPC (`device.dump.ui`,
  `device.io.tap`, …) — the same API mobilewright uses — so it measures exactly
  the path a real test takes.
- Black-box: the app is driven from outside via the accessibility tree; nothing
  is injected into it and it needs no rebuild (the same reason this works on
  release/minified builds).
- On some Android 15+/preview images the agent's `app_process` may be reaped by
  the OS; mobilecli then falls back to adb, so you'd see adb-like numbers. Use an
  API ≤ 35 device to see the agent path.
