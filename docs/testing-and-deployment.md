# SafeRoute Testing & Deployment Checklist

## 1. Functional & Safety Verification Checklist

| Check | Expected Behavior | Verification Method |
| --- | --- | --- |
| Responsive mobile & desktop layout | Navigation, cards, forms, and map remain readable and touch-usable on narrow and wide screens. | CSS responsive grid + manual UI inspection |
| Submit report with missing fields or unaccepted consent | Validation error shown; no invalid database record created. | `server/tests/api.test.js` & `client/src/test/App.test.jsx` |
| Submit valid report | Record created with `Pending review` status, `SR-XXXXXX` code, stripped image metadata, and hidden unmoderated photo. | `server/tests/api.test.js` |
| Public requests verified reports | Pending reports are excluded from `GET /api/reports?status=verified`. | `server/tests/api.test.js` |
| Non-admin calls moderation endpoint | Request rejected with `401` (unauthenticated) or `403` (unauthorized role). | `server/tests/api.test.js` |
| Admin verifies a report | Status transitions to `verified`, `reviewedAt` & `reviewedBy` recorded, `AuditLog` entry written. | `server/tests/api.test.js` |
| Official alert expiry | Expired alert is automatically marked `expired` and hidden from active `GET /api/alerts`. | `server/tests/api.test.js` |
| Location permission denied / unavailable | Manual pilot landmark selector and map click selection remain fully functional. | UI implementation in `MapPage.jsx` & `ReportHazardPage.jsx` |
| Map tiles or routing API unavailable | App shows clear error notice and accessible fallback list without fabricated confidence scores. | `server/tests/api.test.js` & `client/src/test/App.test.jsx` |
| Route intersects authoritative closure | Route suggestion is suppressed and user is directed to official instructions. | `server/tests/api.test.js` |

## 2. Deployment Checklist

1. **Frontend Hosting**: Build static bundle (`npm --prefix client run build`) and deploy `client/dist/` to Vercel, Netlify, or equivalent static host; set `VITE_API_BASE_URL` to your HTTPS backend `/api` URL.
2. **Backend Hosting**: Deploy `server/` to Render, Railway, Fly.io, or a Node.js host with HTTPS enabled.
3. **Database**: Configure MongoDB Atlas (or secured MongoDB instance) with restricted network allowlist and least-privilege database user.
4. **Environment Variables**: Set `MONGODB_URI`, `JWT_SECRET` (strong random 32+ char secret), `CORS_ORIGIN` (exact deployed frontend origin), `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` in hosting secrets. Never commit `.env` files.
5. **Demo Data Labelling**: Ensure any seeded pilot data remains clearly labelled `"Demo / not for real emergency use"` until replaced with verified local authority feeds.
6. **Tile Provider Policy**: Review OpenStreetMap tile usage policy before public traffic and switch to a commercial/managed tile provider key if traffic scales beyond volunteer tile allowances.
7. **Visible Governance**: Verify the About, Sources, Privacy & Disclaimer page (`/about`) and top emergency disclaimer banner remain clearly visible in production.
