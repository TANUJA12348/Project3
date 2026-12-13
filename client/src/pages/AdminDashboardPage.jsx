import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellPlus, ClipboardCheck, History, LifeBuoy, LogOut, ShieldCheck } from 'lucide-react';
import { api, readStorage } from '../services/api.js';
import { useArea } from '../constants/AreaContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import {
  OperatingStatusBadge,
  ReportStatusBadge,
  SeverityBadge
} from '../components/StatusBadge.jsx';
import {
  HELP_TYPES,
  OPERATING_STATUS_LABELS,
  formatCategory,
  formatHelpType,
  formatTimestamp
} from '../constants/demoFallback.js';

function ProtectedEvidencePreview({ evidenceUrl }) {
  const [src, setSrc] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!evidenceUrl) return undefined;
    let objectUrl = null;
    let active = true;

    const resolved = api.resolveEvidenceUrl(evidenceUrl);
    const token = readStorage('saferoute_admin_token');

    if (evidenceUrl.startsWith('/api/evidence/') && token) {
      fetch(resolved, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include'
      })
        .then((res) => {
          if (!res.ok) throw new Error('Image unavailable');
          return res.blob();
        })
        .then((blob) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        })
        .catch(() => {
          if (active) setLoadFailed(true);
        });
    } else {
      setSrc(resolved);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [evidenceUrl]);

  if (!evidenceUrl) return null;
  if (loadFailed) return <span className="form-hint">Unable to preview uploaded evidence.</span>;
  if (!src) return <span className="form-hint">Loading unmoderated evidence preview...</span>;

  return (
    <img
      src={src}
      alt="Uploaded report evidence awaiting review"
      style={{ maxWidth: '280px', maxHeight: '160px', borderRadius: '8px', objectFit: 'cover', border: '1px solid #cbd5e1' }}
    />
  );
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { areas } = useArea();

  const [adminUser, setAdminUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('reports'); // reports | alerts | helpPoints | audit

  const [reports, setReports] = useState([]);
  const [reportFilter, setReportFilter] = useState('pending');
  const [alerts, setAlerts] = useState([]);
  const [helpPoints, setHelpPoints] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [modNotes, setModNotes] = useState({});
  const [approveImages, setApproveImages] = useState({});
  const [statusFeedback, setStatusFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmState, setConfirmState] = useState({ open: false });

  // New alert form state
  const [alertForm, setAlertForm] = useState({
    title: '',
    message: '',
    severity: 'warning',
    areaId: 'riverside-campus',
    sourceName: '',
    sourceUrl: '',
    expiresInHours: '24',
    isClosure: false,
    closureLat: '45.5117',
    closureLng: '-122.6845',
    closureRadius: '150'
  });

  // New help point form state
  const [helpForm, setHelpForm] = useState({
    name: '',
    type: 'shelter',
    areaId: 'riverside-campus',
    address: '',
    contact: '',
    source: '',
    sourceUrl: '',
    operatingStatus: 'unconfirmed',
    capacityNote: '',
    lat: '45.5122',
    lng: '-122.6830'
  });

  const loadAdminData = async (statusFilter = reportFilter) => {
    try {
      const [repRes, alertRes, hpRes, logRes] = await Promise.all([
        api.adminGetReports(statusFilter),
        api.adminGetAlerts(),
        api.adminGetHelpPoints(),
        api.adminGetAuditLogs()
      ]);
      setReports(repRes.reports || []);
      setAlerts(alertRes.alerts || []);
      setHelpPoints(hpRes.helpPoints || []);
      setAuditLogs(logRes.auditLogs || []);
    } catch (err) {
      setActionError(err.message || 'Unable to load dashboard records.');
    }
  };

  useEffect(() => {
    api
      .adminMe()
      .then((res) => {
        setAdminUser(res.user);
        return loadAdminData('pending');
      })
      .catch(() => {
        navigate('/admin/login', { replace: true });
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    if (adminUser) {
      api
        .adminGetReports(reportFilter)
        .then((res) => setReports(res.reports || []))
        .catch(() => {});
    }
  }, [reportFilter, adminUser]);

  const handleLogout = async () => {
    await api.adminLogout();
    navigate('/admin/login', { replace: true });
  };

  const runModerationAction = async (reportId, nextStatus) => {
    setActionError('');
    setStatusFeedback('');
    try {
      await api.adminModerateReport(reportId, {
        status: nextStatus,
        moderatorNote: modNotes[reportId] || '',
        evidenceApproved: Boolean(approveImages[reportId])
      });
      setStatusFeedback(`Report updated to "${nextStatus}" and recorded in audit log.`);
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Failed to update report status.');
    }
  };

  const runDeleteReport = async (reportId) => {
    setActionError('');
    setStatusFeedback('');
    try {
      await api.adminDeleteReport(reportId, modNotes[reportId] || 'Removed by moderator');
      setStatusFeedback('Report permanently removed and logged.');
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Failed to delete report.');
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    setActionError('');
    setStatusFeedback('');

    const areaObj = areas.find((a) => a.id === alertForm.areaId);
    const issuedAt = new Date();
    const expiresAt = new Date(
      issuedAt.getTime() + Math.max(1, Number(alertForm.expiresInHours || 24)) * 60 * 60 * 1000
    );

    const payload = {
      title: alertForm.title,
      message: alertForm.message,
      severity: alertForm.severity,
      areaId: alertForm.areaId,
      area: areaObj?.name || 'Riverside District',
      sourceName: alertForm.sourceName,
      sourceUrl: alertForm.sourceUrl,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      isClosure: alertForm.isClosure,
      closureZone: alertForm.isClosure
        ? {
            kind: 'circle',
            center: {
              lat: Number(alertForm.closureLat),
              lng: Number(alertForm.closureLng)
            },
            radiusMeters: Number(alertForm.closureRadius)
          }
        : null
    };

    try {
      await api.adminCreateAlert(payload);
      setStatusFeedback('Official alert published and logged.');
      setAlertForm((prev) => ({ ...prev, title: '', message: '' }));
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Could not publish alert.');
    }
  };

  const handleExpireAlert = async (alertId) => {
    setActionError('');
    try {
      await api.adminUpdateAlert(alertId, { status: 'expired' });
      setStatusFeedback('Official alert marked expired and logged.');
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Failed to expire alert.');
    }
  };

  const handleCreateHelpPoint = async (e) => {
    e.preventDefault();
    setActionError('');
    setStatusFeedback('');
    try {
      await api.adminCreateHelpPoint({
        ...helpForm,
        lat: Number(helpForm.lat),
        lng: Number(helpForm.lng)
      });
      setStatusFeedback('Verified help point created and logged.');
      setHelpForm((prev) => ({ ...prev, name: '', address: '', contact: '', capacityNote: '' }));
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Could not create help point.');
    }
  };

  const handleUpdateHelpStatus = async (hpId, operatingStatus, capacityNote) => {
    setActionError('');
    try {
      await api.adminUpdateHelpPoint(hpId, { operatingStatus, capacityNote });
      setStatusFeedback('Help point status re-verified and logged.');
      await loadAdminData(reportFilter);
    } catch (err) {
      setActionError(err.message || 'Could not update help point.');
    }
  };

  if (authChecking) {
    return <div className="card">Verifying coordinator session...</div>;
  }

  return (
    <div className="stack-lg">
      {/* Header */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ShieldCheck size={24} aria-hidden="true" />
              Moderator &amp; Coordinator Dashboard
            </h1>
            <p className="page-subtitle">
              Signed in as <strong>{adminUser?.name}</strong> ({adminUser?.email}) • Role:{' '}
              {adminUser?.role}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            <LogOut size={15} aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </section>

      {/* Tabs */}
      <div className="filter-pills" role="tablist" aria-label="Dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reports'}
          className={`pill-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          <ClipboardCheck size={14} style={{ marginRight: '5px', verticalAlign: 'text-bottom' }} aria-hidden="true" />
          Moderation Queue ({reports.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'alerts'}
          className={`pill-btn ${activeTab === 'alerts' ? 'active' : ''}`}
          onClick={() => setActiveTab('alerts')}
        >
          <BellPlus size={14} style={{ marginRight: '5px', verticalAlign: 'text-bottom' }} aria-hidden="true" />
          Official Alerts ({alerts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'helpPoints'}
          className={`pill-btn ${activeTab === 'helpPoints' ? 'active' : ''}`}
          onClick={() => setActiveTab('helpPoints')}
        >
          <LifeBuoy size={14} style={{ marginRight: '5px', verticalAlign: 'text-bottom' }} aria-hidden="true" />
          Help Locations ({helpPoints.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          className={`pill-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          <History size={14} style={{ marginRight: '5px', verticalAlign: 'text-bottom' }} aria-hidden="true" />
          Audit Log ({auditLogs.length})
        </button>
      </div>

      {statusFeedback && <div className="notice-box success">{statusFeedback}</div>}
      {actionError && <div className="notice-box danger">{actionError}</div>}

      {/* Tab 1: Moderation Queue */}
      {activeTab === 'reports' && (
        <section className="card stack-md">
          <div className="card-header">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Community Hazard Moderation Queue</h2>
            <select
              aria-label="Filter queue by report status"
              className="form-control"
              style={{ width: 'auto', minWidth: '210px' }}
              value={reportFilter}
              onChange={(e) => setReportFilter(e.target.value)}
            >
              <option value="pending">Pending review</option>
              <option value="clarification_requested">Clarification requested</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
              <option value="outdated">Outdated</option>
              <option value="all">All statuses</option>
            </select>
          </div>

          {reports.length === 0 ? (
            <div className="notice-box">No reports found in this queue view.</div>
          ) : (
            <div className="stack-md">
              {reports.map((rep) => (
                <article key={rep.id} className="notice-box stack-sm" style={{ background: '#ffffff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <span className="mono" style={{ fontWeight: 800 }}>
                        {rep.reportCode}
                      </span>{' '}
                      • <strong>{formatCategory(rep.category)}</strong>
                    </div>
                    <ReportStatusBadge status={rep.status} />
                  </div>

                  <p style={{ margin: 0 }}>{rep.description}</p>

                  <div className="meta-row">
                    <span>
                      Location: {rep.approximateLocation?.areaLabel || rep.approximateLocation?.areaId}{' '}
                      ({rep.approximateLocation?.lat}, {rep.approximateLocation?.lng})
                    </span>
                    <span>Observed: {formatTimestamp(rep.observedAt)}</span>
                    <span>Submitted: {formatTimestamp(rep.createdAt)}</span>
                  </div>

                  {rep.evidenceUrl && (
                    <div className="stack-sm">
                      <ProtectedEvidencePreview evidenceUrl={rep.evidenceUrl} />
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.86rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={
                            approveImages[rep.id] !== undefined
                              ? approveImages[rep.id]
                              : Boolean(rep.evidenceApproved)
                          }
                          onChange={(e) =>
                            setApproveImages((prev) => ({ ...prev, [rep.id]: e.target.checked }))
                          }
                        />
                        Approve uploaded photo for public display (metadata stripped)
                      </label>
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor={`note-${rep.id}`} className="form-label">
                      Moderator review note (visible publicly on status tracking)
                    </label>
                    <input
                      id={`note-${rep.id}`}
                      type="text"
                      className="form-control"
                      value={
                        modNotes[rep.id] !== undefined ? modNotes[rep.id] : rep.moderatorNote || ''
                      }
                      onChange={(e) =>
                        setModNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder="Add verification source, detour advice, or reason for decision..."
                    />
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-teal"
                      onClick={() => runModerationAction(rep.id, 'verified')}
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => runModerationAction(rep.id, 'clarification_requested')}
                    >
                      Request Clarification
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => runModerationAction(rep.id, 'outdated')}
                    >
                      Mark Outdated
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Reject report ${rep.reportCode}?`,
                          message:
                            'Rejected reports are hidden from public hazard layers and logged in the audit trail.',
                          confirmLabel: 'Reject Report',
                          danger: true,
                          onConfirm: () => {
                            setConfirmState({ open: false });
                            runModerationAction(rep.id, 'rejected');
                          }
                        })
                      }
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Permanently remove ${rep.reportCode}?`,
                          message:
                            'This deletes the report and any uploaded photo file under content-removal policy.',
                          confirmLabel: 'Delete Permanently',
                          danger: true,
                          onConfirm: () => {
                            setConfirmState({ open: false });
                            runDeleteReport(rep.id);
                          }
                        })
                      }
                    >
                      Remove Content
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Official Alerts */}
      {activeTab === 'alerts' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form className="card stack-md" onSubmit={handleCreateAlert}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Publish Official Alert</h2>
            <div className="form-group">
              <label htmlFor="alert-title" className="form-label">
                Title
              </label>
              <input
                id="alert-title"
                className="form-control"
                value={alertForm.title}
                onChange={(e) => setAlertForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="alert-message" className="form-label">
                Message
              </label>
              <textarea
                id="alert-message"
                className="form-control"
                value={alertForm.message}
                onChange={(e) => setAlertForm((p) => ({ ...p, message: e.target.value }))}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="alert-severity" className="form-label">
                  Severity
                </label>
                <select
                  id="alert-severity"
                  className="form-control"
                  value={alertForm.severity}
                  onChange={(e) => setAlertForm((p) => ({ ...p, severity: e.target.value }))}
                >
                  <option value="advisory">Advisory</option>
                  <option value="watch">Watch</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="alert-area" className="form-label">
                  Pilot Area
                </label>
                <select
                  id="alert-area"
                  className="form-control"
                  value={alertForm.areaId}
                  onChange={(e) => setAlertForm((p) => ({ ...p, areaId: e.target.value }))}
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="alert-source" className="form-label">
                  Official Source Name
                </label>
                <input
                  id="alert-source"
                  className="form-control"
                  value={alertForm.sourceName}
                  onChange={(e) => setAlertForm((p) => ({ ...p, sourceName: e.target.value }))}
                  placeholder="e.g. Municipal Flood Desk"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="alert-expiry" className="form-label">
                  Valid for (hours)
                </label>
                <input
                  id="alert-expiry"
                  type="number"
                  min="1"
                  max="720"
                  className="form-control"
                  value={alertForm.expiresInHours}
                  onChange={(e) => setAlertForm((p) => ({ ...p, expiresInHours: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="alert-source-url" className="form-label">
                Source Reference URL (optional)
              </label>
              <input
                id="alert-source-url"
                type="url"
                className="form-control"
                value={alertForm.sourceUrl}
                onChange={(e) => setAlertForm((p) => ({ ...p, sourceUrl: e.target.value }))}
                placeholder="https://..."
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={alertForm.isClosure}
                onChange={(e) => setAlertForm((p) => ({ ...p, isClosure: e.target.checked }))}
              />
              Mark as Authoritative Closure Zone (suppresses intersecting route suggestions)
            </label>

            {alertForm.isClosure && (
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Center Lat</label>
                  <input
                    className="form-control"
                    value={alertForm.closureLat}
                    onChange={(e) => setAlertForm((p) => ({ ...p, closureLat: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Center Lng</label>
                  <input
                    className="form-control"
                    value={alertForm.closureLng}
                    onChange={(e) => setAlertForm((p) => ({ ...p, closureLng: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Radius (m)</label>
                  <input
                    className="form-control"
                    value={alertForm.closureRadius}
                    onChange={(e) => setAlertForm((p) => ({ ...p, closureRadius: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary">
              Publish Official Alert
            </button>
          </form>

          <section className="card stack-md">
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Published Alerts</h2>
            {alerts.map((a) => (
              <div key={a.id} className="notice-box stack-sm">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <SeverityBadge severity={a.severity} />
                    <span className={`badge badge-${a.status}`}>{a.status}</span>
                  </div>
                  {a.status === 'active' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: 'Expire active official alert?',
                          message: `"${a.title}" will be immediately marked expired and removed from active public listings.`,
                          confirmLabel: 'Expire Alert',
                          danger: true,
                          onConfirm: () => {
                            setConfirmState({ open: false });
                            handleExpireAlert(a.id);
                          }
                        })
                      }
                    >
                      Expire Now
                    </button>
                  )}
                </div>
                <strong>{a.title}</strong>
                <div className="meta-row">
                  <span>Source: {a.sourceName}</span>
                  <span>Expires: {formatTimestamp(a.expiresAt)}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Tab 3: Help Points */}
      {activeTab === 'helpPoints' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form className="card stack-md" onSubmit={handleCreateHelpPoint}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Add Verified Help Location</h2>
            <div className="form-group">
              <label className="form-label">Facility Name</label>
              <input
                className="form-control"
                value={helpForm.name}
                onChange={(e) => setHelpForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Type</label>
                <select
                  className="form-control"
                  value={helpForm.type}
                  onChange={(e) => setHelpForm((p) => ({ ...p, type: e.target.value }))}
                >
                  {HELP_TYPES.filter((t) => t.value !== 'all').map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Operating Status</label>
                <select
                  className="form-control"
                  value={helpForm.operatingStatus}
                  onChange={(e) => setHelpForm((p) => ({ ...p, operatingStatus: e.target.value }))}
                >
                  {Object.entries(OPERATING_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Address</label>
              <input
                className="form-control"
                value={helpForm.address}
                onChange={(e) => setHelpForm((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Contact</label>
                <input
                  className="form-control"
                  value={helpForm.contact}
                  onChange={(e) => setHelpForm((p) => ({ ...p, contact: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Trusted Source</label>
                <input
                  className="form-control"
                  value={helpForm.source}
                  onChange={(e) => setHelpForm((p) => ({ ...p, source: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Latitude</label>
                <input
                  className="form-control"
                  value={helpForm.lat}
                  onChange={(e) => setHelpForm((p) => ({ ...p, lat: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Longitude</label>
                <input
                  className="form-control"
                  value={helpForm.lng}
                  onChange={(e) => setHelpForm((p) => ({ ...p, lng: e.target.value }))}
                  required
                />
              </div>
            </div>

            {helpForm.operatingStatus === 'confirmed_open' && (
              <div className="form-group">
                <label className="form-label">Confirmed Capacity Note</label>
                <input
                  className="form-control"
                  value={helpForm.capacityNote}
                  onChange={(e) => setHelpForm((p) => ({ ...p, capacityNote: e.target.value }))}
                  placeholder="Only enter capacity confirmed by the trusted source"
                />
              </div>
            )}

            <button type="submit" className="btn btn-primary">
              Add Help Location
            </button>
          </form>

          <section className="card stack-md">
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Manage Existing Help Points</h2>
            {helpPoints.map((hp) => (
              <div key={hp.id} className="notice-box stack-sm">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <strong>
                    {hp.name} ({formatHelpType(hp.type)})
                  </strong>
                  <OperatingStatusBadge status={hp.operatingStatus} />
                </div>
                <div className="meta-row">
                  <span>Source: {hp.source}</span>
                  <span>Last verified: {formatTimestamp(hp.lastVerifiedAt)}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-teal"
                    onClick={() =>
                      handleUpdateHelpStatus(hp.id, 'confirmed_open', hp.capacityNote)
                    }
                  >
                    Confirm Open
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleUpdateHelpStatus(hp.id, 'limited', '')}
                  >
                    Mark Limited
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleUpdateHelpStatus(hp.id, 'unconfirmed', '')}
                  >
                    Mark Unconfirmed
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        title: `Mark ${hp.name} temporarily closed?`,
                        message: 'Users will immediately see this facility marked temporarily closed.',
                        confirmLabel: 'Mark Closed',
                        danger: true,
                        onConfirm: () => {
                          setConfirmState({ open: false });
                          handleUpdateHelpStatus(hp.id, 'closed', '');
                        }
                      })
                    }
                  >
                    Mark Closed
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Tab 4: Audit Log */}
      {activeTab === 'audit' && (
        <section className="card stack-md">
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Administrator Accountability Audit Log</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatTimestamp(log.timestamp)}</td>
                    <td>
                      {log.actorName}
                      {log.actorEmail ? <div className="form-hint">{log.actorEmail}</div> : null}
                    </td>
                    <td className="mono">{log.action}</td>
                    <td className="mono">
                      {log.targetType}:{log.targetId}
                    </td>
                    <td>{log.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />
    </div>
  );
}
