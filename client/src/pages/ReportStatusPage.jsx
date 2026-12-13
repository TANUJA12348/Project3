import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileSearch } from 'lucide-react';
import { api, readStorage } from '../services/api.js';
import { ReportStatusBadge } from '../components/StatusBadge.jsx';
import { formatCategory, formatTimestamp } from '../constants/demoFallback.js';

export function ReportStatusPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('id') || 'SR-100101';

  const [lookupId, setLookupId] = useState(initialQuery);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verifiedReports, setVerifiedReports] = useState([]);
  const [recentCodes, setRecentCodes] = useState([]);

  const fetchStatus = async (code) => {
    const trimmed = String(code || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getReportStatus(trimmed);
      setReport(res.report);
    } catch (err) {
      setReport(null);
      setError(err.message || 'No matching report found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const saved = JSON.parse(readStorage('saferoute_recent_reports') || '[]');
    setRecentCodes(saved);

    api
      .getPublicReports('verified', 'all')
      .then((res) => setVerifiedReports(res?.reports || []))
      .catch(() => {});

    if (initialQuery) {
      fetchStatus(initialQuery);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = lookupId.trim();
    if (!trimmed) return;
    setSearchParams({ id: trimmed });
    fetchStatus(trimmed);
  };

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSearch size={24} aria-hidden="true" />
            Check Hazard Report Status
          </h1>
          <p className="page-subtitle">
            Enter a Report ID to view moderation status, review timestamp, and moderator notes.
            Reporter identity is never collected or exposed.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          <label htmlFor="report-lookup-id" className="sr-only">
            Report ID
          </label>
          <input
            id="report-lookup-id"
            type="text"
            className="form-control"
            style={{ maxWidth: '300px' }}
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="e.g. SR-100101"
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <span className="form-hint">Quick sample IDs:</span>
          {['SR-100101', 'SR-100102', 'SR-100103'].map((sampleCode) => (
            <button
              key={sampleCode}
              type="button"
              className="btn btn-sm btn-secondary mono"
              onClick={() => {
                setLookupId(sampleCode);
                setSearchParams({ id: sampleCode });
                fetchStatus(sampleCode);
              }}
            >
              {sampleCode}
            </button>
          ))}
          {recentCodes.map((item) => (
            <button
              key={item.reportCode}
              type="button"
              className="btn btn-sm btn-secondary mono"
              onClick={() => {
                setLookupId(item.reportCode);
                setSearchParams({ id: item.reportCode });
                fetchStatus(item.reportCode);
              }}
            >
              {item.reportCode} (yours)
            </button>
          ))}
        </div>

        {error && <div className="notice-box danger">{error}</div>}

        {report && (
          <article className="card stack-sm" style={{ background: 'var(--bg-muted)' }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <span className="mono" style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  {report.reportCode}
                </span>{' '}
                — <strong>{formatCategory(report.category)}</strong>
              </div>
              <ReportStatusBadge status={report.status} />
            </div>

            <p style={{ margin: 0 }}>{report.description}</p>

            {report.moderatorNote ? (
              <div className="notice-box" style={{ background: '#ffffff' }}>
                <strong>Moderator review note:</strong> {report.moderatorNote}
              </div>
            ) : (
              <div className="form-hint">
                No moderator review note yet. Pending reports are treated as unverified until
                reviewed.
              </div>
            )}

            {report.evidenceUrl && (
              <img
                src={api.resolveEvidenceUrl(report.evidenceUrl)}
                alt="Approved hazard report photo"
                style={{ maxWidth: '340px', borderRadius: '8px' }}
              />
            )}

            <div className="meta-row">
              <span>
                <strong>Approximate area:</strong>{' '}
                {report.approximateLocation?.areaLabel || report.approximateLocation?.areaId} (
                {report.approximateLocation?.lat}, {report.approximateLocation?.lng})
              </span>
              <span>
                <strong>Submitted:</strong> {formatTimestamp(report.createdAt)}
              </span>
              <span>
                <strong>Reviewed:</strong>{' '}
                {report.reviewedAt ? formatTimestamp(report.reviewedAt) : 'Awaiting review'}
              </span>
            </div>
          </article>
        )}
      </section>

      <section className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
          Recently Verified Public Hazard Updates ({verifiedReports.length})
        </h2>
        {verifiedReports.length === 0 ? (
          <p className="form-hint">No verified community hazard reports currently listed.</p>
        ) : (
          <div className="grid-2">
            {verifiedReports.map((rep) => (
              <article key={rep.id} className="notice-box stack-sm">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>
                    {formatCategory(rep.category)} • <span className="mono">{rep.reportCode}</span>
                  </strong>
                  <ReportStatusBadge status={rep.status} />
                </div>
                <div>{rep.description}</div>
                {rep.moderatorNote && (
                  <div className="form-hint">
                    <strong>Moderator note:</strong> {rep.moderatorNote}
                  </div>
                )}
                <div className="meta-row">
                  <span>{rep.approximateLocation?.areaLabel}</span>
                  <span>Reviewed: {formatTimestamp(rep.reviewedAt)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
