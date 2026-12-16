# Deployment Architecture (Docker Compose) — Home Healthcare Nurse Marketplace

## 1. Mandatory Dockerization

The entire platform runs reproducibly via **Docker Compose**. A developer can clone the repository, copy `.env.example` to `.env`, and run `docker compose up --build` without installing MongoDB, Redis, RustFS, or Grafana locally.

---

## 2. Container Topology

| Service Name | Role | Image / Build | Internal Port | Exposed in Prod-Like? |
| :--- | :--- | :--- | :--- | :--- |
| `nginx` | Reverse proxy, TLS termination (prod), routing `/` & `/api/v1` | `nginx:1.27-alpine` (pinned) | `80` / `443` | **Yes** (`80`, `443`) |
| `frontend` | React + Vite SPA (static build served via Nginx/Caddy in prod, Vite dev server in dev) | `./frontend/Dockerfile` (multi-stage) | `8080` | No (behind `nginx`) |
| `backend` | Node.js LTS + Express + TypeScript modular monolith | `./backend/Dockerfile` (multi-stage) | `4000` | No (behind `nginx`) |
| `mongodb` | Authoritative database | `mongo:7.0.14` (pinned) | `27017` | No (internal network only) |
| `redis` | Write-through cache, rate limiting, ephemeral auth state | `redis:7.4.1-alpine` (pinned) | `6379` | No (internal network only) |
| `rustfs` | S3-compatible private object storage | Pinned official RustFS image | `9000` (S3) / `9001` (console) | No (internal network only; console local-only in dev) |
| `alloy` | Grafana Alloy log & telemetry collector | `grafana/alloy:v1.5.1` (pinned) | `12345` | No |
| `loki` | Log aggregation store | `grafana/loki:3.3.0` (pinned) | `3100` | No |
| `grafana` | Operational logging & health dashboards | `grafana/grafana:11.4.0` (pinned) | `3000` | Restricted / admin access |

---

## 3. Networking & Service Discovery

- **Isolated Bridge Networks**:
  - `edge-net`: `nginx`, `frontend`, `backend`, `grafana`.
  - `data-net` (`internal: true` in prod-like): `backend`, `mongodb`, `redis`, `rustfs`.
  - `obs-net`: `backend`, `alloy`, `loki`, `grafana`.
- **Service-Name Communication**:
  - Backend connects using Docker Compose service names (`mongodb://mongodb:27017/...`, `redis://redis:6379`, `http://rustfs:9000`).
  - **Never** use `localhost` or `127.0.0.1` inside containers to reach sibling services.

---

## 4. Container Hardening & Build Standards

1. **Multi-Stage Dockerfiles**:
   - `backend/Dockerfile`: `builder` stage compiles TypeScript (`npm ci && npm run build`); `runner` stage copies `dist/`, production `node_modules`, and runs as non-root `USER node`.
   - `frontend/Dockerfile`: `builder` stage runs `vite build`; `runner` stage serves static `dist/` via unprivileged Nginx (`nginxinc/nginx-unprivileged` or non-root user) on port `8080`.
2. **`.dockerignore`**: Excludes `node_modules`, `.git`, `.env`, `docs/`, `dist/`, and local logs to keep build contexts fast and secret-free.
3. **Pinned Versions**: All base images and third-party services use explicit version tags (never `:latest`).
4. **No Committed Secrets**: `.env.example` documents all required variables; real secrets are supplied via `.env` (gitignored) or runtime secret injection.

---

## 5. Healthchecks, Volumes & Graceful Shutdown

- **Healthchecks & Startup Order**:
  - `mongodb`: `mongosh --eval "db.adminCommand('ping')"`
  - `redis`: `redis-cli ping`
  - `rustfs`: HTTP health/readiness endpoint check
  - `backend`: `GET /api/v1/health/ready` (verifies MongoDB + Redis + RustFS connectivity)
  - `backend` uses `depends_on` with `condition: service_healthy` for `mongodb`, `redis`, and `rustfs`.
- **Persistent Volumes**:
  - `mongodb_data:/data/db`
  - `redis_data:/data`
  - `rustfs_data:/data`
  - `loki_data:/loki`
  - `grafana_data:/var/lib/grafana`
- **Restart Policies**: `unless-stopped` for all long-running services.
- **Graceful Shutdown**:
  - Backend traps `SIGTERM` and `SIGINT`: stops accepting new HTTP/Socket.IO connections, waits for in-flight requests (up to 10s), flushes Pino/OpenTelemetry buffers, closes Mongoose and Redis connections, and exits cleanly (`0`).

---

## 6. Development vs. Production-Like Configurations

| Aspect | Development (`compose.yaml` + `compose.dev.yaml`) | Production-Like (`compose.yaml` + `compose.prod.yaml`) |
| :--- | :--- | :--- |
| **Code Reload** | Bind mounts + `tsx watch` / `vite` HMR | Immutable multi-stage built images |
| **Port Exposure** | DB/Redis/RustFS Console optionally bound to `127.0.0.1` for local debugging | Only `nginx` (`80`/`443`) exposed publicly |
| **TLS / Cookies** | HTTP localhost; `COOKIE_SECURE=false` | HTTPS via Nginx; `COOKIE_SECURE=true`, HSTS enabled |
| **Secrets** | Local dev test values in `.env` | Strong rotated secrets; Razorpay test-mode keys |

---

## 7. Docker Acceptance Test Checklist

Every release candidate must pass automated verification for:
1. All services build cleanly from scratch (`docker compose build --no-cache`).
2. All services start and reach `healthy` status.
3. Frontend communicates with Backend through `nginx`.
4. Backend connects to `mongodb`, `redis`, and `rustfs` via service names.
5. MongoDB documents and RustFS objects persist across `docker compose down && docker compose up -d`.
6. Complete auth flow (register/login/refresh/logout) succeeds.
7. Booking creation & acceptance flow succeeds.
8. Operational logs appear in Loki/Grafana and business events appear in `AuditEvent`.
