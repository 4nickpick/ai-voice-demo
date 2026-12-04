# Scouter

A hands-free voice (and, in later milestones, vision) assistant for **Android**. Talk to Claude through a Bluetooth headset; it answers by voice.

```
/app      Expo (React Native, TypeScript) dev-build app
/server   Fastify backend: holds the Anthropic key, streams replies over SSE
/shared   Types shared by both (types only, no runtime code)
```

## Status: Milestone 1 of 6

Push-to-talk → on-device speech-to-text → streamed `/chat` → sentence-by-sentence TTS.

| # | Milestone | State |
|---|-----------|-------|
| 1 | Streaming `/chat`, push-to-talk, on-device STT, spoken reply | **done, needs your device test** |
| 2 | Camera "look" | todo |
| 3 | Foreground service, headset buttons, barge-in, Bluetooth routing, screen-off | todo |
| 4 | `look` tool, session memory, new-session command | todo |
| 5 | Watch mode | todo |
| 6 | Settings screen, offline/error polish | todo |

### Known limits of milestone 1
- **Mic routing:** speech recognition uses whatever input Android picks. With a Bluetooth headset connected, playback goes to the headset (A2DP) but the *mic is probably the phone's*. Proper headset-mic routing (SCO / communication-device API) is milestone 3.
- **No memory yet:** each utterance is answered on its own. Session memory is milestone 4. `sessionId` is already in the protocol.
- **Server URL and token are build-time env vars** (`EXPO_PUBLIC_*`). The settings screen is milestone 6. Note this means the shared token is inside the APK; the Anthropic key is not.
- Barge-in is manual for now: pressing the button stops speech and cancels the reply. Automatic barge-in is milestone 3.

### Target SDK
`minSdkVersion 31` (Android 12). Reasons: the modern `AudioManager.setCommunicationDevice` Bluetooth API (31+) means no legacy SCO code path; the camera/microphone foreground-service types we need in milestone 3 are enforced from Android 11–14 and are simpler to reason about from 12 up; and on-device speech recognition is best on 13+ (it falls back to the network recognizer on older versions). Android 14+ foreground-service permission rules are handled in milestone 3.

## Setup

### 1. Server

```bash
cd server
cp .env.example .env        # set ANTHROPIC_API_KEY and AUTH_TOKEN (openssl rand -hex 24)
npm install
npm run dev                 # listens on :8080
npm test                    # auth, validation, SSE stream, error and rate-limit tests
```

Protections: bearer-token auth (constant-time compare), JSON body size limit (`MAX_BODY_BYTES`, 64 KB until images arrive), 2000-char transcript cap, per-IP rate limit (`RATE_LIMIT_PER_MINUTE`, 30). Request bodies (your transcripts) are never logged.

Quick check without the app:

```bash
curl -N -X POST http://localhost:8080/chat \
  -H "Authorization: Bearer $AUTH_TOKEN" -H "Content-Type: application/json" \
  -d '{"sessionId":"t1","text":"What is a good name for a cat?"}'
```

### 2. App: build the dev APK and install on a physical device

Prerequisites: Node 20+, JDK 17, Android SDK (or use EAS), and a phone with USB debugging enabled.

```bash
cd app
cp .env.example .env        # EXPO_PUBLIC_SERVER_URL = http://<your computer's LAN IP>:8080, and the same token
npm install
```

**Option A, local build (phone on USB):**
```bash
npx expo run:android --device     # prebuilds ./android, builds, installs the dev client
npm start                         # then open the installed "Scouter" app; it connects to Metro
```

**Option B, EAS cloud build:**
```bash
npm i -g eas-cli && eas login
eas build:configure
eas build --platform android --profile development   # add "developmentClient": true, "android": {"buildType": "apk"}
# download the APK from the build page and: adb install <file>.apk
```

`EXPO_PUBLIC_*` values are inlined when Metro bundles, so restart `npm start` (with `-c`) after editing `.env`. Plain `http://` is allowed in this build so you can test against your LAN; use the `https://` Fly URL for anything else.

Because the app uses native modules, **Expo Go will not work**.

### 3. Deploy the server (Fly.io)

From the repo root:

```bash
fly launch --no-deploy --copy-config --config server/fly.toml --dockerfile server/Dockerfile   # edit app name in fly.toml first
fly secrets set ANTHROPIC_API_KEY=sk-ant-... AUTH_TOKEN=<token> --config server/fly.toml
fly deploy --config server/fly.toml --dockerfile server/Dockerfile
```
Then set `EXPO_PUBLIC_SERVER_URL=https://<app>.fly.dev` in `app/.env`. (Railway works too: point it at the repo root with `server/Dockerfile`.)

## Testing milestone 1 on the phone

1. Pair the headset and connect it. Start the server and the app.
2. Grant microphone permission on first press.
3. **Hold** the big button, speak, release (or just stop talking; the recognizer ends on silence). You should see your words, then hear the reply start on the first sentence while the rest is still streaming.
4. Press the button while it is speaking: speech stops immediately.

Things I'd like to hear about: does on-device recognition work on your phone, how long from release to first spoken word, and does the reply come out of the headset?

## Dependencies chosen
- `expo-speech-recognition`: Android `SpeechRecognizer` with on-device mode (Expo has no first-party option).
- `expo-speech`: Android `TextToSpeech`, behind a `TtsProvider` interface so a cloud TTS can be swapped in.
- `expo/fetch`: streaming `fetch` for SSE.
