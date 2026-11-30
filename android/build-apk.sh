#!/usr/bin/env bash
set -euo pipefail

project=$(cd "$(dirname "$0")/.." && pwd)
lite=0
if [[ ${1:-} == "--lite" || ${1:-} == "--online" ]]; then lite=1; fi
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
tools=${ANDROID_BUILD_TOOLS:-$sdk/build-tools/35.0.0}
platform=${ANDROID_PLATFORM:-$sdk/platforms/android-35/android.jar}

if [[ ! -f "$platform" || ! -x "$tools/aapt2" ]]; then
  echo 'Set ANDROID_HOME to an SDK with Android 35 and Build Tools 35.0.0.' >&2
  exit 1
fi

if [[ -n ${JAVA_HOME:-} ]]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
mkdir -p "$build/classes" "$build/dex" "$build/assets/web" "$build/assets/ocr/tessdata" "$build/assets/voice" "$project/.android-build" "$project/dist"

cd "$project"
bash android/prepare-runtime.sh
runtime=${ANDROID_PILOT_DEPS:-$project/.android-build/runtime}
for name in vosk jna ocr sherpa; do
  unzip -p "$runtime/$name.aar" classes.jar > "$build/$name.jar"
  if [[ $lite -eq 1 && ( $name == vosk || $name == sherpa || $name == jna ) ]]; then
    continue
  fi
  abis=(arm64-v8a armeabi-v7a)
  for abi in "${abis[@]}"; do
    if [[ $name == sherpa ]]; then
      unzip -oq "$runtime/$name.aar" "jni/$abi/libonnxruntime.so" "jni/$abi/libsherpa-onnx-jni.so" -d "$build"
    else
      unzip -oq "$runtime/$name.aar" "jni/$abi/*.so" -d "$build"
    fi
  done
done
mv "$build/jni" "$build/lib"
if [[ $lite -eq 0 ]]; then
  unzip -qo "$runtime/model.zip" -d "$build"
  mv "$build/vosk-model-small-en-in-0.4" "$build/assets/english"
  cp -R "$runtime/shruti" "$build/assets/"
fi
cp "$runtime/"*.traineddata "$build/assets/ocr/tessdata/"
cp public/{app,copy,assist,dialogue,interface,library,odisha-tehsils}.js "$build/assets/web/"
cp -R public/documents "$build/assets/web/"
cp -R public/videos "$build/assets/web/"
sed '/<link .*fonts\.googleapis\.com/d; /<link .*fonts\.gstatic\.com/d' public/index.html > "$build/assets/web/index.html"
{
  printf '%s\n' '@font-face { font-family: "Noto Sans Oriya"; src: url("/NotoSansOriya.ttf") format("truetype"); font-weight: 100 900; font-display: swap; }'
  cat public/styles.css
} > "$build/assets/web/styles.css"
cp android/assets/font/NotoSansOriya.ttf "$build/assets/web/"
cp android/assets/font/NotoSansOriya-OFL.txt "$build/assets/"
cp android/assets/voice/{NOTICE.txt,*.m4a} "$build/assets/voice/"

"$tools/aapt2" compile --dir android/res -o "$build/resources.zip"
"$tools/aapt2" link --manifest android/AndroidManifest.xml -I "$platform" -o "$build/unsigned.apk" "$build/resources.zip"
javac -encoding UTF-8 --release 8 -classpath "$platform:$build/vosk.jar:$build/jna.jar:$build/ocr.jar:$build/sherpa.jar:$runtime/kotlin-1.9.jar" -d "$build/classes" android/src/app/sahayogi/pilot/*.java
jar cf "$build/classes.jar" -C "$build/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$build/dex" "$build/classes.jar" "$build/vosk.jar" "$build/jna.jar" "$build/ocr.jar" "$build/sherpa.jar" "$runtime/kotlin-1.9.jar"
cp "$build/dex/"classes*.dex "$build/"
(cd "$build" && zip -q -r -n .m4a unsigned.apk classes*.dex assets lib)
"$tools/zipalign" -p -f 4 "$build/unsigned.apk" "$build/aligned.apk"

key="$project/.android-build/pilot-debug.keystore"
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -keystore "$key" -alias androiddebugkey -storepass android -keypass android \
    -dname 'CN=Sahayogi Pilot, O=Android, C=IN' -keyalg RSA -keysize 2048 -validity 10000
fi
apk="$project/dist/Sahayogi-Offline.apk"
if [[ $lite -eq 1 ]]; then apk="$project/dist/Sahayogi-Online.apk"; fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --key-pass pass:android --out "$build/signed.apk" "$build/aligned.apk"
"$tools/apksigner" verify "$build/signed.apk"
mv "$build/signed.apk" "$apk"
printf '%s\n' "$apk"
