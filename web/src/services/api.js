const DEFAULT_API_BASE = import.meta.env.PROD
  ? 'https://polydrug-ai-backend.onrender.com'
  : 'http://127.0.0.1:5000';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `API request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export const apiClient = {
  baseUrl: API_BASE,
  getHealth: () => request('/api/health'),
  getModels: () => request('/api/models'),
  getReferenceDatasets: () => request('/api/reference/datasets'),
  getReferenceFormulation: (id) => request(`/api/reference/formulations/${id}`),
  predict: (payload) =>
    request('/api/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  compare: (payload) =>
    request('/api/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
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
      xhr.timeout = 30000;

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
};
