import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LifeBuoy, MapPin } from 'lucide-react';
import { api } from '../services/api.js';
import { useArea } from '../constants/AreaContext.jsx';
import { OperatingStatusBadge } from '../components/StatusBadge.jsx';
import { HELP_TYPES, formatHelpType, formatTimestamp } from '../constants/demoFallback.js';

export function FindHelpPage() {
  const { areas, selectedAreaId, setSelectedAreaId } = useArea();
  const [typeFilter, setTypeFilter] = useState('all');
  const [helpPoints, setHelpPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getHelpPoints(selectedAreaId, typeFilter)
      .then((res) => {
        if (active) setHelpPoints(res?.helpPoints || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load verified help locations.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAreaId, typeFilter]);

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="card-header">
          <div>
            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <LifeBuoy size={24} aria-hidden="true" />
              Find Verified Help Locations
            </h1>
            <p className="page-subtitle">
              Shelters, campus help desks, clinics, and public assistance points managed by
              administrators. Capacity or open status is shown only when confirmed by a trusted
              source.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="filter-pills" role="group" aria-label="Facility type filter">
            {HELP_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                className={`pill-btn ${typeFilter === t.value ? 'active' : ''}`}
                onClick={() => setTypeFilter(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter help locations by area"
            className="form-control"
            style={{ width: 'auto', minWidth: '240px' }}
            value={selectedAreaId}
            onChange={(e) => setSelectedAreaId(e.target.value)}
          >
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading && <p>Loading verified help locations...</p>}
      {error && <div className="notice-box danger">{error}</div>}

      {!loading && !error && helpPoints.length === 0 && (
        <div className="notice-box">No verified help points match the selected filters.</div>
      )}

      <section className="grid-2" aria-label="Help point cards">
        {helpPoints.map((hp) => (
          <article key={hp.id} className="card stack-sm">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                <OperatingStatusBadge status={hp.operatingStatus} />
                <span className="badge badge-advisory">{formatHelpType(hp.type)}</span>
                {hp.isDemoData && <span className="badge badge-outdated">Sample Demo Data</span>}
              </div>
              {hp.isStale && <span className="badge badge-warning">Check freshness</span>}
            </div>

            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{hp.name}</h2>
            <div>
              <strong>Address / Area:</strong> {hp.address}
            </div>
            <div>
              <strong>Contact:</strong> <span className="mono">{hp.contact}</span>
            </div>

            {hp.operatingStatus === 'confirmed_open' && hp.capacityNote ? (
              <div className="notice-box success">{hp.capacityNote}</div>
            ) : (
              <div className="notice-box">
                {hp.operatingStatus === 'unconfirmed'
                  ? 'Operating status and capacity are unconfirmed. Contact the listed source before travelling.'
                  : 'Verify availability and intake capacity directly with the facility contact.'}
              </div>
            )}

            <div className="meta-row">
              <span>
                <strong>Source:</strong>{' '}
                {hp.sourceUrl ? (
                  <a href={hp.sourceUrl} target="_blank" rel="noreferrer">
                    {hp.source} <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : (
                  hp.source
                )}
              </span>
              <span>
                <strong>Last verified:</strong> {formatTimestamp(hp.lastVerifiedAt)}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.35rem' }}>
              <Link to={`/map?helpId=${encodeURIComponent(hp.id)}`} className="btn btn-primary btn-sm">
                <MapPin size={14} aria-hidden="true" />
                View on Map &amp; Route Check
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
