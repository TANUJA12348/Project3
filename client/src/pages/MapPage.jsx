import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Compass, Layers, List, MapPin, Navigation, RefreshCw } from 'lucide-react';
import { api } from '../services/api.js';
import { useArea } from '../constants/AreaContext.jsx';
import { LeafletMapView } from '../components/LeafletMapView.jsx';
import {
  OperatingStatusBadge,
  ReportStatusBadge,
  SeverityBadge
} from '../components/StatusBadge.jsx';
import {
  EMERGENCY_DISCLAIMER,
  formatCategory,
  formatHelpType,
  formatTimestamp
} from '../constants/demoFallback.js';

export function MapPage() {
  const { areas, selectedAreaId, setSelectedAreaId, selectedArea } = useArea();
  const [searchParams] = useSearchParams();

  const [alerts, setAlerts] = useState([]);
  const [helpPoints, setHelpPoints] = useState([]);
  const [verifiedReports, setVerifiedReports] = useState([]);
  const [pendingReports, setPendingReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');

  const [layerFilter, setLayerFilter] = useState('all'); // all | help | alerts | hazards
  const [showPendingLayer, setShowPendingLayer] = useState(true);
  const [viewMode, setViewMode] = useState('map'); // map | list
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [simulateTileFailure, setSimulateTileFailure] = useState(false);

  const [selectedItem, setSelectedItem] = useState(null);

  // Route suggestion state
  const allLandmarks = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const a of areas) {
      for (const l of a.landmarks || []) {
        const key = `${l.lat},${l.lng}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ ...l, areaId: a.id, areaName: a.name });
        }
      }
    }
    return list;
  }, [areas]);

  const [originCoords, setOriginCoords] = useState({ lat: 45.5119, lng: -122.6849, label: 'Campus Student Union Help Desk' });
  const [destCoords, setDestCoords] = useState({ lat: 45.5182, lng: -122.6789, label: 'Civic Plaza Shelter Hall (Demo Sample)' });
  const [pickMode, setPickMode] = useState(null); // null | 'origin' | 'destination'
  const [geoStatus, setGeoStatus] = useState('');
  const [routeResult, setRouteResult] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [routeLoading, setRouteLoading] = useState(false);

  const loadMapData = async () => {
    setLoading(true);
    setDataError('');
    try {
      const [alertsRes, helpRes, verifiedRes, pendingRes] = await Promise.all([
        api.getAlerts(selectedAreaId),
        api.getHelpPoints(selectedAreaId),
        api.getPublicReports('verified', selectedAreaId),
        api.getPublicReports('pending', selectedAreaId)
      ]);
      setAlerts(alertsRes?.alerts || []);
      setHelpPoints(helpRes?.helpPoints || []);
      setVerifiedReports(verifiedRes?.reports || []);
      setPendingReports(pendingRes?.reports || []);
    } catch (err) {
      setDataError(err.message || 'Unable to fetch map layer data from API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMapData();
  }, [selectedAreaId]);

  useEffect(() => {
    const destId = searchParams.get('helpId');
    if (destId && helpPoints.length > 0) {
      const match = helpPoints.find((hp) => hp.id === destId);
      if (match) {
        setSelectedItem({ kind: 'helpPoint', data: match });
        if (match.location) {
          setDestCoords({ lat: match.location.lat, lng: match.location.lng, label: match.name });
        }
      }
    }
  }, [searchParams, helpPoints]);

  const visibleHelpPoints = layerFilter === 'all' || layerFilter === 'help' ? helpPoints : [];
  const visibleAlerts = layerFilter === 'all' || layerFilter === 'alerts' ? alerts : [];
  const visibleVerified = layerFilter === 'all' || layerFilter === 'hazards' ? verifiedReports : [];
  const visiblePending =
    showPendingLayer && (layerFilter === 'all' || layerFilter === 'hazards') ? pendingReports : [];

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable. Use manual landmark selection or click the map.');
      return;
    }
    setGeoStatus('Requesting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setOriginCoords({ lat, lng, label: `My approximate location (${lat}, ${lng})` });
        setGeoStatus('Origin updated from device location.');
      },
      () => {
        setGeoStatus(
          'Location permission denied or unavailable. Manual landmark search and map selection still work.'
        );
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const handleMapClick = (coords) => {
    if (pickMode === 'origin') {
      setOriginCoords({ ...coords, label: `Map pin (${coords.lat}, ${coords.lng})` });
      setPickMode(null);
    } else if (pickMode === 'destination') {
      setDestCoords({ ...coords, label: `Map pin (${coords.lat}, ${coords.lng})` });
      setPickMode(null);
    }
  };

  const handleSuggestRoute = async () => {
    setRouteLoading(true);
    setRouteError('');
    setRouteResult(null);
    try {
      const res = await api.suggestRoute({
        origin: originCoords,
        destination: destCoords
      });
      setRouteResult(res);
    } catch (err) {
      setRouteError(
        err.message ||
          'Map routing service is currently unavailable. Please review the verified help list and follow local authority instructions.'
      );
    } finally {
      setRouteLoading(false);
    }
  };

  const showFallbackList = viewMode === 'list' || mapUnavailable;

  return (
    <div className="stack-md">
      {/* Controls & Filters */}
      <section className="card stack-md">
        <div className="card-header">
          <div>
            <h1 className="page-title">Live Information Map &amp; Route Support</h1>
            <p className="page-subtitle">
              Click any marker or alert zone to inspect source, status, and last-checked timestamp.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <select
              aria-label="Filter map by pilot area"
              className="form-control"
              style={{ width: 'auto', minWidth: '220px' }}
              value={selectedAreaId}
              onChange={(e) => setSelectedAreaId(e.target.value)}
            >
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn btn-sm ${showFallbackList ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setMapUnavailable(false);
                setSimulateTileFailure(false);
                setViewMode((prev) => (prev === 'map' ? 'list' : 'map'));
              }}
            >
              <List size={15} aria-hidden="true" />
              {showFallbackList ? 'Switch to Map View' : 'Show List View'}
            </button>

            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => {
                setSimulateTileFailure((prev) => !prev);
                setMapUnavailable((prev) => !prev);
              }}
              title="Test fallback behavior when map tile service is unavailable"
            >
              {simulateTileFailure ? 'Restore Map Tiles' : 'Test Tile Fallback'}
            </button>

            <button type="button" className="btn btn-sm btn-secondary" onClick={loadMapData}>
              <RefreshCw size={15} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {/* Layer Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="filter-pills" role="group" aria-label="Map layer filters">
            <button
              type="button"
              className={`pill-btn ${layerFilter === 'all' ? 'active' : ''}`}
              onClick={() => setLayerFilter('all')}
            >
              <Layers size={14} style={{ marginRight: '4px', verticalAlign: 'text-bottom' }} aria-hidden="true" />
              All layers
            </button>
            <button
              type="button"
              className={`pill-btn ${layerFilter === 'help' ? 'active' : ''}`}
              onClick={() => setLayerFilter('help')}
            >
              Help points ({helpPoints.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${layerFilter === 'alerts' ? 'active' : ''}`}
              onClick={() => setLayerFilter('alerts')}
            >
              Official alerts ({alerts.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${layerFilter === 'hazards' ? 'active' : ''}`}
              onClick={() => setLayerFilter('hazards')}
            >
              Verified hazards ({verifiedReports.length})
            </button>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={showPendingLayer}
              onChange={(e) => setShowPendingLayer(e.target.checked)}
            />
            Show Pending / Unverified reports ({pendingReports.length})
          </label>
        </div>

        {/* Map Legend */}
        <div className="meta-row" aria-label="Map legend" style={{ paddingTop: '0.25rem' }}>
          <span>
            <strong style={{ color: '#0d9488' }}>● H / S / +</strong> Verified Help Point
          </span>
          <span>
            <strong style={{ color: '#b91c1c' }}>■ ! Zone</strong> Official Alert / Closure
          </span>
          <span>
            <strong style={{ color: '#ea580c' }}>● V</strong> Verified Hazard
          </span>
          <span>
            <strong style={{ color: '#b45309' }}>◌ ?</strong> Pending Review (Unverified — not a confirmed closure)
          </span>
        </div>
      </section>

      {dataError && (
        <div className="notice-box danger">
          <strong>Map data error:</strong> {dataError}
        </div>
      )}

      {mapUnavailable && (
        <div className="notice-box warning" role="alert">
          <AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} aria-hidden="true" />
          <strong>Map tile service unavailable:</strong> Showing the accessible fallback list of
          verified help points, official alerts, and reviewed hazards.
        </div>
      )}

      {pickMode && (
        <div className="notice-box" role="status">
          Click anywhere on the map to set the <strong>{pickMode}</strong> point, or{' '}
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => setPickMode(null)}>
            Cancel pick
          </button>
        </div>
      )}

      {/* Map + Side Inspector & Route Assistant */}
      <div className="map-workspace">
        <div className="stack-md">
          {!showFallbackList ? (
            <LeafletMapView
              center={selectedArea?.center || { lat: 45.5122, lng: -122.6785 }}
              zoom={selectedArea?.zoom || 14}
              helpPoints={visibleHelpPoints}
              alerts={visibleAlerts}
              verifiedReports={visibleVerified}
              pendingReports={visiblePending}
              routePolyline={
                routeResult && !routeResult.routeSuppressed ? routeResult.polyline : null
              }
              selectedPin={pickMode ? originCoords : null}
              onSelectItem={setSelectedItem}
              onMapClick={handleMapClick}
              simulateTileFailure={simulateTileFailure}
              onTileUnavailable={() => setMapUnavailable(true)}
            />
          ) : (
            <div className="card stack-md" aria-label="Fallback list view">
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                Fallback Directory View ({loading ? 'Loading...' : 'Live Records'})
              </h2>

              {visibleAlerts.length > 0 && (
                <div className="stack-sm">
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>Official Alerts &amp; Closures</h3>
                  {visibleAlerts.map((a) => (
                    <div key={a.id} className="notice-box stack-sm">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>{a.title}</strong>
                        <SeverityBadge severity={a.severity} />
                      </div>
                      <div>{a.message}</div>
                      <div className="meta-row">
                        <span>Source: {a.sourceName}</span>
                        <span>Issued: {formatTimestamp(a.issuedAt)}</span>
                        <span>Expires: {formatTimestamp(a.expiresAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {visibleHelpPoints.length > 0 && (
                <div className="stack-sm">
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>Verified Help Locations</h3>
                  {visibleHelpPoints.map((hp) => (
                    <div key={hp.id} className="notice-box stack-sm">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>
                          {hp.name} ({formatHelpType(hp.type)})
                        </strong>
                        <OperatingStatusBadge status={hp.operatingStatus} />
                      </div>
                      <div>
                        {hp.address} • Coords: {hp.location.lat}, {hp.location.lng}
                      </div>
                      <div className="meta-row">
                        <span>Contact: {hp.contact}</span>
                        <span>Source: {hp.source}</span>
                        <span>Verified: {formatTimestamp(hp.lastVerifiedAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {visibleVerified.length > 0 && (
                <div className="stack-sm">
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>Verified Community Hazards</h3>
                  {visibleVerified.map((rep) => (
                    <div key={rep.id} className="notice-box stack-sm">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>
                          {formatCategory(rep.category)} ({rep.reportCode})
                        </strong>
                        <ReportStatusBadge status={rep.status} />
                      </div>
                      <div>{rep.description}</div>
                      <div className="meta-row">
                        <span>
                          Approx: {rep.approximateLocation?.areaLabel || 'Pilot area'} (
                          {rep.approximateLocation?.lat}, {rep.approximateLocation?.lng})
                        </span>
                        <span>Reviewed: {formatTimestamp(rep.reviewedAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {visiblePending.length > 0 && (
                <div className="stack-sm">
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>
                    Pending / Unverified Reports (Not Confirmed Closures)
                  </h3>
                  {visiblePending.map((rep) => (
                    <div key={rep.id} className="notice-box warning stack-sm">
                      <strong>
                        {formatCategory(rep.category)} ({rep.reportCode}) — Pending Review
                      </strong>
                      <div className="meta-row">
                        <span>
                          Approx: {rep.approximateLocation?.areaLabel || 'Pilot area'} (
                          {rep.approximateLocation?.lat}, {rep.approximateLocation?.lng})
                        </span>
                        <span>Submitted: {formatTimestamp(rep.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side Panel: Selected Marker Details + Route Suggestions */}
        <aside className="stack-md">
          {/* Selected Item Inspector */}
          <div className="card stack-sm" aria-live="polite">
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              <MapPin size={17} style={{ verticalAlign: 'text-bottom', marginRight: '5px' }} aria-hidden="true" />
              Selected Map Detail
            </h2>

            {!selectedItem && (
              <p className="form-hint" style={{ margin: 0 }}>
                Select a help point, official alert zone, or hazard marker on the map to inspect its
                status, provenance source, and verification timestamp.
              </p>
            )}

            {selectedItem?.kind === 'helpPoint' && (
              <div className="stack-sm">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <OperatingStatusBadge status={selectedItem.data.operatingStatus} />
                  <span className="badge badge-advisory">{formatHelpType(selectedItem.data.type)}</span>
                </div>
                <strong>{selectedItem.data.name}</strong>
                <div>{selectedItem.data.address}</div>
                {selectedItem.data.capacityNote && (
                  <div className="notice-box success">{selectedItem.data.capacityNote}</div>
                )}
                <div className="meta-row">
                  <span>Contact: {selectedItem.data.contact}</span>
                  <span>Source: {selectedItem.data.source}</span>
                  <span>Last verified: {formatTimestamp(selectedItem.data.lastVerifiedAt)}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-teal"
                  onClick={() =>
                    setDestCoords({
                      lat: selectedItem.data.location.lat,
                      lng: selectedItem.data.location.lng,
                      label: selectedItem.data.name
                    })
                  }
                >
                  Use as Route Destination
                </button>
              </div>
            )}

            {selectedItem?.kind === 'alert' && (
              <div className="stack-sm">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <SeverityBadge severity={selectedItem.data.severity} />
                  {selectedItem.data.isClosure && (
                    <span className="badge badge-critical">Authoritative Closure</span>
                  )}
                </div>
                <strong>{selectedItem.data.title}</strong>
                <p style={{ margin: 0 }}>{selectedItem.data.message}</p>
                <div className="meta-row">
                  <span>Source: {selectedItem.data.sourceName}</span>
                  <span>Issued: {formatTimestamp(selectedItem.data.issuedAt)}</span>
                  <span>Expires: {formatTimestamp(selectedItem.data.expiresAt)}</span>
                </div>
              </div>
            )}

            {selectedItem?.kind === 'report' && (
              <div className="stack-sm">
                <ReportStatusBadge status={selectedItem.data.status} />
                <strong>
                  {formatCategory(selectedItem.data.category)} ({selectedItem.data.reportCode})
                </strong>
                <p style={{ margin: 0 }}>{selectedItem.data.description}</p>
                {selectedItem.data.moderatorNote && (
                  <div className="notice-box">
                    <strong>Moderator note:</strong> {selectedItem.data.moderatorNote}
                  </div>
                )}
                {selectedItem.data.evidenceUrl && (
                  <img
                    src={api.resolveEvidenceUrl(selectedItem.data.evidenceUrl)}
                    alt="Moderated hazard evidence"
                    style={{ width: '100%', borderRadius: '8px', maxHeight: '180px', objectFit: 'cover' }}
                  />
                )}
                <div className="meta-row">
                  <span>Observed: {formatTimestamp(selectedItem.data.observedAt)}</span>
                  <span>
                    Reviewed:{' '}
                    {selectedItem.data.reviewedAt
                      ? formatTimestamp(selectedItem.data.reviewedAt)
                      : 'Not yet reviewed'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Route Suggestion Widget */}
          <div className="card stack-md">
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Navigation size={17} aria-hidden="true" />
                Route Suggestion (Informational)
              </h2>
              <p className="form-hint" style={{ margin: '0.25rem 0 0' }}>
                Requests ordinary street directions and suppresses routes intersecting official
                closure zones. Never claims guaranteed safety.
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="route-origin-select" className="form-label">
                Origin
              </label>
              <select
                id="route-origin-select"
                className="form-control"
                value={`${originCoords.lat},${originCoords.lng}`}
                onChange={(e) => {
                  const found = allLandmarks.find((l) => `${l.lat},${l.lng}` === e.target.value);
                  if (found) setOriginCoords({ lat: found.lat, lng: found.lng, label: found.name });
                }}
              >
                {!allLandmarks.some(
                  (lm) => `${lm.lat},${lm.lng}` === `${originCoords.lat},${originCoords.lng}`
                ) && (
                  <option value={`${originCoords.lat},${originCoords.lng}`}>
                    {originCoords.label}
                  </option>
                )}
                {allLandmarks.map((lm) => (
                  <option key={`orig-${lm.areaId}-${lm.name}`} value={`${lm.lat},${lm.lng}`}>
                    {lm.name}
                  </option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                <button type="button" className="btn btn-sm btn-secondary" onClick={handleUseMyLocation}>
                  Use My Location
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setPickMode('origin')}
                >
                  Pick on Map
                </button>
              </div>
              {geoStatus && <span className="form-hint">{geoStatus}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="route-dest-select" className="form-label">
                Destination (Help Point or Landmark)
              </label>
              <select
                id="route-dest-select"
                className="form-control"
                value={`${destCoords.lat},${destCoords.lng}`}
                onChange={(e) => {
                  const hp = helpPoints.find(
                    (h) => `${h.location?.lat},${h.location?.lng}` === e.target.value
                  );
                  if (hp) {
                    setDestCoords({ lat: hp.location.lat, lng: hp.location.lng, label: hp.name });
                    return;
                  }
                  const lm = allLandmarks.find((l) => `${l.lat},${l.lng}` === e.target.value);
                  if (lm) setDestCoords({ lat: lm.lat, lng: lm.lng, label: lm.name });
                }}
              >
                {!helpPoints.some(
                  (hp) => `${hp.location?.lat},${hp.location?.lng}` === `${destCoords.lat},${destCoords.lng}`
                ) &&
                  !allLandmarks.some(
                    (lm) => `${lm.lat},${lm.lng}` === `${destCoords.lat},${destCoords.lng}`
                  ) && (
                    <option value={`${destCoords.lat},${destCoords.lng}`}>{destCoords.label}</option>
                  )}
                {helpPoints.map((hp) => (
                  <option key={`dest-hp-${hp.id}`} value={`${hp.location.lat},${hp.location.lng}`}>
                    {hp.name}
                  </option>
                ))}
                {allLandmarks.map((lm) => (
                  <option key={`dest-lm-${lm.areaId}-${lm.name}`} value={`${lm.lat},${lm.lng}`}>
                    {lm.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSuggestRoute}
              disabled={routeLoading}
            >
              <Compass size={16} aria-hidden="true" />
              {routeLoading ? 'Checking closures & directions...' : 'Get Route Suggestion'}
            </button>

            {routeError && (
              <div className="notice-box warning" role="alert">
                <strong>Routing unavailable:</strong> {routeError}
              </div>
            )}

            {routeResult?.routeSuppressed && (
              <div className="notice-box danger stack-sm" role="alert">
                <strong>{routeResult.label}</strong>
                <p style={{ margin: 0 }}>{routeResult.warning}</p>
                {routeResult.blockingClosures?.map((bc) => (
                  <div key={bc.id} style={{ fontSize: '0.84rem' }}>
                    • <strong>{bc.title}</strong> ({bc.sourceName})
                  </div>
                ))}
                <div className="form-hint" style={{ color: 'inherit' }}>
                  {EMERGENCY_DISCLAIMER}
                </div>
              </div>
            )}

            {routeResult && !routeResult.routeSuppressed && routeResult.status === 'suggested' && (
              <div className="notice-box stack-sm">
                <strong>{routeResult.label}</strong>
                <div className="meta-row">
                  <span>Distance: {(routeResult.distanceMeters / 1000).toFixed(2)} km</span>
                  <span>Est. travel: {Math.max(1, Math.round(routeResult.durationSeconds / 60))} min</span>
                </div>
                <div className="form-hint">
                  Closure data checked: {formatTimestamp(routeResult.freshness?.checkedAt)} (
                  {routeResult.freshness?.activeClosureCount ?? 0} active closures checked).{' '}
                  {routeResult.freshness?.isStale
                    ? 'Warning: closure source data is older than 24h.'
                    : ''}
                </div>

                {routeResult.nearbyVerifiedHazards?.length > 0 && (
                  <div className="notice-box warning">
                    <strong>Verified hazard nearby:</strong>{' '}
                    {routeResult.nearbyVerifiedHazards.map((h) => h.description).join(' ')}
                  </div>
                )}

                {routeResult.nearbyPendingCount > 0 && (
                  <div className="notice-box warning">
                    <strong>Unverified notice:</strong> {routeResult.nearbyPendingCount} pending
                    community report(s) exist near this corridor (unverified — not confirmed closures).
                  </div>
                )}

                <div className="form-hint">{routeResult.disclaimer}</div>

                {routeResult.steps?.length > 0 && (
                  <details>
                    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                      View ordinary directions ({routeResult.steps.length} steps)
                    </summary>
                    <ol style={{ paddingLeft: '1.2rem', margin: '0.5rem 0 0', fontSize: '0.85rem' }}>
                      {routeResult.steps.slice(0, 12).map((step, idx) => (
                        <li key={idx}>
                          {step.instruction} ({step.distanceMeters} m)
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
