# Warehouse Management System - Design

## 1. Overview

This project implements a small warehouse-management assessment system. The
application maintains a persistent 5-by-5 warehouse map, allows technicians and
administrators to load and unload synthetic pallet records, and provides
read-only warehouse, dashboard and shuttle information.

The UI and API are separate applications in separate repositories. The API is
the source of truth for users, roles, stock, locations and snapshots. The UI
does not simulate stock in browser state.

## 2. System architecture

```mermaid
flowchart LR
    Browser["React + TypeScript UI"]
    Router["React Router"]
    Client["Axios API client"]
    API["Django REST Framework API"]
    Auth["JWT authentication and role permissions"]
    DB[("SQLite locally / DATABASE_URL database")]
    Browser --> Router
    Router --> Client
    Client -->|"Bearer access token / JSON"| API
    API --> Auth
    Auth --> DB
    API --> DB
```

In the current local setup, Vite serves the frontend on port 5173 and Django
serves the API on port 8000. CORS allows the frontend origin. SQLite is the
verified database; PostgreSQL configuration exists but was not verified
against a running PostgreSQL service.

No hosted deployment URL or provider is configured in the project yet.

## 3. Technology stack

### Frontend

- React and TypeScript
- Vite
- React Router
- Axios
- Recharts
- Playwright with Chromium

### Backend

- Python 3.11 verified in the local development environment
- Django 5.2
- Django REST Framework
- SimpleJWT
- django-cors-headers
- SQLite locally; optional `DATABASE_URL` configuration for PostgreSQL

## 4. Frontend architecture

- `src/App.tsx` declares routes.
- `src/components/ProtectedRoute.tsx` guards authenticated and role-specific
  paths.
- `src/components/AppLayout.tsx` displays navigation based on the saved user
  role.
- `src/context/AuthContext.tsx` performs login/logout and holds user state.
- `src/services/api.ts` configures Axios, attaches the access JWT and attempts
  an access-token refresh after a 401 response.
- `src/pages/` contains login, warehouse, dashboard, shuttle and user pages.
- `src/types.ts` describes API entities used by the UI.
- `src/App.css` and `src/index.css` provide responsive styling.
- `tests/warehouse.spec.ts` contains real-browser tests against the running UI
  and API.

The UI stores the access token, refresh token and basic user object in
`localStorage`. This is a simple assessment implementation, not a hardened
production token-storage design.

## 5. Backend architecture

- `accounts` defines the custom user model, authentication, user management
  and permission classes.
- `warehouse` defines warehouse models, API views, URL routes, tests and the
  `seed_demo` management command.
- `config/settings.py` chooses the database and configures JWT, CORS and
  allowed hosts.
- `config/urls.py` mounts the health check, authentication, user-management
  and warehouse routes.

Views use DRF `APIView` and plain request/response data; there are no serializers
in the current API implementation.

## 6. Database schema and relationships

### `accounts.User`

Extends Django `AbstractUser` with a required `role`: `admin`, `auditor` or
`technician`. Django stores a password hash, not the clear-text password.

### `warehouse.Location`

Stores `code`, `column_letter`, `row_number` and `location_type`. The code is
unique, and database checks constrain the 5-by-5 coordinate/type rules.

### `warehouse.Pallet`

Stores unique `pallet_number` and `barcode`, product name, positive quantity,
load/unload timestamps and an optional foreign key to `Location`.

- Active: non-null storage location and null `unloaded_at`.
- Unloaded: null location and non-null `unloaded_at`.

The foreign key uses `PROTECT`. An unloaded record remains, so its identifiers
cannot be reused.

### `warehouse.OccupancySnapshot`

Stores one row per `snapshot_date`, with `occupied_count` and `free_count`.
Constraints limit both counts to 0-24 and require their sum to be 24.

### `warehouse.Shuttle`

Stores a unique identifier, status and battery percentage from 0 to 100. The
model supports multiple records; the seed command creates `SH-001` on a fresh
database, and the read endpoint returns the first shuttle by database ID.

Relationships: a location can have many historical pallet records, but a
conditional unique constraint permits at most one active pallet at that
location. Unloaded pallets have no location. Snapshots and shuttles are
independent records.

## 7. Warehouse grid and A1 behavior

The grid has columns A-E and rows 1-5. A1 is the one transfer point; the other
24 coordinates are storage locations. `seed_demo` creates all 25 locations on
a fresh database.

A1 is represented in the map as `location_type: "transfer"`,
`status: "transfer_point"`, `occupied: false`, and `pallet: null`. The API
rejects loading to A1. During unload, the application represents a pallet
returning to A1 by clearing the pallet's storage location and marking it
unloaded; there is no separate A1 tray-clear operation or physical shuttle
integration.

The UI uses green and the label "Available" for free locations, red and
"Occupied" for occupied locations, and a distinct dark treatment and label for
A1. A selected occupied location displays pallet number, barcode, product,
quantity, load time and location.

## 8. Pallet lifecycle and occupancy

Loading creates a pallet row with the chosen storage location and `loaded_at`.
Unloading clears `location`, sets `unloaded_at` and preserves the pallet row.
The database prevents duplicate identifiers, invalid active/unloaded states,
non-positive quantities and more than one active pallet per location.

Current occupancy is calculated from active pallet rows whose location is a
storage location. It is not stored as a boolean on `Location`. Capacity is
always 24, excluding A1.

## 9. Occupancy snapshots and history

Successful load and unload operations update or create today's snapshot with
the current active pallet count and its complement to 24. The date uses Django
`timezone.localdate()`; the configured application timezone is UTC.

The API returns up to seven snapshot rows, newest seven first from the query
and then reversed to chronological order. If a database has fewer than seven
rows, fewer rows are returned.

`seed_demo` creates six synthetic prior-day counts (8, 9, 10, 11, 10, 12) and a
today row calculated from current stock. These prior values are reproducible
sample history, not reconstructed historical transactions and not guaranteed
to match current stock. Re-seeding updates today's row to current occupancy
and leaves existing prior-day snapshot rows unchanged.

## 10. Shuttle status

`GET /api/warehouse/shuttle/` reads the first shuttle record and returns its
identifier, status and battery percentage. The endpoint is read-only. There is
no status editing, battery simulation or physical hardware integration.

## 11. Authentication and permissions

The API issues SimpleJWT access and refresh tokens at login. Access tokens are
valid for 60 minutes and refresh tokens for 7 days. The browser sends the
access token using `Authorization: Bearer <token>`. Logout requires
authentication and blacklists the submitted refresh token.

The refresh view returns a new access token and returns the same submitted
refresh token; despite the rotation settings/comment, this custom view does not
rotate or blacklist refresh tokens during refresh. Expired or invalid access
tokens are handled by the Axios interceptor, which calls the refresh endpoint;
if that request fails, local browser tokens are removed and the user is sent to
login.

The UI also clears its local login after five minutes without a foreground API
request. Automatic warehouse-map polling is excluded from this timer, and
activity is shared across tabs. This client-side idle limit does not change the
API's access- or refresh-token lifetimes.

The UI also clears its local login after five minutes without a foreground API
request. Automatic warehouse-map polling is excluded from this timer, and
activity is shared across tabs. This client-side idle limit does not change the
API's access- or refresh-token lifetimes.

| Capability | Admin | Auditor | Technician |
|---|---:|---:|---:|
| Warehouse map and pallet details | Read | Read | Read |
| Shuttle | Read | Read | Read |
| Dashboard/history in UI | Read | Read | Not linked in UI |
| Dashboard/history API | Authenticated read | Authenticated read | Authenticated read |
| Load/unload | Yes | No | Yes |
| User management | Yes | No | No |

The backend load/unload views enforce Admin/Technician roles; user endpoints
enforce Admin. All warehouse read endpoints require authentication. The
dashboard API currently uses `IsAuthenticated` for all roles; the UI presents
the dashboard link to Admin and Auditor only.

## 12. API endpoint reference

All examples use JSON. Protected endpoints require a Bearer access token.

### Authentication

| Method and path | Access | Behavior |
|---|---|---|
| `POST /api/auth/login/` | Public | `username`, `password`; returns `access`, `refresh`, and `user` (`id`, `username`, `role`) |
| `POST /api/auth/refresh/` | Public | `refresh`; returns `access` and `refresh` |
| `POST /api/auth/logout/` | Authenticated | `refresh`; blacklists it where valid |
| `GET /api/auth/me/` | Authenticated | Returns profile fields without password |

### User management (Admin only)

| Method and path | Behavior |
|---|---|
| `GET /api/users/` | Returns a list of safe user records |
| `POST /api/users/` | Accepts `username`, `email`, `password`, `role` |
| `GET /api/users/{id}/` | Returns one safe user record |
| `PATCH /api/users/{id}/` | Accepts `role` and/or boolean `is_active` |
| `DELETE /api/users/{id}/` | Soft-deactivates; cannot deactivate own account |
| `POST /api/users/{id}/set-password/` | Accepts `password` |

User data does not contain password hashes.

### Warehouse reads

| Method and path | Response |
|---|---|
| `GET /api/warehouse/map/` | `{ "locations": [...], "capacity": 24, "occupied": n, "free": n }` |
| `GET /api/warehouse/shuttle/` | `{ "identifier": "...", "status": "...", "battery_percentage": n }` |
| `GET /api/warehouse/dashboard/` | `{ "occupied": n, "free": n, "capacity": 24 }` |
| `GET /api/warehouse/dashboard/history/` | `{ "history": [{ "date": "YYYY-MM-DD", "occupied": n, "free": n }] }` |

Each map location has `code`, `row`, `column`, `location_type`, `occupied`,
`status` and `pallet`. The pallet is null for A1/free locations; otherwise it
contains `id`, `pallet_number`, `barcode`, `product_name`, `quantity` and
`loaded_at`.

### Stock operations

Admin and Technician only:

`POST /api/warehouse/pallets/load/`

```json
{
  "pallet_number": "PAL-2001",
  "barcode": "BC-2001",
  "product_name": "Bearing Kit",
  "quantity": 12,
  "destination_location": "B3"
}
```

Successful response: HTTP 201 with `detail`, a `pallet` object and `location`.
The code also accepts `destination` or `location_code` in place of
`destination_location`.

`POST /api/warehouse/pallets/unload/`

```json
{"pallet_number": "PAL-2001"}
```

One of `pallet_identifier`, `pallet_number`, `barcode`, `pallet_id` or `id` is
accepted. Success returns HTTP 200 with `detail`, `pallet_number` and the
previous storage `location`.

Warehouse operation errors have the form `{"error": "...", "code": "..."}`.
Validation failures, missing records and conflicts use appropriate 400, 404
and 409 responses.

## 13. Load and unload transaction sequences

```mermaid
sequenceDiagram
    actor Operator
    participant UI as React UI
    participant API as Django API
    participant DB as Database
    Operator->>UI: Submit pallet and destination
    UI->>API: POST /api/warehouse/pallets/load/
    API->>API: Check authenticated role and input
    API->>DB: Begin atomic transaction; lock destination
    API->>DB: Check location and uniqueness
    API->>DB: full_clean() and insert active pallet
    API->>DB: Recalculate occupancy and update today's snapshot
    alt all steps succeed
        DB-->>API: Commit
        API-->>UI: 201 loaded response
        UI->>API: Refresh warehouse map
    else validation or database error
        DB-->>API: Roll back transaction
        API-->>UI: JSON error response
    end
```

```mermaid
sequenceDiagram
    actor Operator
    participant UI as React UI
    participant API as Django API
    participant DB as Database
    Operator->>UI: Confirm unload
    UI->>API: POST /api/warehouse/pallets/unload/
    API->>API: Check authenticated Admin/Technician role
    API->>DB: Begin atomic transaction; lock pallet
    API->>DB: Set location null and unloaded_at
    API->>DB: full_clean(), save, recalculate occupancy and snapshot
    alt all steps succeed
        DB-->>API: Commit
        API-->>UI: 200 unloaded response
        UI->>API: Refresh map
    else validation or database error
        DB-->>API: Roll back transaction
        API-->>UI: JSON error response
    end
```

The loading view uses `select_for_update()` for the destination and an
existing conditional unique database constraint for active pallets. The
database constraint is the final integrity barrier. The exact locking behavior
depends on the database; it was tested with SQLite's test suite, not under
concurrent PostgreSQL load.

## 14. Cross-session synchronization

The warehouse map page requests `/api/warehouse/map/` at initial render and
polls every four seconds while the document is visible. After a successful
load/unload, the current page refreshes immediately. Another open page sees
changes on a subsequent poll.

```mermaid
sequenceDiagram
    participant A as Browser session A
    participant API as Django API
    participant DB as Shared database
    participant B as Browser session B
    loop Every 4 seconds while visible
        B->>API: GET /api/warehouse/map/
        API->>DB: Read current active pallet state
        DB-->>API: Current locations and pallets
        API-->>B: Map response
    end
    A->>API: Load/unload request
    API->>DB: Commit pallet and snapshot transaction
    A->>API: Immediate map refresh
    Note over B: Next poll renders the committed state
```

Polling is not websocket-based. Requests are skipped when the document is
hidden. The current component starts its polling interval when mounted while
visible; automatic resumption after a tab becomes visible is not separately
implemented if it was initially mounted while hidden.

## 15. Error handling and limitations

- Backend validation errors from warehouse operations return a consistent
  error/code JSON shape.
- `full_clean()`, uniqueness constraints, check constraints and atomic
  transactions protect the modeled workflows.
- The frontend displays API errors, loading states and success notices for
  warehouse operations.
- An API failure during polling keeps the existing map state and displays an
  error message.
- Shuttle and dashboard pages show API errors; there is no physical shuttle
  integration.
- The UI persists JWTs in `localStorage`; a hardened production security
  review and deployment configuration remain outstanding.
- Concurrent production behavior and PostgreSQL-specific behavior are
  unverified.
- There are no hosted service URLs configured.

## 16. Testing strategy

Backend tests use Django `TestCase` and DRF `APIClient`. They exercise models,
database constraints, authentication, permissions, seed idempotency, warehouse
reads and pallet operations, including rollback when snapshot update fails.

Frontend Playwright tests use real Chromium, the real UI and the Django API.
The suite reads demo credentials from `EVAL_*` environment variables and does
not configure `webServer`; UI and API must be started independently. Tests cover
role-specific login/access, map display, pallet load/unload, the direct API
denial for an auditor, dashboard/shuttle data, mobile overflow and
cross-session synchronization.

Most recently recorded local results: 78 Django tests passed and 12 Chromium
Playwright tests passed. These are local results, not a claim of hosted
verification. Re-run the README commands to reproduce them.

## 17. Deployment and evaluator setup

The project has local setup support, not a verified hosted deployment. The API
supports a SQLite path through `SQLITE_PATH` and has a `DATABASE_URL` branch
for PostgreSQL; SQLite has been tested. The UI is run through Vite's
development server locally. Hosted service URLs, persistent hosted database
and deployment process still need to be selected and verified.

The API's `evaluation.json` sets `DJANGO_ALLOWED_HOSTS`, maps `CORS_ALLOWED_ORIGINS`
from `{ui_url}`, runs `python manage.py seed_demo`, and uses `/health/` as a
public readiness URL. The evaluator supplies local demo credentials through
the `EVAL_*` variables.

## 18. Assumptions and trade-offs

- Shuttle movement is represented as an immediate database operation; there
  is no animation or hardware interface.
- A1 is never counted against the 24 storage locations.
- A pallet's identifiers remain unique after unloading.
- The UI's dashboard navigation matches the requested Auditor/Admin dashboard,
  while the API allows any authenticated role to read its dashboard endpoints.
- Seeded historical counts are synthetic samples, not an audit/event history.
- Refresh-token rotation is not implemented by the custom refresh endpoint,
  even though the settings specify rotation.
- Hosting, production security hardening and PostgreSQL verification are
  deferred.
