# Pillu AI — Android PWA and background push

Use the root `Dockerfile` to deploy the React PWA and Spring Boot API together on one Render HTTPS domain.

## Render environment
Set the existing database and Gemini variables, plus:
- `VAPID_PUBLIC_KEY` — generated VAPID public key
- `VAPID_PRIVATE_KEY` — matching private key (secret; Render only)
- `VAPID_SUBJECT` — a real `mailto:` contact
- `PILLU_TIME_ZONE=Asia/Kolkata`

Generate a matching pair locally with `npx web-push generate-vapid-keys`. Do not commit the private key. The frontend obtains the public key from `/api/push/public-key`, so no Vite build-time key is needed.

## Android setup
1. Deploy the repository root using the root `Dockerfile`.
2. Open the Render HTTPS URL in Android Chrome and install Pillu.
3. In Pillu Settings, tap **Enable background mobile push** and allow notifications.
4. Check that the settings page reports VAPID configured and at least one registered device.
5. Tap **Test server background push**; Android should receive a Pillu test notification.
6. Create a reminder a few minutes ahead, close Pillu, and test again.

## What works in background
- Due reminders are checked by the Spring scheduler every 30 seconds.
- Good Morning, Afternoon, Evening and Night push greetings are sent at 8 AM, 12 PM, 5 PM and 9 PM Asia/Kolkata.
- Web Push can arrive with the PWA closed, provided Android/browser permits it and the Render backend is running.
- Voice synthesis cannot be guaranteed with the PWA closed. Android/browser controls notification sound.

Render free instances may sleep while idle, delaying scheduled pushes. For reliable exact-time delivery, use an always-on backend/worker. Android battery optimization and network conditions can also delay notifications.
