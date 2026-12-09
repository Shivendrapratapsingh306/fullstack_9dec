const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export const ASSET_BASE = API_BASE.replace(/\/api\/v1\/?$/, '');

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${ASSET_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

export class ApiError extends Error {
  constructor(code, message, status, details) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('teamup_access_token');
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body:
      options.body && !isFormData && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  if (res.status === 401 && !options._retried && localStorage.getItem('teamup_refresh_token')) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: localStorage.getItem('teamup_refresh_token') }),
    });
    if (refreshRes.ok) {
      const refreshJson = await refreshRes.json();
      if (refreshJson?.data?.accessToken) {
        localStorage.setItem('teamup_access_token', refreshJson.data.accessToken);
        localStorage.setItem('teamup_refresh_token', refreshJson.data.refreshToken);
        return apiRequest(path, { ...options, _retried: true });
      }
    } else {
      localStorage.removeItem('teamup_access_token');
      localStorage.removeItem('teamup_refresh_token');
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new ApiError('CSV_ERROR', 'Failed to export CSV', res.status);
    return res.text();
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const err = json?.error || {};
    throw new ApiError(
      err.code || 'REQUEST_FAILED',
      err.message || `Request failed (${res.status})`,
      res.status,
      err.details
    );
  }
  return json.data;
}

export const ROLES = [
  'FRONTEND',
  'BACKEND',
  'FULLSTACK',
  'ML',
  'DESIGN',
  'MOBILE',
  'DEVOPS',
  'PITCH/PM',
];

export const AVAILABILITY_OPTIONS = [
  { id: 'WEEKDAY_DAY', label: 'Weekday Days', short: 'Wkday Day' },
  { id: 'WEEKDAY_EVE', label: 'Weekday Evenings', short: 'Wkday Eve' },
  { id: 'WEEKEND_DAY', label: 'Weekend Days', short: 'Wknd Day' },
  { id: 'WEEKEND_EVE', label: 'Weekend Evenings', short: 'Wknd Eve' },
];

export const INTEREST_OPTIONS = [
  'AI',
  'EdTech',
  'HealthTech',
  'FinTech',
  'Web3',
  'DevTools',
  'Climate',
  'Robotics',
  'Gaming',
  'Cybersecurity',
  'Social Impact',
  'SaaS',
];
