// Digital Signature Library & Immutable Audit Logger — Đội QLLĐ 2 (EVNHCMC LĐCT)
// Authentic blue-ink signatures extracted directly from official Đội QLLĐ 2 inspection workbooks.

import { ref, set, onValue } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';

export const SIGN_LOGS_PATH = 'field_intake/meta/sign_logs';
export const CUSTOM_SIGS_PATH = 'field_intake/meta/custom_signatures';

// 16 authentic extracted transparent PNG signatures (tools/sms/signatures/<msnv>.png)
export const SIGNATURE_LIBRARY = [
  { msnv: '001702', name: 'Trần Công Đẹp',            email: 'deptc.gvatvsld@gmail.com',         chucVu: 'Lãnh đạo Đội',      nhom: 'Đội QLLĐ 2',        file: 'signatures/001702.png' },
  { msnv: '005469', name: 'Trần Ngọc Lâm',            email: 'lamcaothe@gmail.com',              chucVu: 'Tổ trưởng',         nhom: 'Tổ Đường Dây',      file: 'signatures/005469.png' },
  { msnv: '009114', name: 'Nguyễn Ngọc Thành Trường', email: 'nguyentruongct38989@gmail.com',    chucVu: 'Chỉ huy trực tiếp', nhom: 'Nhóm 1 - T.Trường', file: 'signatures/009114.png' },
  { msnv: '005932', name: 'Phùng Quang Trường',       email: 'truongken80@gmail.com',            chucVu: 'Công nhân',         nhom: 'Nhóm 1 - T.Trường', file: 'signatures/005932.png' },
  { msnv: '004319', name: 'Bùi Dương Đông',           email: 'duongdong5948@gmail.com',          chucVu: 'Công nhân',         nhom: 'Nhóm 1 - T.Trường', file: 'signatures/004319.png' },
  { msnv: '009718', name: 'Nguyễn Thanh Khoa',        email: 'mrk15071989@gmail.com',            chucVu: 'Chỉ huy trực tiếp', nhom: 'Nhóm 2 - Khoa',     file: 'signatures/009718.png' },
  { msnv: '009712', name: 'Nguyễn Minh Hải',          email: 'nguyenminh.pttn@gmail.com',        chucVu: 'Công nhân',         nhom: 'Nhóm 2 - Khoa',     file: 'signatures/009712.png' },
  { msnv: '010550', name: 'Trần Quốc Đạt',            email: 'tranquocdat608@gmail.com',         chucVu: 'Công nhân',         nhom: 'Nhóm 2 - Khoa',     file: 'signatures/010550.png' },
  { msnv: '009738', name: 'Nguyễn Hoàng Trung',       email: 'hoangtrung9953@gmail.com',         chucVu: 'Công nhân',         nhom: 'Tổ Đường Dây',      file: 'signatures/009738.png' },
  { msnv: '005934', name: 'Trần Quang Nhã',           email: 'trannha723375@gmail.com',          chucVu: 'Chỉ huy trực tiếp', nhom: 'Nhóm 3 - Nhã',      file: 'signatures/005934.png' },
  { msnv: '008378', name: 'Nguyễn Thanh Nhàn',        email: 'nguyenthanhnhan8485@gmail.com',    chucVu: 'Công nhân',         nhom: 'Nhóm 3 - Nhã',      file: 'signatures/008378.png' },
  { msnv: '009724', name: 'Trần Thanh Phong',         email: 'tranthanhphong10121992@gmail.com', chucVu: 'Công nhân',         nhom: 'Nhóm 3 - Nhã',      file: 'signatures/009724.png' },
  { msnv: '006906', name: 'Nguyễn Thái Sơn',          email: 'nguyenthaison270717@gmail.com',    chucVu: 'Chỉ huy trực tiếp', nhom: 'Nhóm 4 - Sơn',      file: 'signatures/006906.png' },
  { msnv: '007470', name: 'Nguyễn Bá Trung',          email: 'nguyenbatrung1178@gmail.com',      chucVu: 'Công nhân',         nhom: 'Nhóm 4 - Sơn',      file: 'signatures/007470.png' },
  { msnv: '010549', name: 'Nguyễn Hoàng Long',        email: 'hoanglong18030215@gmail.com',      chucVu: 'Công nhân',         nhom: 'Nhóm 4 - Sơn',      file: 'signatures/010549.png' },
  { msnv: '009467', name: 'Lưu Trọng Hiếu',           email: 'luutronghieu6672@gmail.com',       chucVu: 'Công nhân',         nhom: 'Nhóm 4 - Sơn',      file: 'signatures/009467.png' }
];

let customSigCache = {};

export function subscribeCustomSignatures(db, onChange) {
  if (!db) return;
  onValue(ref(db, CUSTOM_SIGS_PATH), (snap) => {
    customSigCache = snap.val() || {};
    if (typeof onChange === 'function') onChange(customSigCache);
  });
}

function normVn(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

function normMsnv(m) {
  return String(m || '').trim().replace(/^0+/, '');
}

function normEmail(e) {
  const s = String(e || '').trim().toLowerCase();
  return s.endsWith('@gmail.com.vn') ? s.slice(0, -3) : s;
}

export function resolveAbsoluteSigUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url;
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

export function getSignatureUrl(identity = {}) {
  const msnvRaw = String(identity.msnv || '').trim();
  const msnvKey = normMsnv(msnvRaw);
  const emailKey = normEmail(identity.email);
  const nameKey = normVn(identity.name);

  // 1) Custom uploaded override in Firebase (by MSNV)
  if (msnvRaw && customSigCache[msnvRaw]?.dataUrl) return customSigCache[msnvRaw].dataUrl;
  if (msnvKey) {
    const cHit = Object.entries(customSigCache).find(([k]) => normMsnv(k) === msnvKey);
    if (cHit && cHit[1]?.dataUrl) return cHit[1].dataUrl;
  }

  // 2) Built-in extracted authentic signature library
  const hit = SIGNATURE_LIBRARY.find((s) =>
    (msnvKey && normMsnv(s.msnv) === msnvKey) ||
    (emailKey && normEmail(s.email) === emailKey) ||
    (nameKey && normVn(s.name) === nameKey)
  );
  return hit ? hit.file : '';
}

export function nowVnSignTime() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm}:${ss} ${dd}/${mo}/${d.getFullYear()}`;
}

export function computeSignHash(input) {
  const str = String(input || '');
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (ch + i);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(4, '0')).slice(0, 10).toUpperCase();
  return `EVN-LD2-${hex}`;
}

export function buildSignatureRecord(actor, { reportType, maPhieu, vaiTroKy, yKien = '' }) {
  const signedAt = nowVnSignTime();
  const signatureUrl = getSignatureUrl(actor);
  const hash = computeSignHash(`${maPhieu}|${reportType}|${vaiTroKy}|${actor.msnv}|${actor.email}|${signedAt}`);
  return {
    msnv: String(actor.msnv || ''),
    name: String(actor.name || ''),
    email: String(actor.email || ''),
    chucVu: String(actor.chucVu || ''),
    nhom: String(actor.nhom || ''),
    role: String(actor.role || ''),
    vaiTroKy: String(vaiTroKy || ''),
    yKien: String(yKien || ''),
    signatureUrl,
    signedAt,
    tsMs: Date.now(),
    hash
  };
}

export function renderPrintSignatureBox(signRec, fallbackName = '', opts = {}) {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const maxH = opts.maxHeight || 66;
  const imgUrl = signRec?.signatureUrl ? resolveAbsoluteSigUrl(signRec.signatureUrl) : '';
  const displayName = signRec?.name || fallbackName || '';

  if (signRec && signRec.signedAt) {
    return `
      <div style="min-height:${maxH + 14}px;display:flex;flex-direction:column;align-items:center;justify-content:center;margin:6px 0 4px;">
        ${imgUrl
          ? `<img src="${esc(imgUrl)}" alt="Chữ ký ${esc(displayName)}" style="max-height:${maxH}px;max-width:190px;object-fit:contain;display:block;" />`
          : `<div style="border:1.5px solid #004a99;color:#004a99;padding:4px 10px;border-radius:6px;font-size:9pt;font-weight:700;font-family:sans-serif;">ĐÃ KÝ ĐIỆN TỬ</div>`}
        <div style="font-size:7.5pt;color:#004a99;font-family:sans-serif;margin-top:2px;">Ký số: ${esc(signRec.signedAt)} • ${esc(signRec.hash || '')}</div>
      </div>
      <div style="font-weight:700;text-transform:uppercase;">${esc(displayName)}</div>
    `;
  }

  return `
    <div style="min-height:${maxH + 14}px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:8.5pt;font-style:italic;margin:6px 0 4px;"></div>
    <div style="font-weight:700;text-transform:uppercase;">${esc(displayName)}</div>
  `;
}

export function renderInlineWorkerSignature(signRec, workerName) {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  if (!signRec || !signRec.signedAt) {
    return `<span style="color:#94a3b8;font-style:italic;font-size:9pt;">(Chưa ký)</span>`;
  }
  const imgUrl = signRec.signatureUrl ? resolveAbsoluteSigUrl(signRec.signatureUrl) : '';
  return `
    <div style="display:inline-flex;align-items:center;gap:8px;vertical-align:middle;">
      ${imgUrl
        ? `<img src="${esc(imgUrl)}" alt="Chữ ký ${esc(workerName)}" style="max-height:46px;max-width:140px;object-fit:contain;" />`
        : `<span style="border:1px solid #004a99;color:#004a99;padding:1px 6px;border-radius:4px;font-size:8pt;font-family:sans-serif;font-weight:700;">ĐÃ KÝ</span>`}
      <span style="font-size:7.5pt;color:#004a99;font-family:sans-serif;">${esc(signRec.signedAt)}</span>
    </div>
  `;
}

export async function recordSignAuditLog({ db, config, actor, signRec, reportType, maPhieu, tuyenDuongDay = '', kyBaoCao = '' }) {
  const logId = `SIGN_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const entry = {
    logId,
    signedAt: signRec.signedAt,
    tsMs: signRec.tsMs || Date.now(),
    reportType: String(reportType || ''),
    maPhieu: String(maPhieu || ''),
    tuyenDuongDay: String(tuyenDuongDay || ''),
    kyBaoCao: String(kyBaoCao || ''),
    vaiTroKy: signRec.vaiTroKy || '',
    msnv: signRec.msnv || actor.msnv || '',
    hoTen: signRec.name || actor.name || '',
    email: signRec.email || actor.email || '',
    chucVu: signRec.chucVu || actor.chucVu || '',
    nhom: signRec.nhom || actor.nhom || '',
    yKien: signRec.yKien || '',
    hash: signRec.hash || '',
    signatureUrl: signRec.signatureUrl || ''
  };

  // 1) Write realtime audit log to Firebase
  if (db) {
    try {
      await set(ref(db, `${SIGN_LOGS_PATH}/${logId}`), entry);
    } catch (e) {
      console.warn('Firebase sign_logs write error:', e);
    }
  }

  // 2) Append immutable audit row to Google Sheet tab NhatKy_KyDuyet via Apps Script
  if (config?.GAS_WEBAPP_URL) {
    try {
      await fetch(config.GAS_WEBAPP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'logSignature',
          apiToken: config.API_SECRET_TOKEN,
          actorEmail: actor.email,
          log: entry
        })
      });
    } catch (e) {
      console.warn('GAS logSignature error:', e);
    }
  }
  return entry;
}

export function findWorkerSignatureInReport(report, workerName) {
  const workers = report?.signatures?.workers;
  if (!workers) return null;
  const list = Array.isArray(workers) ? workers : Object.values(workers);
  const target = normVn(workerName);
  return list.find((w) => w && normVn(w.name) === target) || null;
}
