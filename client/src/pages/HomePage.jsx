import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ExternalLink, FileSearch, LifeBuoy, PhoneCall, ShieldAlert } from 'lucide-react';
import { api } from '../services/api.js';
import { useArea } from '../constants/AreaContext.jsx';
import { SeverityBadge } from '../components/StatusBadge.jsx';
import { formatTimestamp } from '../constants/demoFallback.js';

export function HomePage() {
  const { areas, selectedAreaId, setSelectedAreaId, selectedArea, areasError } = useArea();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getAlerts(selectedAreaId)
      .then((data) => {
        if (active) {
          setAlerts(data?.alerts || []);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Unable to load active official alerts.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAreaId]);

  return (
    <div className="stack-lg">
      {/* Intro & Area Selector */}
      <section className="card stack-md">
        <div className="card-header">
          <div>
            <h1 className="page-title">SafeRoute Community Emergency Hub</h1>
            <p className="page-subtitle">
              One focused place to read sourced official alerts, locate verified help points,
              submit community hazard reports for review, and check moderation status.
            </p>
          </div>
          <div className="form-group" style={{ minWidth: '270px' }}>
            <label htmlFor="area-selector" className="form-label">
              Select pilot area
            </label>
            <select
              id="area-selector"
              className="form-control"
              value={selectedAreaId}
              onChange={(e) => setSelectedAreaId(e.target.value)}
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
            {selectedArea?.shortDescription && (
              <span className="form-hint">{selectedArea.shortDescription}</span>
            )}
          </div>
        </div>
        {areasError && <div className="notice-box warning">{areasError}</div>}
      </section>

      {/* Large Primary Actions */}
      <section aria-label="Primary actions" className="grid-3">
        <Link to="/map" className="action-tile primary">
          <h3>
            <Compass size={22} aria-hidden="true" />
            Open Map
          </h3>
          <p>
            View sourced alert zones, verified help facilities, reviewed hazards, and non-guaranteed
            route suggestions.
          </p>
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Open interactive map &rarr;</span>
        </Link>

        <Link to="/report" className="action-tile teal">
          <h3>
            <ShieldAlert size={22} aria-hidden="true" />
            Report a Hazard
          </h3>
          <p>
            Share a blocked road, flooding, smoke, or damaged infrastructure. Reports remain
            pending until moderated.
          </p>
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Submit hazard report &rarr;</span>
        </Link>

        <Link to="/help" className="action-tile outline">
          <h3>
            <LifeBuoy size={22} aria-hidden="true" />
            Find Help
          </h3>
          <p>
            Browse verified shelters, campus help desks, clinics, and assistance points with source
            and verification timestamps.
          </p>
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Browse verified help &rarr;</span>
        </Link>
      </section>

      {/* Active Official Alerts */}
      <section className="card stack-md" aria-labelledby="active-alerts-heading">
        <div className="card-header">
          <div>
            <h2 id="active-alerts-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
              Active Official Alerts ({alerts.length})
            </h2>
            <p className="page-subtitle">
              Every alert displays its originating source, issue timestamp, and expiry or review time.
            </p>
          </div>
          <Link to="/status" className="btn btn-secondary btn-sm">
            <FileSearch size={16} aria-hidden="true" />
            Track a Report ID
          </Link>
        </div>

        {loading && <p>Loading active alerts...</p>}
        {error && <div className="notice-box danger">{error}</div>}

        {!loading && !error && alerts.length === 0 && (
          <div className="notice-box">
            No active official alerts for this selected area right now. Expired notices are removed
            from active listings automatically.
          </div>
        )}

        <div className="stack-md">
          {alerts.map((alert) => (
            <article
              key={alert.id}
              className="card"
              style={{
                borderLeft: `5px solid ${
                  alert.severity === 'critical'
                    ? '#b91c1c'
                    : alert.severity === 'warning'
                    ? '#d97706'
                    : '#0d9488'
                }`
              }}
            >
              <div className="card-header" style={{ marginBottom: '0.45rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <SeverityBadge severity={alert.severity} />
                  {alert.isClosure && (
                    <span className="badge badge-critical">Official Closure Zone</span>
                  )}
                  {alert.isDemoData && <span className="badge badge-outdated">Sample Demo Data</span>}
                  {alert.isStale && (
                    <span className="badge badge-warning">Stale (&gt;24h) — Verify Locally</span>
                  )}
                </div>
                <span className="form-hint">Area: {alert.area}</span>
              </div>

              <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.08rem' }}>{alert.title}</h3>
              <p style={{ margin: '0 0 0.6rem' }}>{alert.message}</p>

              <div className="meta-row">
                <span>
                  <strong>Source:</strong>{' '}
                  {alert.sourceUrl ? (
                    <a href={alert.sourceUrl} target="_blank" rel="noreferrer">
                      {alert.sourceName} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  ) : (
                    alert.sourceName
                  )}
                </span>
                <span>
                  <strong>Issued:</strong> {formatTimestamp(alert.issuedAt)}
                </span>
                <span>
                  <strong>Expires / Review:</strong> {formatTimestamp(alert.expiresAt)}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Localized Demo Emergency Contact Info */}
      <section className="card stack-md" aria-labelledby="contacts-heading">
        <div className="card-header">
          <div>
            <h2 id="contacts-heading" style={{ margin: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <PhoneCall size={18} aria-hidden="true" />
              Pilot Area Contacts (Sample Data — Verify Local Numbers)
            </h2>
            <p className="page-subtitle">
              Emergency numbers vary by country and municipality. Do not rely on sample pilot
              numbers during an actual emergency; always verify and dial your local statutory
              emergency service.
            </p>
          </div>
        </div>

        <div className="grid-2">
          {(selectedArea?.demoContacts || []).map((item) => (
            <div key={item.label} className="notice-box stack-sm">
              <strong>{item.label}</strong>
              <div className="mono" style={{ fontWeight: 700 }}>
                {item.contact}
              </div>
              <div className="form-hint">{item.note}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
