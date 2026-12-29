#!/bin/sh
# Builds Sarathi Studio as a standalone, signed APK without Gradle.
# Usage: ./build.sh   (output: dist/SarathiStudio-v<version>.apk)
set -e
cd "$(dirname "$0")"
ROOT="$PWD"
ANDROID_JAR="${ANDROID_JAR:-/data/user/0/ai.antigem/files/home/android-sdk/platforms/android-35/android.jar}"
BUILD="$ROOT/build"
DIST="$ROOT/dist"
KS="$ROOT/keystore/sarathi-release.jks"
KS_PASS="sarathi-studio-2026"
VERSION="1.1.0"

rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$DIST"

echo "[1/7] aapt2 compile resources"
aapt2 compile --dir res -o "$BUILD/res.zip"

echo "[2/7] aapt2 link"
aapt2 link -o "$BUILD/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml \
  -R "$BUILD/res.zip" \
  --java "$BUILD/gen" \
  -A assets \
  --auto-add-overlay

echo "[3/7] javac"
find java "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "[4/7] d8"
find "$BUILD/classes" -name '*.class' > "$BUILD/classes.txt"
d8 --lib "$ANDROID_JAR" --min-api 26 --release --output "$BUILD/dex" @"$BUILD/classes.txt"

echo "[5/7] package dex into APK"
cp "$BUILD/base.apk" "$BUILD/unsigned.apk"
(cd "$BUILD/dex" && zip -q -j "$BUILD/unsigned.apk" classes.dex)

echo "[6/7] zipalign"
zipalign -f -p 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

echo "[7/7] sign"
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -alias sarathi -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=Sarathi Studio, OU=Sarathi, O=Sarathi Studio, L=India, ST=India, C=IN" >/dev/null 2>&1
  echo "  created keystore: $KS"
fi
OUT="$DIST/SarathiStudio-v$VERSION.apk"
apksigner sign --ks "$KS" --ks-key-alias sarathi --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --min-sdk-version 26 --out "$OUT" "$BUILD/aligned.apk"
apksigner verify --verbose "$OUT" | head -8
ls -la "$OUT"
