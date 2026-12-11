# Pillu AI — MySQL to Neon PostgreSQL migration

This release switches the Spring Boot JDBC driver/configuration to PostgreSQL for Neon. The React frontend, API routes, entities, repositories, reminders, calendar, memory, chat and push-subscription features are retained.

## 1. Neon connection values

In Neon Console, open **Connect** and select **JDBC**. Copy the connection details privately. For Render set:

- `DB_URL`: JDBC URL in the form `jdbc:postgresql://<host>/<database>?sslmode=require`
- `DB_USERNAME`: Neon role/user
- `DB_PASSWORD`: Neon role password
- `GEMINI_API_KEY`: a newly rotated Gemini key (never commit it)
- `AI_BASE_URL`: `https://generativelanguage.googleapis.com/v1beta/openai`
- `AI_MODEL`: a model currently available to your Gemini project, e.g. `gemini-2.5-flash`

Do not include the username/password in source files or GitHub. Do not paste secrets into chat.

## 2. Schema creation

The application uses Spring Data JPA entities and `spring.jpa.hibernate.ddl-auto=update`. On first successful connection, Hibernate creates/updates the tables from the Java entities. Expected entity tables include `ai_memory`, `calendar_event`, `chat_message`, `push_subscriptions`, `reminder`, and `task` (Hibernate's Spring naming strategy uses snake_case).

No manual SQL is required for schema creation. The earlier generic SQL schema should not be treated as authoritative; entity mappings are the source of truth. After first startup, verify tables in Neon SQL Editor:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

## 3. Important: schema migration is not data migration

This changes the application to use Neon PostgreSQL and creates compatible tables. It does **not** copy existing rows from your local MySQL 9.6 database. Keep the MySQL database and its backup unchanged until data export/import has been completed and verified. Do not point the production app at Neon and assume old chat/reminder/task data has moved.

For a data move, export the existing MySQL tables (`ai_memory`, `calendar_event`, `chat_message`, `push_subscriptions`, `reminder`, `task`) and import their rows into the corresponding PostgreSQL tables, preserving IDs and timestamps. Then reset each PostgreSQL identity sequence to the maximum imported ID. Perform this only after the Neon schema exists and after taking a MySQL backup.

## 4. Build and run

From the project root:

```powershell
docker build -t pillu-ai .
```

For a local PostgreSQL container (optional):

```powershell
docker compose up -d db
```

Use `DB_URL=jdbc:postgresql://host.docker.internal:5432/pillu_ai` for the app container when using the local Compose database. For Neon, use the Neon JDBC URL with `sslmode=require`.

## 5. Render

Push the updated project to GitHub, then deploy the existing Render Docker Web Service from the repository root. Add the environment variables above in Render. Keep `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `GEMINI_API_KEY` private. Render's `healthCheckPath` remains `/api/health`.

## 6. Verification

After deploy, check:

- `https://<your-service>.onrender.com/api/health` returns `status=ok`.
- Render logs show the PostgreSQL connection pool starting and the Spring Boot app starting.
- Create and read one test task, reminder, memory, calendar event and chat message before retiring MySQL.

`ddl-auto=update` is suitable for this migration prototype. For production schema governance, introduce Flyway/Liquibase migrations and set Hibernate to `validate` after the schema is managed explicitly.
