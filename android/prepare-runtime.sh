#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
runtime=${ANDROID_PILOT_DEPS:-$PWD/.android-build/runtime}
mkdir -p "$runtime"
fetch() {
  local file=$1 digest=$2 url=$3
  if [[ ! -f "$runtime/$file" ]]; then curl -fLsS --retry 2 "$url" -o "$runtime/$file"; fi
  printf '%s  %s\n' "$digest" "$runtime/$file" | shasum -a 256 -c --status
}
fetch vosk.aar ab2f8b91ac8051561aa325546b35fed9a68b36b8121bac5c6fb927525c4adfad https://repo.maven.apache.org/maven2/com/alphacephei/vosk-android/0.3.75/vosk-android-0.3.75.aar
fetch jna.aar 7f053e3ec99e14dd71259c82c1c8a02738d64a13c31226b2acc170f3060951e0 https://repo.maven.apache.org/maven2/net/java/dev/jna/jna/5.18.1/jna-5.18.1.aar
fetch model.zip 20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7 https://alphacephei.com/vosk/models/vosk-model-small-en-in-0.4.zip
fetch ocr.aar bce5d6413a1a5ae3d7240033fbbc851ba3217d0a08d9769400e17a077f42cb2a https://jitpack.io/cz/adaptech/tesseract4android/tesseract4android/4.9.0/tesseract4android-4.9.0.aar
fetch eng.traineddata 7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2 https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/eng.traineddata
fetch ori.traineddata 36f3135e61d501a3acfad41f5fe60b8e791274fff4c5375c969fdcca980cdbac https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/ori.traineddata
fetch sherpa.aar 6419cd8bc983e0c4fab06067f0fe0313fdc0f7103818ac1e7a08d50787b7a82b https://jitpack.io/com/github/k2-fsa/sherpa-onnx/sherpa-onnx/v1.13.5/sherpa-onnx-v1.13.5.aar
fetch kotlin-1.9.jar 858b902696da9cf585ab9d98ffc1c2712269828354dfe9107e3711b084a36468 https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/1.9.24/kotlin-stdlib-1.9.24.jar
mkdir -p "$runtime/shruti"
shruti=https://huggingface.co/udgamlabs/Shruti-ONNX/resolve/a464a502cc732e4335313869e1ccf393ff8ba56b/or/sherpa-onnx
fetch shruti/cached_decode.onnx 814ef79fd0bd0e04d79fb30aaad3e48dc59b0d044015549053cb48fc6377214d "$shruti/cached_decode.onnx"
fetch shruti/encode.onnx b7ee8eb398b903e483112817612b3964a247491cf8585db3dab6db27bc059bef "$shruti/encode.onnx"
fetch shruti/preprocess.onnx 859b1bac985a6c0a9bff5b0ee520779e5ed14adbdcbe9188c664d3e918fb2203 "$shruti/preprocess.onnx"
fetch shruti/tokens.txt 2f4fd1099fef39811db5115ab7a59b47e22e0f662685faa4f5ff293ac01ede7a "$shruti/tokens.txt"
fetch shruti/uncached_decode.onnx bb50aaeffa579692be00448ec51ba24b73589864fe7e2c42cf3f1c6cf991b510 "$shruti/uncached_decode.onnx"
