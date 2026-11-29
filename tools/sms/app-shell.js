// Shared App Shell for Đội QLLĐ 2 Portal (EVNHCMC App Công Trường Visual Sync)
// Unified EVNHCMC Header + Logo, 9-page Nav Menu, Single Connection Status Pill
// ("Kết nối: Bình thường / Mất kết nối"), Mandatory LĐ2 Gmail Auth + Avatar Badge,
// Lightbox, Toast, Image Compression & GPS helpers.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getDatabase, ref, onValue } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import { DEFAULT_LD2_ROSTER, findEmployeeByEmail, formatEmployeeLabel } from './ld2-auth.js';

export const APP_CONFIG = {
  GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbzJOxOdtgn9ETeaxSgw0eupYvyey8On0ICPI_adn4hqj7749dTWYZgr5V2tfZaN0a_D1w/exec',
  API_SECRET_TOKEN: 'TNHT_2026_EVN_SECURE_KEY',
  SHEET_URL: 'https://docs.google.com/spreadsheets/d/1NGwvZzxBq_nM5z5WS7BlPkE62zbkV92M5LWd3vZ_taM/edit',
  DRIVE_URL: 'https://drive.google.com/drive/folders/1eX7JGORmY27JZF4sh2cF29yEYCQCALWP',
  APPCT_URL: 'https://appct.evnhcmc.vn/work-plan',
  FB_QUICK_PATH: 'field_intake/records',
  FB_KTDK_PATH: 'field_intake/meta/ktdk_reports',
  FB_SETTINGS_PATH: 'field_intake/meta/app_settings',
  FB_TASKS_PATH: 'field_intake/meta/appct_tasks',
  MAX_IMAGES: 10,
  MAX_IMG_DIM: 1600,
  JPEG_QUALITY: 0.82
};

const firebaseConfig = {
  apiKey: "AIzaSyAT0HsIPakq4kQ5metSQuNIO_opQoA2UTY",
  authDomain: "ldct-opms-v1.firebaseapp.com",
  databaseURL: "https://ldct-opms-v1-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ldct-opms-v1",
  storageBucket: "ldct-opms-v1.firebasestorage.app",
  messagingSenderId: "1050649873198",
  appId: "1:1050649873198:web:24d1e2c56ad7e3e7bfc8bf",
  measurementId: "G-G3C7S70E05"
};

export const fbApp = initializeApp(firebaseConfig);
export const db = getDatabase(fbApp);
export const auth = getAuth(fbApp);
const googleProvider = new GoogleAuthProvider();

const NAV_ITEMS = [
  { key: 'cong_viec', href: 'cong-viec.html', label: '📅 Công việc PCT/LCT' },
  { key: 'ktdk',      href: 'index.html',     label: '📋 KTĐK Ngày' },
  { key: 'ktd_dem',   href: 'kt-dem.html',    label: '🌙 KT Đêm' },
  { key: 'nhiet_do',  href: 'nhiet-do.html',  label: '🌡️ Nhiệt Độ' },
  { key: 'pha_dat',   href: 'pha-dat.html',   label: '📏 Pha – Đất' },
  { key: 'dien_tro',  href: 'dien-tro.html',  label: '⚡ Điện Trở' },
  { key: 'quick',     href: 'ghi-nhan.html',  label: '📝 Ghi nhận nhanh' },
  { key: 'admin',     href: 'admin.html',     label: '⚙️ Quản trị' },
  { key: 'hdsd',      href: 'hdsd.html',      label: '📘 HDSD' }
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function formatIsoToVn(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function isAdminProfile(profile) {
  if (!profile) return false;
  return profile.role === 'LANH_DAO' || profile.role === 'TO_TRUONG' || profile.email === 'deptc.gvatvsld@gmail.com';
}

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'LĐ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function initAppShell(activePageKey, onAuthUpdated = null) {
  const headerHtml = `
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="index.html">
          <img class="brand-logo" src="evnhcmc-logo.png" alt="EVNHCMC" />
          <span class="brand-divider"></span>
          <div>
            <div class="brand-title">ĐỘI QLLĐ 2 — GIÁM SÁT HIỆN TRƯỜNG</div>
            <div class="brand-sub">Công ty Lưới điện Cao thế TP.HCM</div>
          </div>
        </a>
        <div class="status-group">
          <span class="pill conn-warn" id="connStatusPill">
            <span class="dot warn" id="connDot"></span>
            <span id="connStatusText">Kết nối: Đang kiểm tra...</span>
          </span>
          <span id="authProfilePill" class="auth-user-pill hidden"></span>
          <button class="pill pill-login" id="authBtn" type="button">🔐 Đăng nhập Gmail LĐ2</button>
        </div>
      </div>
    </header>

    <nav class="mode-bar">
      <div class="mode-bar-inner">
        <div class="mode-tabs">
          ${NAV_ITEMS.map((item) => `
            <a class="mode-tab ${item.key === activePageKey ? 'active' : ''}" href="${item.href}">${item.label}</a>
          `).join('')}
        </div>
      </div>
    </nav>

    <div class="auth-banner-wrap">
      <div id="authGateBanner" class="auth-banner guest">
        <span id="authBannerText">🔒 <b>Chế độ chỉ xem:</b> Nhân viên muốn lập phiếu, cập nhật thông tin hoặc phê duyệt bắt buộc đăng nhập bằng Gmail đã đăng ký trong danh sách <b>Đội QLLĐ 2</b>.</span>
        <button type="button" class="btn btn-primary btn-sm" id="authBannerBtn">🔐 Đăng nhập Gmail Đội QLLĐ 2</button>
      </div>
    </div>
  `;

  const overlaysHtml = `
    <div class="lightbox" id="lightbox">
      <img id="lightboxImg" src="" alt="Preview" />
      <div class="lightbox-bar">
        <span id="lightboxCaption"></span>
        <a id="lightboxDriveLink" class="btn btn-primary btn-sm" href="#" target="_blank" rel="noopener">Mở ảnh gốc ↗</a>
        <button type="button" class="btn btn-outline btn-sm" id="lightboxClose">✕ Đóng</button>
      </div>
    </div>

    <div class="auth-modal-bg" id="authGateModal">
      <div class="auth-modal-card">
        <img src="evnhcmc-logo.png" alt="EVNHCMC" style="height:34px;margin-bottom:10px;" />
        <h3 style="font-size:17px;font-weight:700;color:var(--navy);margin-bottom:8px;">Yêu cầu đăng nhập Gmail Đội QLLĐ 2</h3>
        <p id="authModalMsg" style="font-size:13px;color:var(--text-muted);margin-bottom:18px;">
          Để cập nhật hoặc phê duyệt thông tin, nhân viên bắt buộc đăng nhập bằng tài khoản Gmail đã đăng ký trong danh sách <b>Đội QLLĐ 2</b>.
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="authModalLoginBtn">🔐 Đăng nhập bằng Google</button>
          <button type="button" class="btn btn-outline" id="authModalCloseBtn">Đóng (Chỉ xem)</button>
        </div>
      </div>
    </div>

    <div class="toast-wrap" id="toastWrap"></div>
  `;

  document.body.insertAdjacentHTML('afterbegin', headerHtml);
  document.body.insertAdjacentHTML('beforeend', overlaysHtml);

  const toastWrap = document.getElementById('toastWrap');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxDriveLink = document.getElementById('lightboxDriveLink');

  function showToast(html, type = 'info', duration = 4500) {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.title = 'Nhấn để đóng';
    t.innerHTML = html;
    t.addEventListener('click', (e) => { if (e.target.tagName !== 'A') t.remove(); });
    toastWrap.appendChild(t);
    setTimeout(() => {
      if (!t.isConnected) return;
      t.style.opacity = '0';
      t.style.transition = 'opacity 0.25s';
      setTimeout(() => t.remove(), 260);
    }, duration);
  }

  function openLightbox(previewUrl, driveUrl, caption) {
    lightboxImg.src = previewUrl;
    lightboxDriveLink.href = driveUrl;
    lightboxCaption.textContent = caption;
    lightbox.classList.add('open');
  }
  document.getElementById('lightboxClose').addEventListener('click', () => lightbox.classList.remove('open'));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });

  // Unified Connection Indicator: ONLY "Kết nối: Bình thường" / "Kết nối: Mất kết nối"
  let fbOk = null;
  let gasOk = null;
  function updateUnifiedConnection() {
    const pill = document.getElementById('connStatusPill');
    const dot = document.getElementById('connDot');
    const txt = document.getElementById('connStatusText');
    if (fbOk === true && gasOk !== false) {
      pill.className = 'pill conn-ok';
      dot.className = 'dot ok';
      txt.textContent = 'Kết nối: Bình thường';
    } else if (fbOk === false || gasOk === false) {
      pill.className = 'pill conn-err';
      dot.className = 'dot err';
      txt.textContent = 'Kết nối: Mất kết nối';
    } else {
      pill.className = 'pill conn-warn';
      dot.className = 'dot warn';
      txt.textContent = 'Kết nối: Đang kiểm tra...';
    }
  }

  let fbSeenConnected = false;
  onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) {
      fbSeenConnected = true;
      fbOk = true;
    } else if (fbSeenConnected) {
      fbOk = false;
    }
    updateUnifiedConnection();
  });

  fetch(`${APP_CONFIG.GAS_WEBAPP_URL}?action=ping`)
    .then((r) => r.json())
    .then((d) => { gasOk = !!(d && d.ok); updateUnifiedConnection(); })
    .catch(() => { gasOk = false; updateUnifiedConnection(); });

  window.addEventListener('offline', () => { fbOk = false; updateUnifiedConnection(); });
  window.addEventListener('online', () => { fbOk = true; updateUnifiedConnection(); });

  // Mandatory LĐ2 Gmail Auth & Live Roster
  let currentUser = null;
  let ld2Roster = [...DEFAULT_LD2_ROSTER];
  let authorizedProfile = null;

  const authBtn = document.getElementById('authBtn');
  const authGateModal = document.getElementById('authGateModal');
  const authModalMsg = document.getElementById('authModalMsg');
  document.getElementById('authModalCloseBtn').addEventListener('click', () => authGateModal.classList.remove('open'));
  authGateModal.addEventListener('click', (e) => { if (e.target === authGateModal) authGateModal.classList.remove('open'); });

  async function triggerGoogleLogin() {
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, googleProvider);
      authGateModal.classList.remove('open');
    } catch (err) {
      showToast(`Lỗi đăng nhập Google: ${escapeHtml(err.message)}`, 'error');
    }
  }
  document.getElementById('authModalLoginBtn').addEventListener('click', triggerGoogleLogin);
  document.getElementById('authBannerBtn').addEventListener('click', () => {
    if (!currentUser || !authorizedProfile) triggerGoogleLogin();
    else signOut(auth).then(() => showToast('Đã đăng xuất tài khoản.', 'info'));
  });
  authBtn.addEventListener('click', () => {
    if (currentUser && authorizedProfile) signOut(auth).then(() => showToast('Đã đăng xuất tài khoản.', 'info'));
    else triggerGoogleLogin();
  });

  function refreshAuthUI() {
    const pill = document.getElementById('authProfilePill');
    const banner = document.getElementById('authGateBanner');
    const bText = document.getElementById('authBannerText');
    const bBtn = document.getElementById('authBannerBtn');

    if (!currentUser) {
      authorizedProfile = null;
      pill.classList.add('hidden');
      authBtn.className = 'pill pill-login';
      authBtn.textContent = '🔐 Đăng nhập Gmail LĐ2';
      banner.className = 'auth-banner guest';
      bText.innerHTML = `🔒 <b>Chế độ chỉ xem:</b> Nhân viên muốn lập phiếu, cập nhật thông tin hoặc phê duyệt bắt buộc đăng nhập bằng Gmail đã đăng ký trong danh sách <b>Đội QLLĐ 2</b>.`;
      bBtn.textContent = '🔐 Đăng nhập Gmail Đội QLLĐ 2';
      bBtn.className = 'btn btn-primary btn-sm';
    } else {
      authorizedProfile = findEmployeeByEmail(ld2Roster, currentUser.email);
      if (authorizedProfile) {
        pill.className = 'auth-user-pill';
        pill.innerHTML = `<span class="avatar-badge">${escapeHtml(getInitials(authorizedProfile.name))}</span><span>${escapeHtml(authorizedProfile.name)} • ${escapeHtml(authorizedProfile.chucVu)} (${escapeHtml(authorizedProfile.nhom)})</span>`;
        authBtn.className = 'pill';
        authBtn.textContent = 'Đăng xuất';
        banner.className = 'auth-banner ok';
        bText.innerHTML = `✅ <b>${escapeHtml(authorizedProfile.name)}</b> (MSNV: ${escapeHtml(authorizedProfile.msnv)}) — <b>${escapeHtml(authorizedProfile.chucVu)}</b> • <b>${escapeHtml(authorizedProfile.nhom)}</b> <span style="opacity:0.78;">(${escapeHtml(currentUser.email)})</span>`;
        bBtn.textContent = 'Đăng xuất';
        bBtn.className = 'btn btn-outline btn-sm';
      } else {
        pill.className = 'auth-user-pill denied';
        pill.innerHTML = `<span class="avatar-badge">!</span><span>${escapeHtml(currentUser.email)} (Chưa đăng ký)</span>`;
        authBtn.className = 'pill pill-login';
        authBtn.textContent = '🔄 Đổi Gmail';
        banner.className = 'auth-banner denied';
        bText.innerHTML = `⛔ <b>Tài khoản chưa được cấp quyền:</b> Email <b>${escapeHtml(currentUser.email)}</b> chưa có trong danh sách Gmail đăng ký của <b>Đội QLLĐ 2</b>. Bạn chỉ có quyền xem.`;
        bBtn.textContent = '🔄 Chọn Gmail khác';
        bBtn.className = 'btn btn-primary btn-sm';
      }
    }
    if (typeof onAuthUpdated === 'function') {
      onAuthUpdated({ user: currentUser, profile: authorizedProfile });
    }
  }

  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    refreshAuthUI();
    if (user && authorizedProfile) {
      showToast(`Xin chào <b>${escapeHtml(formatEmployeeLabel(authorizedProfile))}</b>!`, 'success', 3200);
    } else if (user && !authorizedProfile) {
      showToast(`⛔ Email ${escapeHtml(user.email)} chưa có trong danh sách Đội QLLĐ 2!`, 'error', 6000);
    }
  });

  fetch(`${APP_CONFIG.GAS_WEBAPP_URL}?action=roster`)
    .then((r) => r.json())
    .then((d) => {
      if (d && d.ok && Array.isArray(d.roster) && d.roster.length > 0) {
        ld2Roster = d.roster;
        refreshAuthUI();
      }
    })
    .catch(() => {});

  function requireAuthorizedUser(actionLabel = 'cập nhật dữ liệu') {
    if (!currentUser) {
      authModalMsg.innerHTML = `Bạn cần đăng nhập bằng <b>Gmail đã đăng ký trong danh sách Đội QLLĐ 2</b> để thực hiện: <b>${escapeHtml(actionLabel)}</b>.`;
      authGateModal.classList.add('open');
      showToast(`🔒 Bắt buộc đăng nhập Gmail Đội QLLĐ 2 để ${escapeHtml(actionLabel)}!`, 'error');
      return null;
    }
    if (!authorizedProfile) {
      authModalMsg.innerHTML = `Gmail <b>${escapeHtml(currentUser.email)}</b> chưa có trong danh sách đăng ký của <b>Đội QLLĐ 2</b>. Vui lòng chọn đúng tài khoản Gmail đã đăng ký!`;
      authGateModal.classList.add('open');
      showToast(`⛔ Tài khoản ${escapeHtml(currentUser.email)} không có quyền cập nhật!`, 'error', 6000);
      return null;
    }
    return authorizedProfile;
  }

  async function compressImageFile(file, opts = {}) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = dataUrl;
    });
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    const maxDim = APP_CONFIG.MAX_IMG_DIM;
    if (w > maxDim || h > maxDim) {
      if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
      else { w = Math.round((w * maxDim) / h); h = maxDim; }
    }
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    if (opts.watermark) {
      const nowText = new Date().toLocaleString('vi-VN');
      const line1 = `⏱ ${nowText}` + (opts.gps ? `  |  GPS: ${opts.gps}` : '');
      const line2 = opts.label ? `📍 ${opts.label}` : 'Đội QLLĐ 2';
      const barH = Math.max(46, Math.round(h * 0.085));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(0, h - barH, w, barH);
      const fontSize = Math.max(13, Math.round(barH * 0.29));
      ctx.font = `600 ${fontSize}px sans-serif`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(line1, 14, h - barH + fontSize + 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(line2, 14, h - 10);
    }

    const outDataUrl = canvas.toDataURL('image/jpeg', APP_CONFIG.JPEG_QUALITY);
    return {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name || 'photo.jpg',
      mimeType: 'image/jpeg',
      base64: outDataUrl,
      sizeKB: Math.round((outDataUrl.length * 3) / 4 / 1024)
    };
  }

  function getCurrentGps() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('Trình duyệt không hỗ trợ GPS'));
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`),
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 12000 }
      );
    });
  }

  return {
    db,
    auth,
    config: APP_CONFIG,
    showToast,
    openLightbox,
    compressImageFile,
    getCurrentGps,
    triggerGoogleLogin,
    requireAuthorizedUser,
    getCurrentUser: () => currentUser,
    getAuthorizedProfile: () => authorizedProfile,
    getRoster: () => ld2Roster
  };
}
