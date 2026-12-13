import { OPERATING_STATUS_LABELS, REPORT_STATUS_LABELS } from '../constants/demoFallback.js';

export function SeverityBadge({ severity }) {
  const labels = {
    critical: 'Critical Alert',
    warning: 'Warning',
    watch: 'Watch',
    advisory: 'Advisory'
  };
  return <span className={`badge badge-${severity || 'advisory'}`}>{labels[severity] || severity}</span>;
}

export function ReportStatusBadge({ status }) {
  return (
    <span className={`badge badge-${status || 'pending'}`}>
      {REPORT_STATUS_LABELS[status] || status}
    </span>
  );
}

export function OperatingStatusBadge({ status }) {
  return (
    <span className={`badge badge-${status || 'unconfirmed'}`}>
      {OPERATING_STATUS_LABELS[status] || status}
    </span>
  );
}
