export const EMERGENCY_DISCLAIMER =
  'SafeRoute provides informational support only. It does not guarantee route safety and is not a substitute for official emergency alerts, evacuation orders or emergency services. Follow instructions from local authorities.';

export const DEMO_DATA_BANNER =
  'Demo / Sample Pilot Data — Not for real emergency use. All sample alerts, contacts, and facilities are for project demonstration only.';

export const HAZARD_CATEGORIES = [
  { value: 'blocked_road', label: 'Blocked road' },
  { value: 'flooding', label: 'Flooding' },
  { value: 'fire_smoke', label: 'Fire / smoke' },
  { value: 'damaged_infrastructure', label: 'Damaged infrastructure' },
  { value: 'other', label: 'Other local hazard' }
];

export const HELP_TYPES = [
  { value: 'all', label: 'All help points' },
  { value: 'shelter', label: 'Shelters' },
  { value: 'help_desk', label: 'Help desks' },
  { value: 'medical', label: 'Medical facilities' },
  { value: 'assistance_point', label: 'Public assistance points' }
];

export const OPERATING_STATUS_LABELS = {
  confirmed_open: 'Confirmed open',
  limited: 'Limited services (confirm locally)',
  unconfirmed: 'Status unconfirmed — verify with source',
  closed: 'Temporarily closed'
};

export const REPORT_STATUS_LABELS = {
  pending: 'Pending review (Unverified)',
  clarification_requested: 'Clarification requested',
  verified: 'Verified by moderator',
  rejected: 'Rejected / unconfirmed',
  outdated: 'Marked outdated'
};

export const FALLBACK_AREAS = [
  {
    id: 'all',
    name: 'All Pilot Zones — Riverside District',
    shortDescription: 'Overview of the entire Riverside Campus & Floodplain demonstration corridor.',
    center: { lat: 45.5122, lng: -122.6785 },
    zoom: 14,
    landmarks: [],
    demoContacts: [
      {
        label: 'District Pilot Coordination Desk (Sample)',
        contact: 'Demo Line +1-555-0140 (Simulated — Not Monitored)',
        note: 'Verify and dial your local statutory emergency service number in a real incident.'
      }
    ]
  }
];

export function formatCategory(value) {
  return HAZARD_CATEGORIES.find((c) => c.value === value)?.label || value;
}

export function formatHelpType(value) {
  return HELP_TYPES.find((t) => t.value === value)?.label || value;
}

export function formatTimestamp(isoString) {
  if (!isoString) return 'Not available';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}
