# GeoOps

Geospatial infrastructure intelligence platform for planning, surveying, and maintaining physical assets across projects and organizations.

GeoOps combines a **Django + GeoDjango (PostGIS)** backend with a **React + TypeScript + OpenLayers** frontend. Teams can manage organizations and projects, import spatial layers, maintain survey control points, and track infrastructure assets with condition, geometry, and geo-referenced photos on an interactive map.

## Features

- **Organizations & Projects** — role-based organization membership (`system_admin`, `org_admin`, `gis_manager`, `surveyor`, `gis_analyst`, `viewer`) and project isolation.
- **GIS Layers** — GeoJSON import with upload validation, per-layer visibility, styling, and feature inspection.
- **Infrastructure Assets** — points, lines, and polygons with asset codes, types (road, bridge, drainage, building, streetlight, power pole, water facility, control point, other), condition ratings, filtering, editing, and deletion.
- **Asset Photos** — upload, list, and delete photos attached to assets.
- **Survey Control Points** — control point management with metric coordinate handling and spatial queries.
- **Interactive Map** — OpenLayers map with basemap switching, condition-based asset styling, layer visibility controls, map measurement tools, and an inspector panel.
- **Authentication & API Docs** — JWT authentication (SimpleJWT) and OpenAPI/Swagger/ReDoc documentation.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Python 3.12, Django 5.1, Django REST Framework, GeoDjango, PostGIS |
| Auth | `djangorestframework-simplejwt` (Bearer tokens) |
| API schema | `drf-spectacular` (OpenAPI, Swagger UI, ReDoc) |
| Frontend | React 19, TypeScript, Vite, OpenLayers 10, TanStack Query, Zustand |
| Testing | pytest + pytest-django (backend), Vitest + Testing Library (frontend) |
| Infrastructure | Docker, Docker Compose, PostgreSQL/PostGIS 16-3.4 |

## Repository Structure

```text
GeoOps/
├── backend/
│   ├── config/              # Django settings (base, development, production)
│   └── apps/
│       ├── core/            # Health check, auth endpoints
│       ├── organizations/   # Organizations and memberships
│       ├── projects/        # Projects scoped to organizations
│       ├── surveys/         # Control points
│       ├── layers/          # GIS layers, features, GeoJSON import
│       └── assets/          # Assets and asset photos
├── frontend/
│   └── src/
│       ├── app/             # App shell, store, layout
│       ├── features/        # auth, map, layers, assets
│       ├── services/        # API client
│       └── types/           # Shared TypeScript types
├── data/                    # Uploaded media (gitignored)
├── scripts/                 # Helper scripts
├── tests/                   # Cross-cutting tests
├── docker-compose.yml
└── .env.example
```

## Quick Start

### Prerequisites

- Docker and Docker Compose

### Run with Docker Compose

1. Create your environment file:

   ```bash
   cp .env.example .env
   ```

   For local development, update the `POSTGRES_*` and `DATABASE_URL` values so the credentials match (for example, replace `change-me` in both places with the same password), and set a real `DJANGO_SECRET_KEY`.

2. Start the stack:

   ```bash
   docker compose up --build
   ```

   This starts:
   - PostGIS on `localhost:5432`
   - Django API on `http://localhost:8000`
   - Vite frontend on `http://localhost:5173`

3. Apply database migrations:

   ```bash
   docker compose exec django python manage.py migrate
   ```

4. Create a superuser and log in:

   ```bash
   docker compose exec django python manage.py createsuperuser
   ```

   Then open `http://localhost:5173` and sign in with your credentials.

### Local Development (without Docker)

Backend (requires Python 3.12, GDAL/GEOS/PROJ libraries, and a running PostGIS instance):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgis://geoops:change-me@localhost:5432/geoops
python manage.py migrate
python manage.py runserver
```

Frontend:

```bash
cd frontend
npm ci
npm run dev
```

## API Overview

All endpoints are served under `/api/v1/` except health, admin, and docs. Unless noted, endpoints require a JWT access token: `Authorization: Bearer <access>`.

| Area | Endpoint |
| --- | --- |
| Health check | `GET /health/` |
| Obtain JWT | `POST /api/v1/auth/token/` |
| Refresh JWT | `POST /api/v1/auth/token/refresh/` |
| Verify JWT | `POST /api/v1/auth/token/verify/` |
| Current user | `GET /api/v1/auth/me/` |
| Organizations | `/api/v1/organizations/` |
| Organization members | `/api/v1/organizations/<slug>/members/` |
| Projects | `/api/v1/projects/` |
| Control points | `/api/v1/control-points/` |
| Layers | `/api/v1/layers/` |
| Layer import | `POST /api/v1/layers/import/` |
| Layer features | `GET /api/v1/layers/<id>/features/` |
| Assets | `/api/v1/assets/` |
| Asset photos | `/api/v1/assets/<id>/photos/` |
| Admin | `/admin/` |

Interactive API documentation:

- Swagger UI: `http://localhost:8000/api/docs/`
- ReDoc: `http://localhost:8000/api/redoc/`
- OpenAPI schema: `http://localhost:8000/api/schema/`

## Environment Variables

See `.env.example` for the full list.

| Variable | Description |
| --- | --- |
| `DJANGO_SECRET_KEY` | Django secret key (required in production) |
| `DJANGO_DEBUG` | `True` or `False` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated allowed hosts |
| `POSTGRES_DB` | PostGIS database name |
| `POSTGRES_USER` | PostGIS user |
| `POSTGRES_PASSWORD` | PostGIS password |
| `POSTGRES_HOST` | PostGIS host (e.g. `postgis` in Docker) |
| `POSTGRES_PORT` | PostGIS port |
| `DATABASE_URL` | Django database URL (`postgis://user:pass@host:port/db`) |
| `GEOOPS_UPLOAD_ROOT` | Root directory for uploaded media (defaults to `backend/data` locally, `/app/data` in Docker) |

## Testing & Quality Checks

Backend (from `backend/`, with a configured `DATABASE_URL` pointing to PostGIS):

```bash
pytest
```

Frontend (from `frontend/`):

```bash
npm test
npm run lint
npm run build
```

## Data & Uploads

Uploaded files (such as asset photos and imported layer data) are stored under `GEOOPS_UPLOAD_ROOT`; in Docker Compose this is mounted from `./data` to `/app/data`. The `data/` directory is gitignored — do not commit large spatial datasets.
