const DEFAULT_API_BASE = import.meta.env.PROD
  ? 'https://polydrug-ai-backend.onrender.com'
  : 'http://127.0.0.1:5000';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, '');
const GUEST_TOKEN_KEY = 'pd-guest-token';

export function getStoredGuestToken() {
  try {
    return sessionStorage.getItem(GUEST_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredGuestToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(GUEST_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(GUEST_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function buildAuthHeaders(idToken, guestToken) {
  const headers = {};
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  } else {
    const gt = guestToken || getStoredGuestToken();
    if (gt) {
      headers['X-Guest-Token'] = gt;
    }
  }
  return headers;
}

function assertJsonSerializable(value, path = 'payload', seen = new WeakSet()) {
  if (value === null) return;
  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return;
  if (kind === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid numeric value at '${path}': NaN and Infinity are not valid JSON numbers.`);
    }
    return;
  }
  if (kind === 'undefined') {
    throw new Error(`Missing required value at '${path}' (undefined cannot be serialized).`);
  }
  if (kind === 'function' || kind === 'symbol' || kind === 'bigint') {
    throw new Error(`Unsupported value type '${kind}' at '${path}' in JSON payload.`);
  }
  if (kind === 'object') {
    if (seen.has(value)) {
      throw new Error(`Circular reference detected at '${path}'.`);
    }
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((item, index) => assertJsonSerializable(item, `${path}[${index}]`, seen));
    } else {
      for (const [k, v] of Object.entries(value)) {
        if (v !== undefined) {
          assertJsonSerializable(v, `${path}.${k}`, seen);
        }
      }
    }
    seen.delete(value);
  }
}

export function serializeJsonPayload(payload) {
  assertJsonSerializable(payload, 'payload');
  return JSON.stringify(payload);
}

async function request(path, options = {}) {
  const { headers: optionHeaders = {}, ...restOptions } = options;
  const isFormData = typeof FormData !== 'undefined' && restOptions.body instanceof FormData;
  const mergedHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...optionHeaders,
  };
  const res = await fetch(`${API_BASE}${path}`, {
    ...restOptions,
    headers: mergedHeaders,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `API request failed (${res.status})`);
    err.status = res.status;
    err.code = data.error;
    err.payload = data;
    throw err;
  }
  if (data?.guest_token) {
    setStoredGuestToken(data.guest_token);
  }
  if (data?.access?.guest_token) {
    setStoredGuestToken(data.access.guest_token);
  }
  return data;
}

export const apiClient = {
  baseUrl: API_BASE,
  getHealth: () => request('/api/health'),
  getModels: () => request('/api/models'),
  getReferenceDatasets: () => request('/api/reference/datasets'),
  getReferenceFormulation: (id) => request(`/api/reference/formulations/${id}`),

  getAccessQuota: ({ idToken = null, guestToken = null } = {}) =>
    request('/api/access/quota', {
      headers: buildAuthHeaders(idToken, guestToken),
    }),

  predict: (payload, { idToken = null, guestToken = null } = {}) =>
    request('/api/predict', {
      method: 'POST',
      headers: buildAuthHeaders(idToken, guestToken),
      body: serializeJsonPayload(payload),
    }),

  compare: (payload, { idToken = null, guestToken = null } = {}) =>
    request('/api/compare', {
      method: 'POST',
      headers: buildAuthHeaders(idToken, guestToken),
      body: serializeJsonPayload(payload),
    }),

  // Protected Supabase Storage report endpoints (verified via Firebase ID token)
  getReportsStorageStatus: (idToken) =>
    request('/api/reports/storage-status', {
      headers: { Authorization: `Bearer ${idToken}` },
    }),

  listReports: (idToken) =>
    request('/api/reports', {
      headers: { Authorization: `Bearer ${idToken}` },
    }),

  uploadReport: ({ idToken, fileBlob, fileName, reportId, predictionId, onProgress }) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/reports/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };

      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {
          data = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          const err = new Error(data.message || `Upload failed (${xhr.status})`);
          err.status = xhr.status;
          reject(err);
        }
      };

      xhr.onerror = () => reject(new Error('Network error while uploading report to Flask API.'));
      xhr.ontimeout = () => reject(new Error('Upload timed out while contacting Flask API.'));
      xhr.timeout = 45000;

      const formData = new FormData();
      formData.append('file', new File([fileBlob], fileName, { type: 'application/pdf' }));
      if (reportId) formData.append('reportId', reportId);
      if (predictionId) formData.append('predictionId', predictionId);
      xhr.send(formData);
    }),

  downloadReport: async ({ idToken, reportId, fileName }) => {
    const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(reportId)}/download`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || `${reportId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  deleteReport: (idToken, reportId) =>
    request(`/api/reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    }),

  getAdminStatus: (idToken) =>
    request('/api/admin/status', {
      headers: { Authorization: `Bearer ${idToken}` },
    }),
};
