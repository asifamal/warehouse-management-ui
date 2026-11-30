# Warehouse Management System

React + TypeScript UI for the Warehouse Management assessment. The UI uses a
separate Django REST Framework API as the persistent source of truth.

- Design and architecture: [DESIGN.md](./DESIGN.md)
- AI assistance disclosure: [AI_USAGE.md](./AI_USAGE.md)
- Companion backend setup and API reference:
  [warehouse-api README](https://github.com/asifamal/warehouse-management-api/blob/main/README.md)

The backend and frontend have public GitHub repositories. Hosted service URLs
have not been configured or verified.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` (Vite 8 requirement)
- npm
- Python 3.11 verified for the backend

## Install

From this directory:

```powershell
npm install
```

## Environment variables

Copy `.env.example` to `.env` for local use. It contains placeholders, not
credentials.

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | Vite UI | Preferred API origin exposed to frontend code |
| `API_BASE_URL` | Vite config / Playwright tests | API origin; Vite maps it as a frontend define and tests use it for direct API checks |
| `REACT_APP_API_BASE_URL` | Vite UI | Compatibility input if the Vite-specific value is absent |
| `HOST` | Vite dev server | Bind hostname; defaults to `127.0.0.1` |
| `PORT` | Vite dev server | Bind port; defaults to `5173` |
| `UI_BASE_URL` | Playwright | UI base URL; preferred test target |
| `BASE_URL` | Playwright | Fallback UI base URL if `UI_BASE_URL` is unset |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | Full JSON test report path; default `test-results/results.json` |
| `EVAL_ADMIN_USERNAME/PASSWORD` | Playwright/backend seed | Evaluator-supplied admin account |
| `EVAL_AUDITOR_USERNAME/PASSWORD` | Playwright/backend seed | Evaluator-supplied auditor account |
| `EVAL_TECHNICIAN_USERNAME/PASSWORD` | Playwright/backend seed | Evaluator-supplied technician account |

The frontend does not contain hardcoded demo passwords. Use disposable
environment values for local runs; do not put hosted passwords in a public
repository or report.

The API configuration also accepts `SQLITE_PATH` and `DATABASE_URL`; see the
[backend README](https://github.com/asifamal/warehouse-management-api/blob/main/README.md).

## Start the applications independently

### Start backend

In a separate terminal, from `warehouse-api`:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

The evaluator runs database migrations and `seed_demo` before starting the API.
The public readiness path is `/health/`.

### Start frontend

In another terminal, from `warehouse-ui`:

```powershell
$env:VITE_API_BASE_URL="http://127.0.0.1:8000"
$env:HOST="127.0.0.1"
$env:PORT="5173"
npm start
```

Open `http://127.0.0.1:5173`. The UI and API can be started separately; the
Playwright config does not start competing servers.

## API integration

Axios sends JSON requests to the configured API origin and attaches the access
JWT as `Authorization: Bearer ...`. Login uses `/api/auth/login/`; warehouse
pages call the corresponding map, pallet, dashboard, history and shuttle API
routes. User administration uses `/api/users/`. See the backend README for
request and response schemas.

The map is loaded on entry and refreshed every four seconds while its page is
visible. Successful load/unload operations trigger an immediate refresh.
The browser signs the user out after five minutes without a foreground API
request. Automatic warehouse-map polling does not reset this inactivity timer.

## Application pages and role behavior

| Page/feature | Admin | Auditor | Technician |
|---|---|---|---|
| Warehouse map and pallet detail | Yes | Yes | Yes |
| Load/unload controls | Yes | Hidden | Yes |
| Dashboard/history navigation | Yes | Yes | Hidden |
| Shuttle status | Yes | Yes | Yes |
| User administration | Yes | Hidden | Hidden |

The API independently enforces write and user-administration permissions.
Dashboard and history endpoints enforce Admin/Auditor access in the backend;
the UI also hides those routes from Technicians.

## Project structure

```text
src/
  components/       App layout and protected-route component
  context/          Authentication context and hook
  pages/            Login, warehouse, dashboard, shuttle, users
  services/         Axios API client
  utils/            API error formatting
  App.tsx           React Router route tree
  types.ts          UI API/domain types
  App.css           Application layout and responsive styles
tests/
  warehouse.spec.ts Real UI/API Chromium end-to-end workflows
playwright.config.ts Playwright project, base URL and reporters
```

## Playwright

Install Chromium once:

```powershell
npx playwright install chromium
```

Start the backend and frontend separately, then provide the demo environment
variables and run:

```powershell
$env:EVAL_ADMIN_USERNAME="demo_admin"
$env:EVAL_ADMIN_PASSWORD="<disposable-password>"
$env:EVAL_AUDITOR_USERNAME="demo_auditor"
$env:EVAL_AUDITOR_PASSWORD="<disposable-password>"
$env:EVAL_TECHNICIAN_USERNAME="demo_technician"
$env:EVAL_TECHNICIAN_PASSWORD="<disposable-password>"
$env:API_BASE_URL="http://127.0.0.1:8000"
$env:UI_BASE_URL="http://127.0.0.1:5173"
$env:PLAYWRIGHT_JSON_OUTPUT_FILE="test-results/results.json"
npm test
```

`npm test` runs Chromium and emits both a terminal list and a full JSON report.
The suite uses actual UI/API calls and environment-supplied credentials. It
covers login/logout, invalid login, protected routes, role-specific controls,
dashboard API permissions, visible API authorization errors, pallet
loading/unloading, dashboard/shuttle, mobile overflow and cross-session
updates.

Latest verified local run after the API permission fixes: 19 Chromium tests
passed, with no failures or skips. A full JSON report is generated at the path
set by `PLAYWRIGHT_JSON_OUTPUT_FILE`; rerun tests to verify the current
checkout.

## Build and lint

```powershell
npm run build
npm run lint
```

The production build currently succeeds with a non-failing large bundle
warning related to the current dependency bundle.

## Limits and assessment status

Hosted UI/API URLs, public repository URLs, persistent hosted infrastructure
and PostgreSQL operation have not been configured or verified. The UI is
currently served by Vite; this repository does not define a separate
production hosting deployment. See [DESIGN.md](./DESIGN.md) for additional
assumptions and limitations.
