# Pillu AI — Single-domain Render deployment

This setup serves the React/Vite PWA and Spring Boot API from ONE Render Web Service and ONE HTTPS origin.

## How it works
- Root `Dockerfile` builds `frontend/` using Node.
- Vite `dist/` is copied into `backend/src/main/resources/static`.
- Maven packages the frontend into the Spring Boot JAR.
- Spring Boot serves the website at `/` and API at `/api/...`.
- Frontend API calls use relative same-origin URLs (`/api/...`); no separate frontend domain or CORS setup is needed.

## Render setup
1. Push the contents of this `pillu-ai` directory to GitHub (repository root must contain `Dockerfile`, `backend/`, and `frontend/`).
2. Render Dashboard → New → Web Service → connect the repository.
3. Runtime: Docker. Root Directory: leave blank. Dockerfile Path: `./Dockerfile`.
4. Create the service. Render supplies HTTPS and the service URL, e.g. `https://pillu-ai.onrender.com`.
5. Add environment variables in Render:
   - `DB_URL`
   - `DB_USERNAME`
   - `DB_PASSWORD`
   - `AI_API_KEY`
   - `AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`
   - `AI_MODEL=gemini-2.5-flash`
   - `VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT=mailto:your-real-email@example.com`
   - Generate matching keys locally with `npx web-push generate-vapid-keys`. Keep `VAPID_PRIVATE_KEY` only in Render. The frontend fetches the public key from `/api/push/public-key`; no frontend build variable is required.
   - `PILLU_TIME_ZONE=Asia/Kolkata`
6. Deploy. Open the same Render URL; `/` is the PWA and `/api/health` is backend health.

## Database note — Neon
The source project in this archive is still configured for MySQL (`mysql-connector-j`, MySQL driver and dialect). A Neon PostgreSQL connection string CANNOT be used until the backend is migrated to PostgreSQL. For Neon, first replace the JDBC driver with PostgreSQL, set `org.postgresql.Driver`, use `org.hibernate.dialect.PostgreSQLDialect`, and check entity column types/schema migrations. Do not set a Neon URL in the current MySQL build.

## PWA and push notes
- The PWA manifest, icons, install control, and service worker are included. Serve it from the Render HTTPS URL and install it in Android Chrome.
- The frontend retrieves the VAPID public key from `/api/push/public-key`. Only the backend needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` runtime environment variables. Never expose the private key.
- Render free instances may spin down while idle, delaying scheduled push jobs. Reliable scheduled notifications require an always-on service/worker.
- After deploy, install Pillu on Android Chrome → Settings → Enable background mobile push → Test server background push. Then create a reminder a few minutes ahead and close the PWA. Verify actual delivery on the device.
