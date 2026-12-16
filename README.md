# linkshort

Minimal URL shortener API (Node.js 22, Express, PostgreSQL). It is only a workload
for the DevOps projects: build, ship, run and observe it.

## Endpoints

| Method | Path               | Description                                                                                                                                      |
| ------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/healthz`         | Liveness, never touches the DB                                                                                                                   |
| GET    | `/readyz`          | Readiness, 200 only if `SELECT 1` works (503 otherwise)                                                                                          |
| GET    | `/metrics`         | Prometheus metrics (`http_requests_total`, `http_request_duration_seconds`, `links_created_total`, `link_redirects_total`, default Node metrics) |
| GET    | `/version`         | `{version, commit}` from `APP_VERSION` / `GIT_SHA`                                                                                               |
| GET    | `/error`           | Always returns 500 (for alert testing); disable with `ENABLE_ERROR_ENDPOINT=false`                                                               |
| POST   | `/api/links`       | Body `{"url": "https://...", "code": "optional"}` -> 201 / 400 / 409                                                                             |
| GET    | `/api/links`       | Latest 50 links                                                                                                                                  |
| GET    | `/api/links/:code` | Link details with click count                                                                                                                    |
| DELETE | `/api/links/:code` | 204 / 404                                                                                                                                        |
| GET    | `/:code`           | 302 redirect, increments clicks                                                                                                                  |

## Configuration (environment only)

See `.env.example`. Required: `DATABASE_URL` (add `?sslmode=require` for hosted Postgres).

| Variable                 | Default      | Notes                                                                |
| ------------------------ | ------------ | -------------------------------------------------------------------- |
| `PORT`                   | 3000         | Listen port                                                          |
| `BASE_URL`               | request host | Used to build `shortUrl` (set it behind a proxy/ingress)             |
| `LOG_LEVEL`              | info         | JSON logs to stdout (pino)                                           |
| `MIGRATE_ON_START`       | false        | Runs `migrations/*.sql` at boot, guarded by a Postgres advisory lock |
| `ENABLE_ERROR_ENDPOINT`  | true         |                                                                      |
| `BREAK_READINESS`        | false        | Forces `/readyz` to 503 (failure scenario helper)                    |
| `APP_VERSION`, `GIT_SHA` | dev, unknown | Exposed on `/version`                                                |

## Run locally

```bash
docker run -d --name pg -e POSTGRES_USER=linkshort -e POSTGRES_PASSWORD=linkshort \
  -e POSTGRES_DB=linkshort -p 5432:5432 postgres:17-alpine
cp .env.example .env && export $(grep -v '^#' .env | xargs)
npm ci
npm run migrate
npm start
npm test
```

## Runtime contract (for the container)

- Entry point: `node src/server.js`, listens on `$PORT`, handles `SIGTERM` gracefully.
- Needs `package.json`, `node_modules` (prod deps only), `src/` and `migrations/`.
- Runs fine as a non-root user with a read-only filesystem (writes nothing to disk).
- Migrations can run from the app (`MIGRATE_ON_START`) or separately (`npm run migrate`, e.g. a Job / init container).
