# SafeRoute — Smart Emergency Navigation & Community Response Platform

> **Emergency Disclaimer:** SafeRoute provides informational support only. It does not guarantee route safety and is not a substitute for official emergency alerts, evacuation orders or emergency services. Follow instructions from local authorities.
>
> **Demo Pilot Notice:** Seeded records in this repository are clearly labelled `Demo / Sample Data — Not for Real Emergency Use` and represent a localized demonstration pilot for the Riverside District & University Campus area.

---

## 1. Project Overview

**SafeRoute** is a mobile-first responsive web application and progressive web app (PWA) designed to centralize official emergency notices, verified support locations, and moderated community hazard reports during floods, fires, severe weather, or roadway closures.

Instead of displaying unverified crowd-sourced pins as confirmed truth, SafeRoute enforces a structured verification workflow:

`Official Information + Community Report (Pending review) → Moderator Verification + Audit Log → Public Status Update`

## 2. Problem Statement & Solution

**Problem:** During local incidents, urgent notices are often scattered across social feeds, phone chains, and separate agency pages. Residents and students struggle to tell confirmed closures apart from rumors, verify which nearby shelters or help desks are open, or report a blocked road to the right coordination team.

**Solution:** SafeRoute unifies:
1. **Sourced Official Alerts** with severity level, area, source reference, issue time, and automatic expiry.
2. **Verified Help Locations** (shelters, help desks, clinics, assistance points) displaying operating status, source, and last-checked timestamp without implying unconfirmed availability.
3. **Moderated Hazard Reporting** where citizen submissions default to `Pending review`, strip uploaded photo EXIF metadata, hide unapproved images, and provide a public tracking ID (`SR-XXXXXX`) without exposing reporter identity.
4. **Closure-Aware Route Suggestions** using an ordinary street-routing provider that suppresses routes intersecting active authoritative closure zones and falls back cleanly when map tiles or routing services are unavailable.

## 3. Core Features & Screens

- **Landing / Home (`/`)**: Pilot area selector, visible emergency disclaimer, active official alerts with source/expiry metadata, primary action tiles (`Open Map`, `Report a Hazard`, `Find Help`), and localized sample pilot contacts.
- **Live Map & Route Support (`/map`)**: Interactive Leaflet + OpenStreetMap map with distinct layers (Help Points, Official Alert/Closure Zones, Verified Hazards, and clearly separated Pending/Unverified reports), marker detail inspector, manual landmark/click origin selection, ordinary route suggestions with closure suppression, and automatic + manual **Fallback List View** if map tiles are unavailable.
- **Report a Hazard (`/report`)**: Category selection (`blocked_road`, `flooding`, `fire_smoke`, `damaged_infrastructure`, `other`), description, approximate location via landmark or map click (plus opt-in browser location), observation timestamp, optional JPEG/PNG photo with server-side metadata removal, mandatory privacy consent notice, and `SR-XXXXXX` tracking receipt.
- **Track Report Status (`/status`)**: Public lookup by Report ID showing current status (`pending`, `clarification_requested`, `verified`, `rejected`, `outdated`), review timestamp, and moderator note without exposing reporter identity.
- **Find Help (`/help`)**: Filterable directory of verified shelters, help desks, medical facilities, and public assistance points with explicit unconfirmed-status warnings.
- **Moderator & Coordinator Dashboard (`/admin` & `/admin/login`)**: Protected JWT/cookie authentication, report moderation queue (Verify, Request Clarification, Mark Outdated, Reject, Remove Content), official alert publisher/expiry manager, help-location verification manager, confirmation dialogs for sensitive actions, and full accountability **Audit Log**.
- **About, Sources, Privacy & Disclaimer (`/about`)**: Governance, retention policy, and operational boundaries.

## 4. Tech Stack

- **Frontend:** React 18, Vite, React Router, Leaflet + OpenStreetMap tiles, Lucide Icons, Vitest + Testing Library
- **Backend:** Node.js, Express, Mongoose, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, Multer, Supertest + Node test runner
- **Database:** MongoDB

## 5. Folder Structure

```text
Project3/
├── client/
│   ├── public/               # PWA manifest & icon
│   ├── src/
│   │   ├── components/       # Layout, LeafletMapView, StatusBadge, ConfirmDialog
│   │   ├── constants/        # Area context, labels, disclaimers
│   │   ├── pages/            # Home, Map, Report, Status, FindHelp, Admin, About
│   │   ├── services/api.js   # REST API client
│   │   ├── styles/main.css   # Responsive civic UI stylesheet
│   │   ├── test/             # Frontend unit & UI tests
│   │   └── App.jsx
│   └── package.json
├── server/
│   ├── config/               # Pilot areas, MongoDB connector, demo seed script
│   ├── controllers/          # Alerts, help points, reports, routes, admin
│   ├── middleware/           # Auth, rate limiting, Multer upload, error handler
│   ├── models/               # User, Report, Alert, HelpPoint, AuditLog schemas
│   ├── routes/               # Express route definitions
│   ├── tests/                # Backend unit & API integration tests
│   ├── utils/                # Geo closure checks, validators, EXIF/PNG stripper
│   ├── app.js
│   └── server.js
├── docs/                     # Architecture, API spec, testing/deployment, demo guide
└── README.md
```

## 6. Setup Instructions

### Prerequisites
- Node.js 20+ and npm
- MongoDB 7+ (local `mongod` or MongoDB Atlas connection URI)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
Copy the example templates and update secrets before running:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 3. Seed demonstration data
```bash
npm run seed
```
This creates the sample pilot alerts, help locations, hazard reports, audit log entry, and the default coordinator account defined by `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

### 4. Start backend and frontend in development
```bash
# Terminal 1 — API server (http://localhost:5000)
npm run dev:server

# Terminal 2 — React + Vite app (http://localhost:5173)
npm run dev:client
```

### 5. Run automated tests & build
```bash
npm --prefix server test
npm --prefix client test
npm --prefix client run build
```

## 7. Environment Variables

### Backend (`server/.env`)
| Variable | Purpose | Default / Example |
| --- | --- | --- |
| `PORT` | Express API listen port | `5000` |
| `MONGODB_URI` | MongoDB or Atlas connection string | `mongodb://127.0.0.1:27017/saferoute` |
| `JWT_SECRET` | Secret key used to sign coordinator JWTs | Change in production |
| `JWT_EXPIRES_IN` | Session lifetime | `8h` |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins | `http://localhost:5173` |
| `ROUTING_API_URL` | External OSRM directions endpoint | `https://router.project-osrm.org/route/v1/driving` |
| `REPORT_RETENTION_DAYS` | Retention period before report TTL cleanup | `30` |
| `STALE_DATA_THRESHOLD_HOURS` | Age threshold to flag stale notices | `24` |
| `SEED_ADMIN_EMAIL` | Seeded coordinator login email | `coordinator@saferoute.local` |
| `SEED_ADMIN_PASSWORD` | Seeded coordinator login password | Set strong secret before deploy |

### Frontend (`client/.env`)
| Variable | Purpose | Default / Example |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Backend API base path | `http://localhost:5000/api` (or `/api` via Vite proxy) |

## 8. API Routes Summary

| Method & Route | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health check & live record counts |
| `GET /api/areas` | Public | Pilot zones, landmarks, sample contacts |
| `GET /api/alerts` | Public | Active, non-expired official alerts |
| `GET /api/help-points` | Public | Verified shelters, help desks, clinics |
| `GET /api/reports?status=verified` | Public | Verified public hazard reports (or `?status=pending` unverified markers) |
| `GET /api/reports/:codeOrId` | Public | Track report status by ID without reporter PII |
| `POST /api/reports` | Public (rate-limited) | Submit hazard report as `pending` with optional EXIF-stripped photo |
| `POST /api/routes/suggest` | Public | Ordinary directions checked against active authoritative closures |
| `GET /api/evidence/:filename` | Public/Admin | Serves photo publicly only after verification & image approval |
| `POST /api/admin/login` | Public (rate-limited) | Authenticate coordinator/moderator |
| `PATCH /api/admin/reports/:id` | Admin only | Verify, reject, request clarification, or mark outdated |
| `DELETE /api/admin/reports/:id` | Admin only | Remove report and photo under moderation policy |
| `POST /api/admin/alerts` & `PATCH /api/admin/alerts/:id` | Admin only | Publish, edit, or expire official alerts |
| `POST /api/admin/help-points` & `PATCH /api/admin/help-points/:id` | Admin only | Create, update status, or re-verify help locations |
| `GET /api/admin/audit-logs` | Admin only | Review chronological administrator audit trail |

Full specifications and checklists live in [docs/](docs/architecture.md).

## 9. Data Sources & Safety Disclaimer

- Default seeded data represents a synthetic pilot for **Riverside District & University Campus** and is tagged `Sample Demo Data`.
- Map tiles are rendered from OpenStreetMap subject to tile usage limits; route directions rely on an external street-routing provider when available and never compute unvalidated safety confidence scores.
- **SafeRoute does not guarantee route safety, verify live shelter capacity independently of listed sources, or replace official emergency dispatch and local authority instructions.**

## 10. Project Roles & Governance Model

- **Public Users:** View alerts, browse verified help locations, submit approximate hazard reports, and check moderation status.
- **Volunteers / Verified Responders (planned extension):** View admin-assigned operational tasks and submit verified facility status updates under an audit trail.
- **Administrators / Moderators:** Review community submissions, manage official alerts and help locations, enforce retention/removal policies, and maintain accountability via audit logs.

## 11. Future Scope

- Official municipal/CAP alert feed ingestion and opt-in push notifications
- Duplicate hazard report clustering and responder task assignment
- Authoritative road-network graph edge removal backed by verified municipal closure feeds
- Offline-cached static shelter and safety reference mode via Service Worker
- Multi-role volunteer and verified responder permissions
