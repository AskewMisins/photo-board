#!/usr/bin/env bash
# bash build.sh <number> <name>   → out/Photoboard-<name>.apk. Needs your own signing key: KEY=folder with .keystore and .keystore-pass. The number must go up each time.
set -euo pipefail
cd "$(dirname "$0")"; VC=$1; VN=$2; KEY=${KEY:?folder with your signing key}
SDK=${ANDROID_HOME:-$HOME/Android/Sdk}; BT=$SDK/build-tools/37.0.0; JAR=$SDK/platforms/android-37.0/android.jar; 
grep -q "^const VERSION = '$VN';" ../report.js || { echo "report.js has another version than $VN"; exit 1; }
python3 ../build.py app
rm -rf build; mkdir -p build/gen build/classes build/dex out
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A assets -o build/base.apk --java build/gen --min-sdk-version 29 --target-sdk-version 35 --version-code "$VC" --version-name "$VN" build/res.zip
javac -nowarn -source 11 -target 11 -classpath "$JAR" -d build/classes $(find src build/gen -name '*.java') 2>&1 | grep -v -E 'warning|^Note' || true
"$BT/d8" --lib "$JAR" --min-api 29 --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk && (cd build/dex && zip -q -u ../unsigned.apk classes.dex)
"$BT/zipalign" -p -f 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KEY/.keystore" --ks-pass file:"$KEY/.keystore-pass" --ks-key-alias "${ALIAS:-server}" --out "out/Photoboard-$VN.apk" build/aligned.apk
"$BT/apksigner" verify "out/Photoboard-$VN.apk" && ls -l "out/Photoboard-$VN.apk"; "$BT/aapt2" dump permissions "out/Photoboard-$VN.apk"; rm -rf build
