# Warehouse Management UI

React + TypeScript + Vite frontend for the Warehouse Management System.

## Requirements

- Node.js 20 or later
- npm
- The Django API running locally or through an evaluation-provided URL

## Installation

```powershell
npm install
```

Copy `.env.example` to `.env` and set `VITE_API_BASE_URL`.

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
HOST=127.0.0.1
PORT=5173
```

The application also accepts `REACT_APP_API_BASE_URL` for compatibility.

## Run

```powershell
npm start
```

The default URL is `http://127.0.0.1:5173`. `HOST` and `PORT` are used by the
Vite development server.

Start the API first and seed it:

```powershell
cd ../warehouse-api
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

## Architecture

- React Router provides protected role-aware routes.
- Axios attaches JWT access tokens and refreshes expired access tokens.
- `AuthContext` stores the current user and tokens.
- Warehouse polling refreshes the map every four seconds while the page is active.
- Recharts renders occupancy history from the API.
- Playwright exercises Chromium workflows against the running API and UI.

No warehouse, dashboard or shuttle values are hardcoded by the frontend.

## Playwright

Supply demo credentials through environment variables:

```powershell
$env:EVAL_TECHNICIAN_USERNAME="..."
$env:EVAL_TECHNICIAN_PASSWORD="..."
$env:EVAL_AUDITOR_USERNAME="..."
$env:EVAL_AUDITOR_PASSWORD="..."
$env:API_BASE_URL="http://127.0.0.1:8000"
$env:UI_BASE_URL="http://127.0.0.1:5173"
npm test
```

The suite does not start its own UI server. Start UI and API services separately.

`PLAYWRIGHT_JSON_OUTPUT_FILE` can specify the full JSON reporter output path.

## Build

```powershell
npm run build
```

## Backend documentation

Backend setup and API documentation are maintained in the separate
`warehouse-api` repository:

- `warehouse-api/README.md`
- `warehouse-api/warehouse/README.md`
