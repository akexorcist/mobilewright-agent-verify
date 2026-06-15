#!/bin/bash
# Builds the generic test app APK with no Gradle — just the Android SDK
# command-line tools. A prebuilt, signed APK is already in ./prebuilt, so this
# is only needed if you want to rebuild from source.
#
# Requires a JDK + Android SDK. Override autodetection with ANDROID_HOME
# (or ANDROID_SDK_ROOT), ANDROID_PLATFORM (android.jar), ANDROID_BUILD_TOOLS.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)

SDK=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}
[ -d "$SDK" ] || { echo "Android SDK not found — set ANDROID_HOME."; exit 1; }
BT=${ANDROID_BUILD_TOOLS:-$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)}
PLATFORM=${ANDROID_PLATFORM:-$(ls -d "$SDK"/platforms/*/android.jar 2>/dev/null | sort -V | tail -1)}
[ -n "$BT" ] && [ -n "$PLATFORM" ] || { echo "Need build-tools + a platform android.jar under $SDK."; exit 1; }
echo "SDK=$SDK"; echo "build-tools=$BT"; echo "platform=$PLATFORM"

rm -rf "$HERE/out"; mkdir -p "$HERE/out/classes"
echo "==> javac"
javac -source 11 -target 11 -cp "$PLATFORM" -d "$HERE/out/classes" \
  "$HERE/src/dev/mobilewright/testapp/MainActivity.java"
echo "==> d8"
"$BT/d8" --min-api 24 --output "$HERE/out" --lib "$PLATFORM" $(find "$HERE/out/classes" -name '*.class')
echo "==> aapt2 link"
"$BT/aapt2" link --manifest "$HERE/AndroidManifest.xml" -I "$PLATFORM" \
  --min-sdk-version 24 --target-sdk-version 33 -o "$HERE/out/base.apk"
cd "$HERE/out"; cp base.apk unaligned.apk; zip -j unaligned.apk classes.dex >/dev/null
"$BT/zipalign" -f 4 unaligned.apk aligned.apk
KS="$HERE/out/debug.keystore"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -alias k -storepass android -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Test" >/dev/null 2>&1
mkdir -p "$HERE/prebuilt"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --out "$HERE/prebuilt/mw-testapp.apk" aligned.apk
"$BT/apksigner" verify "$HERE/prebuilt/mw-testapp.apk" && echo "==> built $HERE/prebuilt/mw-testapp.apk"
