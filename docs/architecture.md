# SafeRoute Technical Architecture & Safety Design

## 1. System Architecture

SafeRoute follows a separated client-server architecture designed to keep unverified public input strictly isolated from official alerts and curated support locations:

```
Browser (React + Vite + Leaflet)
   │
   ▼  HTTPS / JSON + Multipart REST API
Express Server (Validation, Rate Limiting, JWT Auth, EXIF Stripping)
   │
   ▼
MongoDB (Users, Reports, Alerts, HelpPoints, AuditLogs)
```

- **Frontend (`client/`)**: React 18, Vite, React Router, Leaflet + OpenStreetMap tiles (subject to OpenStreetMap tile usage policy). Includes a progressive web app manifest (`manifest.webmanifest`) and automatic fallback list views if map tiles are unreachable.
- **Backend (`server/`)**: Node.js, Express, Mongoose, Helmet, CORS origin restriction, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, and Multer with pure-JS JPEG/PNG metadata stripping.

## 2. Database Collections

| Collection | Key Fields | Governance Notes |
| --- | --- | --- |
| `users` | `name`, `email`, `passwordHash`, `role`, `verifiedAt`, `createdAt` | Passwords hashed with bcrypt (`select: false`); MVP uses `admin`/`moderator` roles. |
| `reports` | `reportCode`, `category`, `description`, `approximateLocation`, `observedAt`, `status`, `moderatorNote`, `reviewedAt`, `reviewedBy`, `evidenceUrl`, `evidenceApproved`, `expiresAt` | Server always sets initial status to `pending`; TTL index enforces retention expiry; reporter identity is never collected or exposed. |
| `alerts` | `title`, `message`, `severity`, `area`, `areaId`, `sourceName`, `sourceUrl`, `issuedAt`, `expiresAt`, `status`, `isClosure`, `closureZone` | Only authenticated admins publish/expire alerts; expired alerts are automatically marked `expired` and hidden from active listings. |
| `helpPoints` | `name`, `type`, `location`, `areaId`, `address`, `contact`, `source`, `sourceUrl`, `operatingStatus`, `capacityNote`, `lastVerifiedAt`, `status` | Capacity notes are surfaced only when `operatingStatus === 'confirmed_open'`. |
| `auditLogs` | `actorId`, `actorName`, `actorEmail`, `action`, `targetType`, `targetId`, `timestamp`, `note`, `details` | Records every moderation decision, alert publication/expiry, help point update, and sign-in event. |

## 3. Route Logic & Closure Behavior

SafeRoute does **not** invent a proprietary "safest route" algorithm in the MVP. Instead:

1. `POST /api/routes/suggest` calls an ordinary street-routing provider (`ROUTING_API_URL`, defaulting to OSRM).
2. Before returning directions, the backend checks the route polyline geometrically against every active official alert marked `isClosure: true` with a `closureZone` (circle or polygon).
3. If the route intersects any authoritative closure zone, the route polyline and steps are **suppressed**, and the response warns the user with the blocking official source and timestamps.
4. Unreviewed (`pending`) community reports are never treated as confirmed closures; if nearby, they are surfaced solely as non-authoritative unverified notices.
5. If the routing provider is unreachable or closure data is stale, SafeRoute states so plainly and never displays a fabricated confidence score.

## 4. Privacy & Moderation Controls

- **Location Privacy**: Geolocation permission is requested only on explicit user action; manual landmark selection and map pin placement always remain available. Coordinates submitted in hazard reports are rounded to ~4 decimal places.
- **Image Privacy**: Uploaded JPEG/PNG files are validated by magic bytes, stripped of EXIF/XMP/COM/ancillary metadata chunks before saving to disk, and gated behind `/api/evidence/:filename` so unmoderated images return `403` to public callers until explicitly approved by a moderator.
- **Minimum Data**: Users are prompted via a mandatory consent acknowledgement not to submit personal medical details, faces, private home addresses, or information about other people.
