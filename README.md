# Pillu AI v3.0 — Voice Companion

## Stack
React + Vite PWA, Java 17 / Spring Boot, MySQL 8, Gemini OpenAI-compatible API.

## Setup
1. Start MySQL: `docker compose up -d db`
2. Create/configure Gemini API key using `AI_API_KEY`.
3. Backend: `cd backend` then `mvn clean spring-boot:run`
4. Frontend: `cd frontend`, `npm install`, `npm run dev`
5. Open the Vite URL. For Android background push, deploy the frontend and backend on HTTPS and install the PWA from Android Chrome.

## Environment
Frontend `.env`:
- `VITE_API_BASE_URL=http://localhost:8080`
- No frontend VAPID environment variable is needed; the frontend reads the safe public key from `/api/push/public-key`.

Backend environment:
- `AI_API_KEY`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (matching pair)
- `VAPID_SUBJECT` (a real mailto: or https: contact)
- `PILLU_TIME_ZONE=Asia/Kolkata`

Generate VAPID keys in a terminal:
```bash
npx web-push generate-vapid-keys
```
Set the matching `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in the backend environment. Never commit the private key. The public key is served to the PWA through `/api/push/public-key`.

## v3.0 features
- Continuous speech-recognition loop with a Start/Stop control (browser support and microphone permission required). Chrome is recommended. This is browser speech recognition, not a full-duplex low-latency streaming audio model; the browser may pause/restart recognition and mobile OS power management can interrupt it.
- Hindi-first speech input and Hindi speech synthesis (available voices depend on the device).
- Deterministic voice/text commands to save memories, tasks, reminders and calendar events using exact date/time formats; list upcoming reminders and events.
- Existing Gemini chat and long-term MySQL memory context.
- Time-based greeting notifications sent by backend at 8 AM, 12 PM, 5 PM and 9 PM Asia/Kolkata, when VAPID is configured.
- Background Web Push sender for due reminders and scheduled greetings, using saved Android/Chrome subscriptions.
- Neko avatar expression states (listening, thinking, speaking, happy) with CSS animation overlays. These animate the existing avatar art; they are not separate facial artwork.

## Voice commands
- `remember I prefer Hindi`
- `add task Finish assignment`
- `remind me to Call home at 2026-12-11 18:30`
- `add event Team meeting at 2026-12-12 11:00`
- `show my reminders`
- `show my calendar`

## Android push setup
1. Generate a VAPID pair locally with `npx web-push generate-vapid-keys`.
2. In Render Environment set matching `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, plus `VAPID_SUBJECT=mailto:your-real-email@example.com`. Keep the private key only in Render.
3. Redeploy the root Docker service. The PWA fetches the public key from `/api/push/public-key`; no frontend VAPID environment variable is required.
4. Open the Render HTTPS URL in Android Chrome, install Pillu, and allow notifications.
5. In Pillu Settings tap **Enable background mobile push**, then **Test server background push**.
6. Create a reminder a few minutes ahead, close the PWA, and wait for the server push.

The backend sends due reminders every 30 seconds and daily greetings at 8 AM, 12 PM, 5 PM and 9 PM Asia/Kolkata. Push works while the PWA is closed when the browser/OS permits Web Push and the backend is awake. Android notification sound is controlled by the device; web speech playback is not guaranteed when the app is closed.

## Important notes
- Calendar/reminder creation uses deterministic command patterns and exact `YYYY-MM-DD HH:mm` date/time. General conversational requests are still sent to Gemini; Gemini is not given unrestricted database tools.
- The browser speech API is not supported uniformly across browsers and is not guaranteed to remain active indefinitely in the background.
- Verify build and deployment in your environment. This archive is source code; no build/test was run in this environment.


## Single-domain Render deployment
See `DEPLOY_SINGLE_DOMAIN_RENDER.md`. The root `Dockerfile` builds the frontend and backend into one Spring Boot service. Deploy the repository root as one Render Docker Web Service; the PWA is served at `/` and APIs at `/api/...` on the same HTTPS domain.


## Install Pillu AI as a PWA
The frontend includes a web app manifest, 192px/512px icons, and a service worker. In the single-domain Render Docker deployment, Spring Boot serves the built PWA and `/api` from the same HTTPS origin.

1. Deploy the repository root with the root `Dockerfile` (not the backend-only Dockerfile).
2. Open the Render HTTPS URL in Android Chrome.
3. Tap **Install App** inside Pillu, or Chrome menu → **Install app**.
4. Open Settings → Enable notifications. For background Web Push, configure matching VAPID public/private keys in Render and subscribe from Settings.
5. On desktop Chrome/Edge, use the Install icon in the address bar or Pillu's **Install App** button.

The offline shell can open the app interface without a network connection, but API-backed chat, calendar, reminders and account data still require internet. Scheduled notifications while the browser is closed require a reachable backend, working Web Push/VAPID setup, and a scheduler; an installed PWA alone does not guarantee background delivery. iOS installation is through Safari → Share → Add to Home Screen; iOS does not expose the Chromium install prompt.


## Fixes in this update
- Added Bouncy Castle `bcprov-jdk18on` so the Web Push library can load `ECParameterSpec`.
- Updated the default Gemini model to `gemini-3.5-flash-lite`.

Render environment note: if `AI_MODEL` is explicitly set in Render, update it there too; the environment variable overrides the application.properties default.


### Background push provider registration fix
The backend explicitly registers Bouncy Castle as the `BC` security provider before initializing the Web Push sender. This addresses `No such provider: BC`.


## Android APK with native voice reminders
See `ANDROID_APK_REDBMI_NOTE10.md`. This adds a Capacitor Android wrapper and local Android alarm/TTS path. The existing PWA Web Push remains supported separately.
