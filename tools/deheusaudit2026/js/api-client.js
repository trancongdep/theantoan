/**
 * api-client.js — Giao tiếp với Google Apps Script Web App không lỗi CORS.
 * Dùng POST với Content-Type: text/plain;charset=utf-8 để trình duyệt không gửi preflight OPTIONS.
 */
window.ApiClient = (function () {
  function baseUrl() {
    return (window.APP_CONFIG && window.APP_CONFIG.GAS_WEBAPP_URL) || '';
  }

  function isConfigured() {
    const u = baseUrl();
    return !!(u && !u.includes('REPLACE_WITH'));
  }

  async function get(params) {
    if (!isConfigured()) {
      throw new Error('Chưa cấu hình GAS_WEBAPP_URL trong js/config.js');
    }
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${baseUrl()}?${qs}`, { method: 'GET', redirect: 'follow' });
    return res.json();
  }

  async function post(payload) {
    if (!isConfigured()) {
      throw new Error('Chưa cấu hình GAS_WEBAPP_URL trong js/config.js');
    }
    const res = await fetch(baseUrl(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return res.json();
  }

  return {
    isConfigured,
    listRecords: (coSo = '') => get({ action: 'listRecords', coSo }),
    getImage: (fileId) => get({ action: 'getImage', fileId }),
    getImageBase64: (fileId) => get({ action: 'getImage', fileId }),
    syncDrive: (userEmail, options = {}) => post({ action: 'syncDrive', userEmail, options }),
    updateRecord: (userEmail, record) => post({ action: 'updateRecord', userEmail, record }),
    exportDocxDrive: (userEmail, options = {}) => post({ action: 'exportDocxDrive', userEmail, options })
  };
})();
