# Pillu AI HTTPS deployment

## Hosting layout
- Frontend: Netlify (Vite static site)
- Backend: Render Docker Web Service (Spring Boot)
- Database: Railway MySQL (managed MySQL service)

## GitHub
Push the contents of this `pillu-ai` folder to a GitHub repository. Do not commit real `.env` files, API keys, passwords or VAPID private keys.

## Database (Railway)
Create a Railway project, add a MySQL service, then copy its public TCP connection values. Build `DB_URL` as:
`jdbc:mysql://HOST:PORT/railway?useSSL=true&allowPublicKeyRetrieval=true&serverTimezone=UTC`
Use the database name, username and password shown by Railway. If Railway exposes a private/internal host usable from Render, use a public endpoint accessible from Render instead. Verify TLS requirements from the provider.

## Backend (Render)
Create a Web Service from GitHub:
- Root Directory: `backend`
- Runtime: Docker
- Dockerfile: `./Dockerfile`
- Health check: `/` (replace with a real health endpoint if one is added)

Set environment variables:
- `DB_URL` = JDBC URL from Railway
- `DB_USERNAME` = Railway MySQL username
- `DB_PASSWORD` = Railway MySQL password
- `AI_API_KEY` = Gemini API key
- `AI_BASE_URL` = `https://generativelanguage.googleapis.com/v1beta/openai`
- `AI_MODEL` = `gemini-2.5-flash`
- `VAPID_PUBLIC_KEY` = VAPID public key
- `VAPID_PRIVATE_KEY` = matching private key (secret)
- `VAPID_SUBJECT` = `mailto:your-real-email@example.com`
- `PILLU_TIME_ZONE` = `Asia/Kolkata`
- `CORS_ALLOWED_ORIGINS` = `https://YOUR-SITE.netlify.app,https://*.netlify.app`

Use a VAPID key pair generated locally with:
`npx web-push generate-vapid-keys`
Never put the private key in frontend settings or GitHub.

## Frontend (Netlify)
Import the same GitHub repo:
- Base directory: `frontend`
- Build command: `npm install && npm run build`
- Publish directory: `dist`

Add environment variables before deploy:
- `VITE_API_BASE_URL` = `https://YOUR-BACKEND.onrender.com`
- `VITE_VAPID_PUBLIC_KEY` = same public key configured on Render

Trigger a fresh deploy after changing environment variables. Vite variables are embedded at build time.

## Android install
1. Open the HTTPS Netlify URL in Android Chrome.
2. Allow notifications when prompted by Pillu.
3. Use Chrome menu > Install app (or Add to Home screen).
4. In Pillu Settings, tap Enable background mobile push.
5. Create a reminder a few minutes ahead and close the PWA to test.

## Notes
- Android Web Push requires HTTPS (localhost is the exception), permission, a valid service worker, matching VAPID keys, and a working backend sender.
- Browser/Android battery management can delay notifications.
- Render free services may sleep; this can delay scheduled notifications. Use an always-on backend/worker for dependable scheduled delivery.
- Speech recognition is browser/device dependent and is not guaranteed to keep running when the app is backgrounded or closed.
- This repository's current frontend manifest has no declared icon array; add 192x192 and 512x512 PNG icons before relying on install-prompt polish. Check all build logs and test endpoints after deployment.
