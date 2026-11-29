// Shared Responsive App Shell (Mobile Field vs. Laptop Admin) — Đội QLLĐ 2 (EVNHCMC)
// - Mobile (<= 767px): Sticky 52px topbar (Hamburger 40x40 + Short Title + Network Dot + 32x32 Avatar),
//   Slide-out Drawer with 8 field-only menu items (hides admin.html & .desktop-only tools),
//   Auto-collapses history feeds to 5 compact cards + "Xem thêm" button.
// - Desktop (>= 768px): Full EVNHCMC Logo + Title + Unified Connection Pill ("Kết nối: Bình thường / Mất kết nối")
//   + Full User Profile + Full 9-item Horizontal Menu (including ⚙️ Quản trị).

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getDatabase, ref, set, onValue } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';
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
  FB_LOGIN_LOGS_PATH: 'field_intake/meta/login_logs',
  FB_LAST_LOGIN_PATH: 'field_intake/meta/user_last_login',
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

// 2-Level Desktop Navigation (5 compact top-level items)
const DESKTOP_NAV_TREE = [
  { key: 'cong_viec', href: 'cong-viec.html', label: '📅 Công việc' },
  { key: 'ban_do',    href: 'ban-do.html',    label: '🗺️ Bản đồ lưới' },
  {
    key: 'grp_inspect',
    label: '📋 Kiểm tra & Báo cáo',
    children: [
      { key: 'ktdk',     href: 'index.html',    label: '📋 KTĐK Ngày (Tháng)' },
      { key: 'ktd_dem',  href: 'kt-dem.html',   label: '🌙 KTĐK Đêm (Quý)' },
      { key: 'nhiet_do', href: 'nhiet-do.html', label: '🌡️ Đo Nhiệt độ (Mẫu 10)' },
      { key: 'pha_dat',  href: 'pha-dat.html',  label: '📏 Khoảng cách Pha – Đất (Mẫu 9)' },
      { key: 'dien_tro', href: 'dien-tro.html', label: '⚡ Điện trở tiếp đất (Mẫu 11)' },
      { key: 'quick',    href: 'ghi-nhan.html', label: '📝 Ghi nhận hiện trường nhanh' }
    ]
  },
  { key: 'nha_thau',  href: 'nha-thau.html',  label: '🏗️ Nhà thầu thi công' },
  {
    key: 'grp_sys',
    label: '⚙️ Hệ thống',
    children: [
      { key: 'admin', href: 'admin.html', label: '⚙️ Quản trị & Nhật ký ký', desktopOnly: true },
      { key: 'hdsd',  href: 'hdsd.html',  label: '📖 Hướng dẫn sử dụng' }
    ]
  }
];

// 2-Level Mobile Slide-out Drawer (Field-focused, hides admin.html)
const MOBILE_DRAWER_TREE = [
  { key: 'cong_viec', href: 'cong-viec.html', label: '📅 Công việc PCT/LCT' },
  { key: 'ban_do',    href: 'ban-do.html',    label: '🗺️ Bản đồ lưới điện' },
  {
    key: 'grp_inspect',
    label: '📋 Kiểm tra & Báo cáo',
    children: [
      { key: 'ktdk',     href: 'index.html',    label: '📋 Lập phiếu KTĐK Ngày' },
      { key: 'quick',    href: 'ghi-nhan.html', label: '📝 Ghi nhận nhanh' },
      { key: 'ktd_dem',  href: 'kt-dem.html',   label: '🌙 KTĐK Đêm' },
      { key: 'nhiet_do', href: 'nhiet-do.html', label: '🌡️ Đo Nhiệt độ (Mẫu 10)' },
      { key: 'pha_dat',  href: 'pha-dat.html',  label: '📏 Pha – Đất (Mẫu 9)' },
      { key: 'dien_tro', href: 'dien-tro.html', label: '⚡ Điện trở đất (Mẫu 11)' }
    ]
  },
  { key: 'nha_thau', href: 'nha-thau.html', label: '🏗️ Nhà thầu thi công' },
  { key: 'hdsd',     href: 'hdsd.html',     label: '📖 Hướng dẫn sử dụng' }
];

const SHORT_PAGE_TITLES = {
  cong_viec: 'Công việc',
  ban_do:    'Bản đồ lưới điện',
  nha_thau:  'Nhà thầu thi công',
  ktdk:      'KTĐK Ngày',
  quick:     'Ghi nhận nhanh',
  ktd_dem:   'KTĐK Đêm',
  nhiet_do:  'Đo Nhiệt độ',
  pha_dat:   'Pha – Đất',
  dien_tro:  'Điện trở tiếp đất',
  admin:     'Quản trị',
  hdsd:      'Hướng dẫn sử dụng'
};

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
  const shortTitle = SHORT_PAGE_TITLES[activePageKey] || 'SMS Đội QLLĐ 2';

  const headerHtml = `
    <!-- MOBILE STICKY HEADER (52px, max-width: 767px) -->
    <header class="mobile-topbar" aria-label="Thanh điều hướng di động">
      <div class="mobile-top-left">
        <button type="button" class="hamburger-btn" id="mobileMenuBtn" aria-label="Mở menu điều hướng">☰</button>
        <div class="mobile-page-title">${escapeHtml(shortTitle)}</div>
      </div>
      <div class="mobile-top-right">
        <span class="mobile-conn-dot" id="mobileConnDot" title="Kết nối: Đang kiểm tra..."></span>
        <button type="button" class="mobile-avatar-btn guest" id="mobileAvatarBtn" title="Đăng nhập Gmail Đội QLLĐ 2">🔐</button>
      </div>
    </header>

    <!-- MOBILE SLIDE-OUT DRAWER & BACKDROP -->
    <div class="drawer-backdrop" id="drawerBackdrop"></div>
    <aside class="mobile-drawer" id="mobileDrawer" aria-label="Menu hiện trường">
      <div class="drawer-header">
        <img src="evnhcmc-logo.png" alt="EVNHCMC" style="height:28px;width:auto;" />
        <button type="button" class="drawer-close-btn" id="drawerCloseBtn" aria-label="Đóng menu">✕</button>
      </div>
      <div class="drawer-user-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="pill conn-warn" id="drawerConnPill" style="font-size:12px;padding:4px 10px;">
            <span class="dot warn" id="drawerConnDot"></span>
            <span id="drawerConnText">Kết nối: Đang kiểm tra...</span>
          </span>
        </div>
        <div id="drawerUserInfo" style="font-size:13.5px;font-weight:700;color:var(--navy);">Chưa đăng nhập Gmail LĐ2</div>
        <button type="button" class="btn btn-primary btn-field-action" id="drawerAuthBtn" style="width:100%;min-height:42px;font-size:14px;">🔐 Đăng nhập Gmail LĐ2</button>
      </div>
      <nav class="drawer-nav">
        ${MOBILE_DRAWER_TREE.map((item) => {
          if (item.children) {
            const hasActive = item.children.some((c) => c.key === activePageKey);
            return `
              <details class="drawer-group" ${hasActive ? 'open' : ''}>
                <summary class="${hasActive ? 'active' : ''}"><span>${item.label}</span><span style="font-size:12px;">▾</span></summary>
                <div class="drawer-sub-list">
                  ${item.children.map((c) => `<a class="drawer-link ${c.key === activePageKey ? 'active' : ''}" href="${c.href}">${c.label}</a>`).join('')}
                </div>
              </details>`;
          }
          return `<a class="drawer-link ${item.key === activePageKey ? 'active' : ''}" href="${item.href}">${item.label}</a>`;
        }).join('')}
      </nav>
    </aside>

    <!-- DESKTOP FULL TOPBAR & 2-LEVEL NAV (min-width: 768px) -->
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="index.html">
          <img class="brand-logo" src="evnhcmc-logo.png" alt="EVNHCMC" />
          <span class="brand-divider"></span>
          <div>
            <div class="brand-title">HỆ THỐNG GIÁM SÁT HIỆN TRƯỜNG (SMS) — ĐỘI QLLĐ 2</div>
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
          ${DESKTOP_NAV_TREE.map((item) => {
            if (item.children) {
              const hasActive = item.children.some((c) => c.key === activePageKey);
              return `
                <div class="nav-dropdown">
                  <button type="button" class="mode-tab nav-dd-trigger ${hasActive ? 'active' : ''}">${item.label} <span style="font-size:11px;opacity:0.75;">▾</span></button>
                  <div class="nav-dropdown-menu">
                    ${item.children.map((c) => `<a class="nav-sub-link ${c.key === activePageKey ? 'active' : ''} ${c.desktopOnly ? 'desktop-only' : ''}" href="${c.href}">${c.label}</a>`).join('')}
                  </div>
                </div>`;
            }
            return `<a class="mode-tab ${item.key === activePageKey ? 'active' : ''}" href="${item.href}">${item.label}</a>`;
          }).join('')}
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
        <p id="authModalMsg" style="font-size:13.5px;color:var(--text-muted);margin-bottom:18px;">
          Để cập nhật hoặc phê duyệt thông tin, nhân viên bắt buộc đăng nhập bằng tài khoản Gmail đã đăng ký trong danh sách <b>Đội QLLĐ 2</b>.
        </p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-field-action" id="authModalLoginBtn">🔐 Đăng nhập bằng Google</button>
          <button type="button" class="btn btn-outline btn-field-action" id="authModalCloseBtn">Đóng (Chỉ xem)</button>
        </div>
      </div>
    </div>

    <div class="toast-wrap" id="toastWrap"></div>
  `;

  document.body.insertAdjacentHTML('afterbegin', headerHtml);
  document.body.insertAdjacentHTML('beforeend', overlaysHtml);

  // Mobile Slide-out Drawer Controller
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  function openDrawer() {
    mobileDrawer.classList.add('open');
    drawerBackdrop.classList.add('open');
    document.body.classList.add('drawer-open');
  }
  function closeDrawer() {
    mobileDrawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
    document.body.classList.remove('drawer-open');
  }
  document.getElementById('mobileMenuBtn').addEventListener('click', openDrawer);
  document.getElementById('drawerCloseBtn').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  // Desktop 2-level click toggle support (in addition to hover)
  document.querySelectorAll('.nav-dd-trigger').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = btn.closest('.nav-dropdown');
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.nav-dropdown.open').forEach((x) => x.classList.remove('open'));
      if (!wasOpen) dd.classList.add('open');
    });
  });
  document.addEventListener('click', () => {
    document.querySelectorAll('.nav-dropdown.open').forEach((x) => x.classList.remove('open'));
  });

  // Toast & Lightbox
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

  // Unified Connection Indicator (Desktop pill + Mobile dot + Drawer pill)
  let fbOk = null;
  let gasOk = null;
  function updateUnifiedConnection() {
    const pill = document.getElementById('connStatusPill');
    const dot = document.getElementById('connDot');
    const txt = document.getElementById('connStatusText');
    const mDot = document.getElementById('mobileConnDot');
    const dPill = document.getElementById('drawerConnPill');
    const dDot = document.getElementById('drawerConnDot');
    const dTxt = document.getElementById('drawerConnText');

    if (fbOk === true && gasOk !== false) {
      pill.className = 'pill conn-ok'; dot.className = 'dot ok'; txt.textContent = 'Kết nối: Bình thường';
      mDot.className = 'mobile-conn-dot ok'; mDot.title = 'Kết nối: Bình thường';
      dPill.className = 'pill conn-ok'; dDot.className = 'dot ok'; dTxt.textContent = 'Kết nối: Bình thường';
    } else if (fbOk === false || gasOk === false) {
      pill.className = 'pill conn-err'; dot.className = 'dot err'; txt.textContent = 'Kết nối: Mất kết nối';
      mDot.className = 'mobile-conn-dot err'; mDot.title = 'Kết nối: Mất kết nối';
      dPill.className = 'pill conn-err'; dDot.className = 'dot err'; dTxt.textContent = 'Kết nối: Mất kết nối';
    } else {
      pill.className = 'pill conn-warn'; dot.className = 'dot warn'; txt.textContent = 'Kết nối: Đang kiểm tra...';
      mDot.className = 'mobile-conn-dot'; mDot.title = 'Kết nối: Đang kiểm tra...';
      dPill.className = 'pill conn-warn'; dDot.className = 'dot warn'; dTxt.textContent = 'Kết nối: Đang kiểm tra...';
    }
  }

  let fbSeenConnected = false;
  onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) { fbSeenConnected = true; fbOk = true; }
    else if (fbSeenConnected) { fbOk = false; }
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
  const mobileAvatarBtn = document.getElementById('mobileAvatarBtn');
  const drawerAuthBtn = document.getElementById('drawerAuthBtn');
  const authGateModal = document.getElementById('authGateModal');
  const authModalMsg = document.getElementById('authModalMsg');
  document.getElementById('authModalCloseBtn').addEventListener('click', () => authGateModal.classList.remove('open'));
  authGateModal.addEventListener('click', (e) => { if (e.target === authGateModal) authGateModal.classList.remove('open'); });

  // Login / Logout / Denied Audit Logger (session-deduplicated across page navigations)
  const SESSION_LOG_KEY = 'ld2_auth_session_logged_v1';
  let isInteractiveLogin = false;

  function detectClientInfo() {
    const ua = navigator.userAgent || '';
    const isMob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth <= 767;
    const os = /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
      : (/Android/i.test(ua) ? 'Android'
        : (/Windows/i.test(ua) ? 'Windows'
          : (/Mac/i.test(ua) ? 'macOS' : 'Khác')));
    const br = /Edg\//i.test(ua) ? 'Edge'
      : (/Chrome\//i.test(ua) ? 'Chrome'
        : (/Safari\//i.test(ua) ? 'Safari'
          : (/Firefox\//i.test(ua) ? 'Firefox' : 'Trình duyệt')));
    return {
      deviceType: isMob ? 'Mobile' : 'Desktop',
      deviceLabel: `${isMob ? '📱 Mobile' : '💻 Desktop'} (${os} • ${br})`,
      screen: `${window.innerWidth}×${window.innerHeight}`,
      page: (window.location.pathname.split('/').pop() || 'index.html')
    };
  }

  function nowVnDateTimeSec() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  async function recordAuthEvent(eventType, user, profile) {
    if (!user) return;
    const cli = detectClientInfo();
    const logId = `AUTH_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const entry = {
      logId,
      timestamp: nowVnDateTimeSec(),
      tsMs: Date.now(),
      eventType, // 'LOGIN_OK' | 'LOGIN_DENIED' | 'LOGOUT'
      uid: user.uid || '',
      email: user.email || '',
      msnv: profile?.msnv || '',
      hoTen: profile?.name || user.displayName || '(Chưa đăng ký)',
      chucVu: profile?.chucVu || '',
      nhom: profile?.nhom || '',
      role: profile?.role || '',
      page: cli.page,
      deviceType: cli.deviceType,
      deviceLabel: cli.deviceLabel,
      screen: cli.screen
    };

    try {
      await set(ref(db, `${APP_CONFIG.FB_LOGIN_LOGS_PATH}/${logId}`), entry);
      if (eventType === 'LOGIN_OK' && user.email) {
        const emailKey = user.email.toLowerCase().replace(/[^a-z0-9]/g, '_');
        await set(ref(db, `${APP_CONFIG.FB_LAST_LOGIN_PATH}/${emailKey}`), {
          email: user.email.toLowerCase(),
          msnv: entry.msnv,
          hoTen: entry.hoTen,
          timestamp: entry.timestamp,
          tsMs: entry.tsMs,
          deviceLabel: entry.deviceLabel,
          page: entry.page
        });
      }
    } catch (e) {
      console.warn('Login log Firebase write failed:', e);
    }

    // Mirror authorized events to Google Sheet tab NhatKy_DangNhap
    if (profile && (eventType === 'LOGIN_OK' || eventType === 'LOGOUT')) {
      fetch(APP_CONFIG.GAS_WEBAPP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'logAuthEvent',
          apiToken: APP_CONFIG.API_SECRET_TOKEN,
          actorEmail: profile.email || user.email,
          log: entry
        })
      }).catch(() => {});
    }
  }

  async function triggerGoogleLogin() {
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    try {
      isInteractiveLogin = true;
      await signInWithPopup(auth, googleProvider);
      authGateModal.classList.remove('open');
      closeDrawer();
    } catch (err) {
      isInteractiveLogin = false;
      showToast(`Lỗi đăng nhập Google: ${escapeHtml(err.message)}`, 'error');
    }
  }

  async function handleAuthAction() {
    if (currentUser && authorizedProfile) {
      const u = currentUser;
      const p = authorizedProfile;
      try { sessionStorage.removeItem(SESSION_LOG_KEY); } catch (e) {}
      await recordAuthEvent('LOGOUT', u, p);
      await signOut(auth);
      closeDrawer();
      showToast('Đã đăng xuất tài khoản.', 'info');
    } else {
      triggerGoogleLogin();
    }
  }

  document.getElementById('authModalLoginBtn').addEventListener('click', triggerGoogleLogin);
  document.getElementById('authBannerBtn').addEventListener('click', handleAuthAction);
  authBtn.addEventListener('click', handleAuthAction);
  drawerAuthBtn.addEventListener('click', handleAuthAction);
  mobileAvatarBtn.addEventListener('click', () => {
    if (currentUser && authorizedProfile) openDrawer();
    else triggerGoogleLogin();
  });

  function refreshAuthUI() {
    const pill = document.getElementById('authProfilePill');
    const banner = document.getElementById('authGateBanner');
    const bText = document.getElementById('authBannerText');
    const bBtn = document.getElementById('authBannerBtn');
    const dInfo = document.getElementById('drawerUserInfo');

    if (!currentUser) {
      authorizedProfile = null;
      pill.classList.add('hidden');
      authBtn.className = 'pill pill-login';
      authBtn.textContent = '🔐 Đăng nhập Gmail LĐ2';
      mobileAvatarBtn.className = 'mobile-avatar-btn guest';
      mobileAvatarBtn.textContent = '🔐';
      mobileAvatarBtn.title = 'Đăng nhập Gmail Đội QLLĐ 2';
      dInfo.innerHTML = 'Chế độ chỉ xem — Chưa đăng nhập';
      drawerAuthBtn.className = 'btn btn-primary btn-field-action';
      drawerAuthBtn.textContent = '🔐 Đăng nhập Gmail LĐ2';
      banner.className = 'auth-banner guest';
      bText.innerHTML = `🔒 <b>Chế độ chỉ xem:</b> Nhân viên muốn lập phiếu, cập nhật thông tin hoặc phê duyệt bắt buộc đăng nhập bằng Gmail đã đăng ký trong danh sách <b>Đội QLLĐ 2</b>.`;
      bBtn.textContent = '🔐 Đăng nhập Gmail Đội QLLĐ 2';
      bBtn.className = 'btn btn-primary btn-sm';
    } else {
      authorizedProfile = findEmployeeByEmail(ld2Roster, currentUser.email);
      if (authorizedProfile) {
        const initials = getInitials(authorizedProfile.name);
        pill.className = 'auth-user-pill';
        pill.innerHTML = `<span class="avatar-badge">${escapeHtml(initials)}</span><span>${escapeHtml(authorizedProfile.name)} • ${escapeHtml(authorizedProfile.chucVu)} (${escapeHtml(authorizedProfile.nhom)})</span>`;
        authBtn.className = 'pill';
        authBtn.textContent = 'Đăng xuất';
        mobileAvatarBtn.className = 'mobile-avatar-btn';
        mobileAvatarBtn.textContent = initials;
        mobileAvatarBtn.title = `${authorizedProfile.name} • ${authorizedProfile.chucVu} (${authorizedProfile.nhom})`;
        dInfo.innerHTML = `<div>${escapeHtml(authorizedProfile.name)}</div><div style="font-size:12px;color:var(--text-muted);font-weight:500;">${escapeHtml(authorizedProfile.chucVu)} • ${escapeHtml(authorizedProfile.nhom)}</div>`;
        drawerAuthBtn.className = 'btn btn-outline btn-field-action';
        drawerAuthBtn.textContent = 'Đăng xuất tài khoản';
        banner.className = 'auth-banner ok';
        bText.innerHTML = `✅ <b>${escapeHtml(authorizedProfile.name)}</b> (MSNV: ${escapeHtml(authorizedProfile.msnv)}) — <b>${escapeHtml(authorizedProfile.chucVu)}</b> • <b>${escapeHtml(authorizedProfile.nhom)}</b> <span style="opacity:0.78;">(${escapeHtml(currentUser.email)})</span>`;
        bBtn.textContent = 'Đăng xuất';
        bBtn.className = 'btn btn-outline btn-sm';
      } else {
        pill.className = 'auth-user-pill denied';
        pill.innerHTML = `<span class="avatar-badge">!</span><span>${escapeHtml(currentUser.email)} (Chưa đăng ký)</span>`;
        authBtn.className = 'pill pill-login';
        authBtn.textContent = '🔄 Đổi Gmail';
        mobileAvatarBtn.className = 'mobile-avatar-btn denied';
        mobileAvatarBtn.textContent = '!';
        mobileAvatarBtn.title = `${currentUser.email} (Chưa đăng ký)`;
        dInfo.innerHTML = `<span style="color:var(--evn-red);">⛔ ${escapeHtml(currentUser.email)} (Chưa đăng ký)</span>`;
        drawerAuthBtn.className = 'btn btn-primary btn-field-action';
        drawerAuthBtn.textContent = '🔄 Chọn Gmail khác';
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
    if (user) {
      const eventType = authorizedProfile ? 'LOGIN_OK' : 'LOGIN_DENIED';
      const sessionSig = `${user.uid}|${eventType}`;
      let prevSig = '';
      try { prevSig = sessionStorage.getItem(SESSION_LOG_KEY) || ''; } catch (e) {}
      if (isInteractiveLogin || prevSig !== sessionSig) {
        isInteractiveLogin = false;
        try { sessionStorage.setItem(SESSION_LOG_KEY, sessionSig); } catch (e) {}
        recordAuthEvent(eventType, user, authorizedProfile);
      }
      if (authorizedProfile) {
        showToast(`Xin chào <b>${escapeHtml(formatEmployeeLabel(authorizedProfile))}</b>!`, 'success', 3200);
      } else {
        showToast(`⛔ Email ${escapeHtml(user.email)} chưa có trong danh sách Đội QLLĐ 2!`, 'error', 6000);
      }
    } else {
      isInteractiveLogin = false;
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

  // Automatic Mobile 5-Card Feed Collapser (for #kReportsFeed, #spFeedList, #feedList, #cvList)
  const expandedFeeds = new Set();
  const MOBILE_FEED_LIMIT = 5;

  function applyMobileFeedLimitToEl(feedEl) {
    if (!feedEl) return;
    const oldBtn = feedEl.querySelector(':scope > .mobile-more-btn');
    if (oldBtn) oldBtn.remove();

    const cards = Array.from(feedEl.querySelectorAll(':scope > .record-card'));
    const isMobile = window.innerWidth <= 767;
    const feedKey = feedEl.id || 'feed';

    if (!isMobile || cards.length <= MOBILE_FEED_LIMIT) {
      cards.forEach((c) => c.classList.remove('mobile-hidden-card'));
      return;
    }

    const isExpanded = expandedFeeds.has(feedKey);
    cards.forEach((c, idx) => {
      c.classList.toggle('mobile-hidden-card', !isExpanded && idx >= MOBILE_FEED_LIMIT);
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline mobile-more-btn';
    const remaining = cards.length - MOBILE_FEED_LIMIT;
    btn.textContent = isExpanded
      ? `🔼 Thu gọn (chỉ hiện ${MOBILE_FEED_LIMIT} phiếu gần nhất)`
      : `🔽 Xem thêm (còn ${remaining} phiếu)`;
    btn.addEventListener('click', () => {
      if (expandedFeeds.has(feedKey)) expandedFeeds.delete(feedKey);
      else expandedFeeds.add(feedKey);
      applyMobileFeedLimitToEl(feedEl);
    });
    feedEl.appendChild(btn);
  }

  function refreshAllMobileFeeds() {
    document.querySelectorAll('.feed-list').forEach(applyMobileFeedLimitToEl);
  }

  let feedObserverTimer = null;
  const feedObserver = new MutationObserver(() => {
    clearTimeout(feedObserverTimer);
    feedObserverTimer = setTimeout(refreshAllMobileFeeds, 60);
  });
  feedObserver.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', refreshAllMobileFeeds);
  setTimeout(refreshAllMobileFeeds, 180);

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
