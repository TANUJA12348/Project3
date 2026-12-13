import { EMERGENCY_DISCLAIMER } from '../constants/demoFallback.js';

export function AboutPage() {
  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <h1 className="page-title">About SafeRoute, Sources, Privacy &amp; Disclaimer</h1>
        <p className="page-subtitle">
          Governance, data provenance, privacy safeguards, and operational limitations for the
          SafeRoute pilot platform.
        </p>

        <div className="notice-box danger">
          <strong>Emergency Disclaimer:</strong> {EMERGENCY_DISCLAIMER}
        </div>
      </section>

      <section className="grid-2">
        <div className="card stack-sm">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Information &amp; Moderation Model</h2>
          <p style={{ margin: 0 }}>
            SafeRoute separates official alerts and verified help locations from citizen hazard
            reports:
          </p>
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            <li>
              <strong>Official Alerts:</strong> Published only by authenticated administrators with
              source name, source reference, issue time, and expiry/review time.
            </li>
            <li>
              <strong>Help Locations:</strong> Admin-verified facilities showing address, source,
              operating status, and last-checked timestamp. Capacity or open status is only shown
              when confirmed by a trusted source.
            </li>
            <li>
              <strong>Community Reports:</strong> Always enter the queue as <em>Pending review</em>{' '}
              and are never presented as confirmed road closures without moderator review.
            </li>
          </ul>
        </div>

        <div className="card stack-sm">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Privacy &amp; Data Retention</h2>
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            <li>
              <strong>Location Privacy:</strong> Browser geolocation is requested only when you
              click a location action; manual landmark selection and map pin entry always work if
              GPS permission is declined. Submitted coordinates are rounded to approximate street
              level.
            </li>
            <li>
              <strong>Minimum Data Collection:</strong> Do not submit names, faces, phone numbers,
              private residential addresses, identity documents, or personal medical details.
            </li>
            <li>
              <strong>Image Handling:</strong> Uploaded JPEG/PNG files undergo server-side EXIF and
              ancillary metadata stripping and remain inaccessible to the public until approved by a
              moderator.
            </li>
            <li>
              <strong>Retention &amp; Removal:</strong> Demo reports carry an automatic retention
              expiry window (default 30 days) and administrators can permanently remove
              inappropriate content with audit logging.
            </li>
          </ul>
        </div>
      </section>

      <section className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Map Tiles &amp; Route Suggestion Limits</h2>
        <p style={{ margin: 0 }}>
          Map rendering uses Leaflet and OpenStreetMap tiles (subject to OpenStreetMap tile usage
          policy). Optional route suggestions use an ordinary street-routing provider and check for
          intersections against active authoritative closure polygons or circles. If a route crosses
          an official closure, SafeRoute suppresses that suggestion. If map tiles or routing
          services are unavailable, SafeRoute shows a clear fallback list and error notice.
        </p>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          All pre-populated pilot records carry explicit <strong>Sample Demo Data</strong> tags and
          are intended solely for demonstration and testing, not live emergency dispatch.
        </p>
      </section>
    </div>
  );
}
