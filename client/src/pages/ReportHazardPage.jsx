import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, ShieldAlert } from 'lucide-react';
import { api, readStorage, writeStorage } from '../services/api.js';
import { useArea } from '../constants/AreaContext.jsx';
import { HAZARD_CATEGORIES } from '../constants/demoFallback.js';
import { LeafletMapView } from '../components/LeafletMapView.jsx';

export function ReportHazardPage() {
  const { areas, selectedAreaId, selectedArea } = useArea();

  const selectableAreas = useMemo(
    () => areas.filter((a) => a.id !== 'all'),
    [areas]
  );

  const initialArea =
    selectableAreas.find((a) => a.id === selectedAreaId) || selectableAreas[0] || selectedArea;

  const [category, setCategory] = useState('blocked_road');
  const [description, setDescription] = useState('');
  const [areaId, setAreaId] = useState(initialArea?.id || 'riverside-campus');
  const [areaLabel, setAreaLabel] = useState(
    initialArea?.landmarks?.[0]?.name || 'Campus Student Union Help Desk'
  );
  const [coords, setCoords] = useState({
    lat: initialArea?.center?.lat || 45.5117,
    lng: initialArea?.center?.lng || -122.6845
  });
  const [observedAt, setObservedAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [file, setFile] = useState(null);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [geoMessage, setGeoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedReport, setSubmittedReport] = useState(null);

  const currentAreaObj =
    selectableAreas.find((a) => a.id === areaId) || selectableAreas[0] || selectedArea;

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser location is unavailable. Please select a landmark or click the map.');
      return;
    }
    setGeoMessage('Checking approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setCoords({ lat, lng });
        setAreaLabel(`Approximate device location (${lat}, ${lng})`);
        setGeoMessage('Approximate location filled (rounded for privacy).');
      },
      () => {
        setGeoMessage(
          'Location permission declined or unavailable. Manual landmark selection and map click remain available.'
        );
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!consentAccepted) {
      setError('Please acknowledge the privacy and consent notice before submitting.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please enter a short description of at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('areaId', areaId);
      formData.append('areaLabel', areaLabel.trim());
      formData.append('lat', String(coords.lat));
      formData.append('lng', String(coords.lng));
      formData.append('observedAt', new Date(observedAt).toISOString());
      formData.append('consentAccepted', 'true');
      if (file) {
        formData.append('evidence', file);
      }

      const res = await api.submitReport(formData);
      setSubmittedReport(res.report);

      // Save locally so user can easily revisit status without creating an account
      const existing = JSON.parse(readStorage('saferoute_recent_reports') || '[]');
      const next = [
        {
          reportCode: res.report.reportCode,
          category: res.report.category,
          createdAt: res.report.createdAt
        },
        ...existing.filter((item) => item.reportCode !== res.report.reportCode)
      ].slice(0, 8);
      writeStorage('saferoute_recent_reports', JSON.stringify(next));
    } catch (err) {
      setError(err.message || 'Could not submit hazard report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedReport) {
    return (
      <section className="card stack-md" style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--verified-text)' }}>
          <CheckCircle2 size={28} aria-hidden="true" />
          <h1 className="page-title" style={{ margin: 0 }}>
            Hazard Report Received — Pending Review
          </h1>
        </div>
        <p style={{ margin: 0 }}>
          Thank you. Your report has been recorded as <strong>Pending review</strong> and will NOT
          appear as a confirmed public closure until a moderator verifies it.
        </p>

        <div className="notice-box stack-sm">
          <div>
            <strong>Report Tracking ID:</strong>{' '}
            <span className="mono" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
              {submittedReport.reportCode}
            </span>
          </div>
          <div>
            <strong>Current Status:</strong>{' '}
            <span className="badge badge-pending">Pending review</span>
          </div>
          <div>
            <strong>Approximate Area:</strong>{' '}
            {submittedReport.approximateLocation?.areaLabel || 'Selected pilot area'} (
            {submittedReport.approximateLocation?.lat}, {submittedReport.approximateLocation?.lng})
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link
            to={`/status?id=${encodeURIComponent(submittedReport.reportCode)}`}
            className="btn btn-primary"
          >
            Track This Report Status
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSubmittedReport(null);
              setDescription('');
              setFile(null);
              setConsentAccepted(false);
            }}
          >
            Submit Another Report
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <form className="card stack-md" onSubmit={handleSubmit} noValidate>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert size={24} aria-hidden="true" />
            Report a Local Hazard
          </h1>
          <p className="page-subtitle">
            Submissions enter moderation as Pending review. Please report observable street or
            infrastructure conditions only.
          </p>
        </div>

        {error && (
          <div className="notice-box danger" role="alert">
            {error}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="hazard-category" className="form-label">
            Hazard category
          </label>
          <select
            id="hazard-category"
            className="form-control"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {HAZARD_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="hazard-description" className="form-label">
            Short description (10–500 characters)
          </label>
          <textarea
            id="hazard-description"
            className="form-control"
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Example: Fallen tree branch obstructing southbound curb lane near Oak Crossing."
            required
          />
          <span className="form-hint">{description.length}/500 characters</span>
        </div>

        <div className="form-group">
          <label htmlFor="hazard-area" className="form-label">
            Pilot zone &amp; approximate landmark
          </label>
          <select
            id="hazard-area"
            className="form-control"
            value={areaId}
            onChange={(e) => {
              const nextId = e.target.value;
              setAreaId(nextId);
              const nextArea = selectableAreas.find((a) => a.id === nextId);
              if (nextArea) {
                const lm = nextArea.landmarks?.[0];
                if (lm) {
                  setCoords({ lat: lm.lat, lng: lm.lng });
                  setAreaLabel(lm.name);
                } else if (nextArea.center) {
                  setCoords({ lat: nextArea.center.lat, lng: nextArea.center.lng });
                }
              }
            }}
          >
            {selectableAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="hazard-landmark" className="form-label">
            Approximate intersection or landmark
          </label>
          <input
            id="hazard-landmark"
            type="text"
            className="form-control"
            maxLength={140}
            value={areaLabel}
            onChange={(e) => setAreaLabel(e.target.value)}
            placeholder="Nearest intersection, bridge approach, or campus building"
          />

          {currentAreaObj?.landmarks?.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.3rem' }}>
              {currentAreaObj.landmarks.map((lm) => (
                <button
                  key={lm.name}
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    setCoords({ lat: lm.lat, lng: lm.lng });
                    setAreaLabel(lm.name);
                  }}
                >
                  {lm.name}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', marginTop: '0.4rem' }}>
            <button type="button" className="btn btn-sm btn-secondary" onClick={handleUseLocation}>
              <MapPin size={14} aria-hidden="true" />
              Use Approximate My Location
            </button>
            <span className="form-hint mono">
              Pin: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </span>
          </div>
          {geoMessage && <span className="form-hint">{geoMessage}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="hazard-observed" className="form-label">
            Time observed
          </label>
          <input
            id="hazard-observed"
            type="datetime-local"
            className="form-control"
            value={observedAt}
            onChange={(e) => setObservedAt(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="hazard-evidence" className="form-label">
            Optional photo (JPEG or PNG, max 3 MB)
          </label>
          <input
            id="hazard-evidence"
            type="file"
            accept="image/jpeg,image/png"
            className="form-control"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <span className="form-hint">
            EXIF/camera location metadata is stripped on upload; photos remain hidden until
            reviewed by a moderator.
          </span>
        </div>

        <div className="notice-box warning stack-sm">
          <strong>Privacy &amp; Consent Notice</strong>
          <p style={{ margin: 0, fontSize: '0.88rem' }}>
            Do not submit personal medical details, recognisable faces, private residential
            addresses, phone numbers, or identifying information about other people.
          </p>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              style={{ marginTop: '3px' }}
            />
            <span>
              I confirm this report contains no personal or sensitive private information and
              understand it will stay Pending review until checked.
            </span>
          </label>
        </div>

        <button type="submit" className="btn btn-teal" disabled={submitting}>
          {submitting ? 'Submitting report...' : 'Submit Hazard Report'}
        </button>
      </form>

      {/* Interactive Pin Selector Map */}
      <div className="card stack-md">
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Select Approximate Location on Map</h2>
          <p className="form-hint" style={{ margin: '0.25rem 0 0' }}>
            Click anywhere on the map to place the approximate report marker (saved coordinates are
            rounded to protect privacy).
          </p>
        </div>
        <LeafletMapView
          center={coords}
          zoom={15}
          selectedPin={coords}
          onMapClick={(pt) => {
            setCoords({
              lat: Number(pt.lat.toFixed(4)),
              lng: Number(pt.lng.toFixed(4))
            });
          }}
          height="460px"
        />
      </div>
    </div>
  );
}
