# CareBridge Rigel tests

API-level flows: patient, nurse and agency onboarding, booking and payment, admin, throttling. Folders run in order and share values, so run the whole collection.

## Run

1. Start the inbox: `cd rigel && rigel services up --only mail` (SMTP on 127.0.0.1:1025).
2. Start a test API on port 4100, separate from any live one:
   - `MONGODB_URI=mongodb://127.0.0.1:27017/carebridge_rigeltest`, `REDIS_URL=redis://127.0.0.1:6379/1`
   - `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT=4100`
   - new `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (32+ characters), and your RustFS settings
3. Seed that database once (`backend/src/db/seed/seed.ts`).
4. Set the secrets `admin_password` and `demo_*_password` in Rigel (or `RIGEL_SECRET_<NAME>`). Set `live_url` in `environments/local.toml`; a quick Cloudflare tunnel address changes each time it starts.
5. `rigel run collections/carebridge -e local --trust --capture --delay-request 20`

`--trust` lets the test scripts run. Read them first if someone else changed them.
