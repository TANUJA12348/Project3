const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function readStorage(key) {
  try {
    return typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.getItem === 'function'
      ? window.localStorage.getItem(key)
      : null;
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function removeStorage(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.removeItem === 'function') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage unavailability
  }
}

async function requestJson(path, options = {}) {
  const token = readStorage('saferoute_admin_token');
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getAreas: () => requestJson('/areas'),
  getHealth: () => requestJson('/health'),
  getAlerts: (areaId = 'all', includeExpired = false) =>
    requestJson(
      `/alerts?areaId=${encodeURIComponent(areaId)}&includeExpired=${includeExpired ? 'true' : 'false'}`
    ),
  getHelpPoints: (areaId = 'all', type = 'all') =>
    requestJson(`/help-points?areaId=${encodeURIComponent(areaId)}&type=${encodeURIComponent(type)}`),
  getPublicReports: (status = 'verified', areaId = 'all') =>
    requestJson(`/reports?status=${encodeURIComponent(status)}&areaId=${encodeURIComponent(areaId)}`),
  getReportStatus: (codeOrId) => requestJson(`/reports/${encodeURIComponent(codeOrId)}`),
  submitReport: (formData) =>
    requestJson('/reports', {
      method: 'POST',
      body: formData
    }),
  suggestRoute: (payload) =>
    requestJson('/routes/suggest', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  // Admin endpoints
  adminLogin: async (email, password) => {
    const data = await requestJson('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (data?.token) {
      writeStorage('saferoute_admin_token', data.token);
    }
    return data;
  },
  adminLogout: async () => {
    try {
      await requestJson('/admin/logout', { method: 'POST' });
    } finally {
      removeStorage('saferoute_admin_token');
    }
  },
  adminMe: () => requestJson('/admin/me'),
  adminGetReports: (status = 'all') =>
    requestJson(`/admin/reports?status=${encodeURIComponent(status)}`),
  adminModerateReport: (id, payload) =>
    requestJson(`/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  adminDeleteReport: (id, note) =>
    requestJson(`/admin/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ note })
    }),
  adminGetAlerts: () => requestJson('/admin/alerts'),
  adminCreateAlert: (payload) =>
    requestJson('/admin/alerts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  adminUpdateAlert: (id, payload) =>
    requestJson(`/admin/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  adminGetHelpPoints: () => requestJson('/admin/help-points'),
  adminCreateHelpPoint: (payload) =>
    requestJson('/admin/help-points', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  adminUpdateHelpPoint: (id, payload) =>
    requestJson(`/admin/help-points/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  adminGetAuditLogs: () => requestJson('/admin/audit-logs'),

  resolveEvidenceUrl: (evidenceUrl) => {
    if (!evidenceUrl) return null;
    if (evidenceUrl.startsWith('http://') || evidenceUrl.startsWith('https://')) {
      return evidenceUrl;
    }
    if (API_BASE.startsWith('http')) {
      const origin = API_BASE.replace(/\/api\/?$/, '');
      return `${origin}${evidenceUrl}`;
    }
    return evidenceUrl;
  }
};
