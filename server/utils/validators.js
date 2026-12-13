export const ALLOWED_CATEGORIES = [
  'blocked_road',
  'flooding',
  'fire_smoke',
  'damaged_infrastructure',
  'other'
];

export const ALLOWED_SEVERITIES = ['advisory', 'watch', 'warning', 'critical'];

export const ALLOWED_REPORT_STATUSES = [
  'pending',
  'clarification_requested',
  'verified',
  'rejected',
  'outdated'
];

export const ALLOWED_HELP_TYPES = ['shelter', 'help_desk', 'medical', 'assistance_point'];

export const ALLOWED_OPERATING_STATUSES = [
  'confirmed_open',
  'limited',
  'unconfirmed',
  'closed'
];

export function isValidHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function isValidObjectIdString(id) {
  return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
}
