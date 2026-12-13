# SafeRoute REST API Specification

Base URL (local development): `http://localhost:5000/api`

## Public Endpoints

### `GET /api/health`
Returns API status and current record counts for active alerts, verified help points, and verified reports.

### `GET /api/areas`
Returns defined demonstration pilot areas, map center coordinates, landmarks for manual location entry, and sample pilot contacts.

### `GET /api/alerts`
Lists active, non-expired official alerts.
- Query params:
  - `areaId` (optional, e.g., `riverside-campus`)
  - `includeExpired` (`true` | `false`, default `false`)

### `GET /api/help-points`
Lists verified help points (`shelters`, `help_desk`, `medical`, `assistance_point`).
- Query params:
  - `areaId` (optional)
  - `type` (optional)

### `GET /api/reports`
Returns public community hazard records.
- Query params:
  - `status`: `verified` (default — returns strictly moderator-verified public reports) or `pending` (returns sanitized unverified markers with `evidenceUrl: null` and redacted description). Other statuses return `403`.
  - `areaId` (optional)

### `GET /api/reports/:codeOrId`
Looks up a single report by `reportCode` (e.g. `SR-100101`) or MongoDB ObjectId. Exposes status, category, approximate area, moderator note, and review timestamp without exposing reporter identity or reviewer ID.

### `POST /api/reports`
Submits a new community hazard report (rate-limited). Accepts `application/json` or `multipart/form-data`.
- Fields:
  - `category`: one of `blocked_road`, `flooding`, `fire_smoke`, `damaged_infrastructure`, `other`
  - `description`: 10–500 characters
  - `lat`, `lng`: valid coordinates (`[-90, 90]`, `[-180, 180]`)
  - `areaId`, `areaLabel` (optional)
  - `observedAt` (ISO timestamp, cannot be in the future)
  - `consentAccepted`: must be `true`
  - `evidence`: optional JPEG/PNG upload (max 3 MB; metadata stripped on server; held hidden until moderator approval)
- Server always enforces `status: "pending"` and `evidenceApproved: false`.

### `POST /api/routes/suggest`
Requests ordinary street directions from `origin` to `destination` (`{ lat, lng }`) and evaluates the polyline against active authoritative closure zones.
- Responses:
  - `200` with `status: "suggested"` (non-guaranteed route suggestion + freshness metadata + disclaimer)
  - `200` with `status: "blocked_by_closure"` and `routeSuppressed: true` if intersecting an authoritative closure
  - `503` with `status: "unavailable"` if the routing provider cannot be reached

### `GET /api/evidence/:filename`
Serves uploaded evidence images. Accessible publicly only when the parent report is `verified` and `evidenceApproved` is `true`; otherwise requires authenticated administrator credentials (`403` for public callers).

---

## Administrator / Moderator Endpoints

All endpoints below (except `/api/admin/login` and `/api/admin/logout`) require a valid administrator JWT via `Authorization: Bearer <token>` or HTTP-only `saferoute_token` cookie. Unauthenticated requests receive `401`.

### `POST /api/admin/login`
Authenticates an administrator (`{ email, password }`), rate-limited, returns JWT and user profile, sets HTTP-only cookie, and records `ADMIN_LOGIN` in `auditLogs`.

### `POST /api/admin/logout`
Clears the authentication cookie.

### `GET /api/admin/me`
Returns the signed-in administrator profile.

### `GET /api/admin/reports?status=...`
Lists reports across moderation statuses (`pending`, `clarification_requested`, `verified`, `rejected`, `outdated`, `all`), including unmoderated evidence URLs for review.

### `PATCH /api/admin/reports/:id`
Updates report moderation status (`verified`, `rejected`, `clarification_requested`, `outdated`), `moderatorNote`, and `evidenceApproved`, recording `reviewedBy`, `reviewedAt`, and an `auditLogs` entry.

### `DELETE /api/admin/reports/:id`
Permanently deletes an inappropriate report and its uploaded evidence file, recording `REPORT_DELETE` in `auditLogs`.

### `GET /api/admin/alerts` | `POST /api/admin/alerts` | `PATCH /api/admin/alerts/:id`
Lists, publishes, updates, or expires official alerts (with optional authoritative closure geometry) and writes `auditLogs`.

### `GET /api/admin/help-points` | `POST /api/admin/help-points` | `PATCH /api/admin/help-points/:id`
Lists, creates, updates operating status/capacity notes, re-verifies timestamps, or archives help points and writes `auditLogs`.

### `GET /api/admin/audit-logs`
Lists the latest 200 accountability audit records.
