# Sahayogi · ସହଯୋଗୀ

A voice-first banking, document, and Odisha Tehsil assistant in **Odia, Hindi, and English** — playable directly in any web browser (no phone required) or as an Android app.

## Play Online (No Phone Required)

- **24/7 Permanent Live Web App (GitHub Pages):** https://zahir-designer.github.io/sahayogi-app-scaler-wispr-flow-challenge/
  *(Note: Replaces the temporary `trycloudflare.com` quick tunnel submitted before 30 Nov midnight; hosted 24/7 on GitHub Pages with bundled Odia/Hindi/English Sarvam voice clips.)*
- **Run with Docker (recommended):**
  ```bash
  cp .env.example .env   # optional: add SARVAM_API_KEY for live voice AI
  docker compose up --build
  ```
  Then open **http://localhost:3000** in any browser.
- **Run with Node.js (v22+):**
  ```bash
  npm start
  ```

## Key Features

- **3 Languages (Odia, Hindi, English):** Press-and-hold voice mic, Wispr-style Speak-to-Type (`🎙️`) inside any input box, female/male voice options, and a top-bar **Mute** toggle.
- **Blue Monkey Mascot & Coach Marks:** Guided onboarding tour with **DO / DON'T** safety reminders (never share PIN or OTP) and a floating `?` help button.
- **Odisha Tehsil & Bank Directory:** All **30 districts and 317 tehsils** of Odisha plus **12 major Odisha banks** searchable by voice or text, staying 100% inside the app.
- **Banking & Land Guides:** Loan EMI calculator with amortization schedule, bank interest rate comparison, illustrated step-by-step video explainers, and sample document previews.
- **Android Builds (`android/`):** Supports both a lightweight **Online APK** and a **Full Offline APK** (with bundled Vosk/ONNX speech, OCR, and 520+ `.m4a` voice clips).

## Project Structure

- `server.js` — Zero-dependency Node.js HTTP server (`/api/config`, `/api/transcribe`, `/api/guide`, `/api/nearby`).
- `public/` — Browser-playable frontend (`index.html`, `styles.css`, `app.js`, `assist.js`, `library.js`, `odisha-tehsils.js`, `copy.js`, `dialogue.js`, `interface.js`).
- `android/` — Native Android WebView + Speech/OCR/Location bridge and `build-apk.sh`.
- `tests/` — End-to-end journey tests (`node --test tests/voice-journeys.test.js`).

## Run Tests

```bash
node --test tests/voice-journeys.test.js
```
