# ParkSmart Singapore

Parking companion app for Singapore. Aggregates carpark rates and availability across HDB, URA, and commercial (mall/private) carparks into one API, so drivers can search nearby options and compare true parking cost for a given duration.

See `docs/MASTER_PLAN.md` for the full product strategy and `docs/IMPLEMENTATION_PLAN.md` for the build plan.

## Structure

Turborepo + pnpm workspace:

| Package | Description |
|---|---|
| `apps/api` | Fastify API server: search/compare routes, data-ingestion fetchers, background jobs |
| `packages/shared` | Shared TypeScript types |

Key API modules (`apps/api/src`):

- `fetchers/` — ingestion pipelines for HDB, URA, and commercial carpark data (rates + normalization)
- `jobs/` — BullMQ background jobs: availability polling, rate sync, anomaly detection
- `routes/` — HTTP endpoints
- `db/` — Drizzle ORM schema, migrations, and seed script (PostgreSQL + PostGIS)

## Requirements

- Node.js + pnpm ≥ 11.3
- Docker (for PostgreSQL/PostGIS and Redis)
- API keys: LTA DataMall, URA Data Service, Mapbox (see `.env.example`)

## Getting started

```sh
pnpm install
docker compose up -d              # PostGIS on :5432, Redis on :6379
cp .env.example apps/api/.env     # then fill in API keys

pnpm --filter @parksmart/api db:migrate   # apply database migrations
pnpm --filter @parksmart/api seed         # seed reference data
pnpm dev                                  # start everything via turbo (API on :3000)
```

Data ingestion (run as needed, or rely on the background jobs):

```sh
pnpm --filter @parksmart/api fetch:all    # or fetch:hdb / fetch:ura / fetch:commercial
```

Other commands (repo root): `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm clean`.

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/search` | Find carparks near a location (with rates/availability) |
| `GET` | `/carparks/:id` | Carpark detail, including cost for a requested duration |
| `GET` | `/compare` | Compare total cost across carparks for a given stay |

Query parameter schemas live in `apps/api/src/validation/`.

## Configuration

Copy `.env.example` to `apps/api/.env`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (docker-compose default provided) |
| `REDIS_URL` | Redis connection string (used by BullMQ) |
| `LTA_DATAMALL_API_KEY` | LTA DataMall key — HDB carpark availability |
| `URA_API_ACCESS_KEY` | URA Data Service key — URA carpark rates/availability |
| `MAPBOX_ACCESS_TOKEN` | Mapbox key — walking-distance calculations |
| `PORT` / `HOST` | API bind address (defaults `3000` / `0.0.0.0`) |
