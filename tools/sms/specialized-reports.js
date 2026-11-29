// Specialized Periodic Inspection Reports Module (Đội QLLĐ 2 - EVNHCMC LĐCT)
// Covers:
//   1) ktd_dem   -> Kiểm tra định kỳ đêm (1 quý/lần, 14 cột)
//   2) nhiet_do  -> Báo cáo kiểm tra nhiệt độ FLIR - Mẫu 10 (6 tháng/lần, Điều 28)
//   3) pha_dat   -> Bảng thống kê khoảng cách Pha - Đất - Mẫu 9 (1 năm/lần, TB 4752)
//   4) dien_tro  -> Biên bản đo điện trở tiếp đất - Mẫu 11 (1 năm/lần, Điều 29)

import { ref, set, update, onValue } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';
import { KTDK_TEAMS, KTDK_ROUTES, KTDK_POLES_BY_ROUTE } from './ktdk-catalog.js';
import {
  subscribeCustomSignatures,
  buildSignatureRecord,
  recordSignAuditLog,
  renderPrintSignatureBox,
  resolveAbsoluteSigUrl
} from './signatures.js';

export const SPECIALIZED_META = {
  ktd_dem: {
    key: 'ktd_dem',
    icon: '🌙',
    shortName: 'KT Đêm (Quý)',
    title: 'BIÊN BẢN KIỂM TRA ĐỊNH KỲ ĐÊM',
    freq: '1 quý/lần (Quý I–IV)',
    regRef: 'Quy trình vận hành ĐDK 110–220kV • 14 cột theo trụ & khoảng trụ',
    defaultPeriod: () => {
      const n = new Date();
      const q = Math.floor(n.getMonth() / 3) + 1;
      return `${n.getFullYear()}-Q${q}`;
    },
    periodLabel: 'Kỳ Quý (VD: 2026-Q4)',
    periodOptions: () => {
      const y = new Date().getFullYear();
      return [`${y}-Q1`, `${y}-Q2`, `${y}-Q3`, `${y}-Q4`, `${y + 1}-Q1`];
    }
  },
  nhiet_do: {
    key: 'nhiet_do',
    icon: '🌡️',
    shortName: 'Nhiệt Độ (Mẫu 10)',
    title: 'BÁO CÁO KIỂM TRA NHIỆT ĐỘ (MẪU 10)',
    freq: '6 tháng/lần (Lần 1, Lần 2)',
    regRef: 'Điều 28 QTVH sửa chữa ĐDK 110, 220kV • Tự động tính ΔT & đánh giá',
    defaultPeriod: () => {
      const n = new Date();
      return `${n.getFullYear()}-${n.getMonth() < 6 ? 'L1' : 'L2'}`;
    },
    periodLabel: 'Kỳ Đợt (L1 / L2)',
    periodOptions: () => {
      const y = new Date().getFullYear();
      return [`${y}-L1`, `${y}-L2`, `${y + 1}-L1`];
    }
  },
  pha_dat: {
    key: 'pha_dat',
    icon: '📏',
    shortName: 'Pha – Đất (Mẫu 9)',
    title: 'BẢNG THỐNG KÊ KHOẢNG CÁCH PHA ĐẤT (MẪU 9)',
    freq: '1 năm/lần (hoặc 3 ngày sau quá tải với vị trí < 8m)',
    regRef: 'Thông báo 4752/LĐCT-KT ngày 13/8/2012 • Cảnh báo < 8m & vi phạm < 7m',
    defaultPeriod: () => String(new Date().getFullYear()),
    periodLabel: 'Năm đo',
    periodOptions: () => {
      const y = new Date().getFullYear();
      return [String(y - 1), String(y), String(y + 1)];
    }
  },
  dien_tro: {
    key: 'dien_tro',
    icon: '⚡',
    shortName: 'Điện Trở (Mẫu 11)',
    title: 'BIÊN BẢN ĐO ĐIỆN TRỞ TIẾP ĐẤT (MẪU 11)',
    freq: '1 năm/lần',
    regRef: 'Điều 29 QTVH ĐDK 110, 220kV • Cảnh báo R > 10Ω & đoạn ≤ 2km trạm',
    defaultPeriod: () => String(new Date().getFullYear()),
    periodLabel: 'Năm đo',
    periodOptions: () => {
      const y = new Date().getFullYear();
      return [String(y - 1), String(y), String(y + 1)];
    }
  }
};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatIsoToVn(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

function nowTimeVn() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}g${String(d.getMinutes()).padStart(2, '0')}`;
}

export function initSpecializedWorkspace(ctx) {
  // ctx = { container, db, config, showToast, compressImageFile, openLightbox, getCurrentUser, requireAuthorizedUser, getAuthorizedProfile }
  const { container, db, config, showToast, compressImageFile, openLightbox, getCurrentUser, requireAuthorizedUser, getAuthorizedProfile } = ctx;

  let activeType = 'ktd_dem';
  let allSpecReports = { ktd_dem: [], nhiet_do: [], pha_dat: [], dien_tro: [] };
  let currentEntries = [];
  let pendingImages = [];
  let selectedRoute = KTDK_ROUTES[0];

  subscribeCustomSignatures(db);

  // Subscribe to Firebase RTDB for all 4 specialized report types
  Object.keys(SPECIALIZED_META).forEach((type) => {
    onValue(ref(db, `field_intake/meta/specialized_reports/${type}`), (snap) => {
      const val = snap.val() || {};
      allSpecReports[type] = Object.values(val).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      if (activeType === type && !container.classList.contains('hidden')) {
        renderSpecFeed();
      }
    });
  });

  function getRoutePoles() {
    if (!selectedRoute) return [];
    return KTDK_POLES_BY_ROUTE[selectedRoute.id] || [];
  }

  function makeDefaultEntry(type, preset = {}) {
    const poles = getRoutePoles();
    const p0 = poles[0]?.[0] || '';
    const p1 = poles[1]?.[0] || p0;
    const tStr = nowTimeVn();

    if (type === 'ktd_dem') {
      return {
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        khoangTru: preset.khoangTru || (p0 ? `Trụ ${p0}` : ''),
        phongDien: 'Bình thường',
        slNoiLeo: preset.slNoiLeo ?? '6',
        slNoiLuc: '',
        slSuaDay: '',
        tiepDiaDauTru: 'Bình thường',
        leoCosse: '',
        leoPgClamp: '',
        kqLeo: 'Bình thường',
        slDenBaoKhong: 'K',
        kqDen: '',
        batThuongKhac: '',
        ghiChu: '',
        gps: ''
      };
    }
    if (type === 'nhiet_do') {
      return {
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        viTriDo: preset.viTriDo || (p0 ? `Trụ ${p0}` : ''),
        iTai: preset.iTai || '250',
        thoiDiemDo: preset.thoiDiemDo || `${tStr}-${formatIsoToVn(new Date().toISOString().slice(0, 10))}`,
        tenDiemDo: preset.tenDiemDo || 'Mối nối khóa néo 1A',
        loaiTiepXuc: preset.loaiTiepXuc || 'Cosse lèo',
        mauSac: 'Bình thường',
        tDiemDo: '',
        tDayDan: '',
        tMoiTruong: '33',
        lanTruocTG: '',
        lanTruocDeltaT: '',
        ghiChu: ''
      };
    }
    if (type === 'pha_dat') {
      return {
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        khoangTru: preset.khoangTru || (p0 && p1 && p0 !== p1 ? `${p0} - ${p1}` : (p0 || '')),
        viTriDiaChi: preset.viTriDiaChi || 'Điểm thấp nhất',
        khoangCach: '',
        gioDo: tStr,
        phuTai: preset.phuTai || '280',
        kienNghi: '',
        gps: ''
      };
    }
    // dien_tro
    return {
      id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      viTriTru: preset.viTriTru || (p0 ? `Trụ ${p0}` : ''),
      r1: '',
      r2: '',
      r3: '',
      r4: '',
      dienTroSuat: '',
      thoiGianDo: tStr,
      loaiDat: 'Đất cứng',
      ganTram2km: false,
      deXuat: '',
      ghiChu: ''
    };
  }

  function renderShell() {
    const meta = SPECIALIZED_META[activeType];
    const todayISO = new Date().toISOString().slice(0, 10);
    const periods = meta.periodOptions();
    const defPeriod = meta.defaultPeriod();

    // Extra header fields per report type
    let extraHeaderHtml = '';
    if (activeType === 'ktd_dem') {
      extraHeaderHtml = `
        <div class="form-grid">
          <div class="field"><label>Dòng điện định mức I_đm (A)</label><input id="spIDm" type="text" value="858" placeholder="VD: 858" /></div>
          <div class="field"><label>Dòng điện tải lúc KT (A)</label><input id="spITai" type="text" value="250" placeholder="VD: 250" /></div>
          <div class="field full"><label>I. Các điểm cần lưu ý khi kiểm tra đêm</label><input id="spLuuY" type="text" placeholder="Các vị trí cần đặc biệt lưu ý từ lần kiểm tra trước..." /></div>
        </div>`;
    } else if (activeType === 'nhiet_do') {
      extraHeaderHtml = `
        <div class="form-grid-3">
          <div class="field"><label>Thiết bị đo</label><input id="spThietBi" type="text" value="FLIR" /></div>
          <div class="field"><label>I định mức (A)</label><input id="spIDm" type="text" value="858" /></div>
          <div class="field"><label>I cho phép (A)</label><input id="spICp" type="text" value="858" /></div>
        </div>`;
    } else if (activeType === 'dien_tro') {
      extraHeaderHtml = `
        <div class="form-grid">
          <div class="field">
            <label>Thiết bị đo điện trở</label>
            <select id="spThietBi">
              <option value="KYORITSU MODEL 4200">KYORITSU MODEL 4200</option>
              <option value="CHAUVIN ARNOUX - C.A 6415">CHAUVIN ARNOUX - C.A 6415</option>
              <option value="FLUKE 1630-2 FC">FLUKE 1630-2 FC</option>
            </select>
          </div>
          <div class="field">
            <label>Thời tiết khi đo</label>
            <select id="spThoiTiet">
              <option value="Trời nắng">Trời nắng</option>
              <option value="Nắng nhẹ / Râm mát">Nắng nhẹ / Râm mát</option>
              <option value="Sau mưa / Đất ẩm">Sau mưa / Đất ẩm</option>
            </select>
          </div>
        </div>`;
    }

    // Quick add helper buttons
    let quickToolsHtml = '';
    if (activeType === 'nhiet_do') {
      quickToolsHtml = `
        <button type="button" class="btn btn-primary btn-sm" id="spBtnAdd6Pts">⚡ +6 điểm khóa néo (1A..2C) cho Trụ đang chọn</button>
        <button type="button" class="btn btn-outline btn-sm" id="spBtnAddRow">+ 1 dòng đo</button>
      `;
    } else if (activeType === 'pha_dat') {
      quickToolsHtml = `
        <button type="button" class="btn btn-primary btn-sm" id="spBtnLoadSpans">⚡ Nạp 5 khoảng trụ đầu của tuyến</button>
        <button type="button" class="btn btn-outline btn-sm" id="spBtnAddRow">+ 1 khoảng trụ</button>
      `;
    } else if (activeType === 'ktd_dem') {
      quickToolsHtml = `
        <button type="button" class="btn btn-primary btn-sm" id="spBtnLoadNight">⚡ Nạp nhanh 5 trụ đầu tuyến</button>
        <button type="button" class="btn btn-outline btn-sm" id="spBtnAddRow">+ 1 trụ / khoảng trụ</button>
      `;
    } else {
      quickToolsHtml = `
        <button type="button" class="btn btn-primary btn-sm" id="spBtnLoadPoles">⚡ Nạp nhanh 5 trụ đầu tuyến</button>
        <button type="button" class="btn btn-outline btn-sm" id="spBtnAddRow">+ 1 vị trí trụ</button>
      `;
    }

    container.innerHTML = `
      <section class="team-progress-bar" style="margin-bottom:16px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:var(--navy);">${meta.icon} ${meta.title}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;"><b>Chu kỳ:</b> ${meta.freq} • ${meta.regRef}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span style="font-size:12px;font-weight:700;">Lọc kỳ:</span>
          <select id="spFilterPeriod" style="width:auto;padding:5px 9px;font-size:12px;font-weight:700;">
            <option value="">Tất cả kỳ</option>
            ${periods.map((p) => `<option value="${esc(p)}" ${p === defPeriod ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-success btn-sm desktop-only" id="spBtnExportBatch">📦 Xuất Excel Trọn Kỳ (.xlsx)</button>
        </div>
      </section>

      <section class="main-grid">
        <!-- LEFT: FORM -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">📝 Nhập phiếu ${meta.shortName}</div>
            <span class="badge b-blue" id="spRowCountBadge">0 dòng đo</span>
          </div>
          <div class="card-body">
            <form id="spForm" novalidate>
              <div class="form-grid-3">
                <div class="field">
                  <label>${meta.periodLabel} <span class="req">*</span></label>
                  <select id="spPeriod">${periods.map((p) => `<option value="${esc(p)}" ${p === defPeriod ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
                </div>
                <div class="field">
                  <label>Ngày kiểm tra / đo <span class="req">*</span></label>
                  <input id="spNgay" type="date" value="${todayISO}" required />
                </div>
                <div class="field">
                  <label>Nhóm kiểm tra</label>
                  <select id="spNhom">${KTDK_TEAMS.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select>
                </div>
              </div>

              <div class="field">
                <label>Chọn Tuyến đường dây (Đội QLLĐ 2) <span class="req">*</span></label>
                <select id="spTuyen"></select>
              </div>
              <div class="route-info-box" id="spRouteInfo"></div>

              <div class="field">
                <label>Nhân sự thực hiện (tự điền theo nhóm)</label>
                <input id="spNhanSu" type="text" />
              </div>

              ${extraHeaderHtml}

              <!-- QUICK POLE SELECTOR FOR ADDING ROWS -->
              <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
                  <span style="font-size:12px;font-weight:800;color:#0c4a6e;">Chọn nhanh vị trí trụ của tuyến:</span>
                  <select id="spQuickPoleSel" style="flex:1;min-width:160px;padding:6px 8px;font-size:12.5px;"></select>
                </div>
                <div class="sp-quick-actions" style="display:flex;gap:8px;flex-wrap:wrap;">${quickToolsHtml}</div>
              </div>

              <!-- DYNAMIC MEASUREMENT ROWS -->
              <div id="spEntriesWrap" style="display:flex;flex-direction:column;gap:9px;max-height:460px;overflow-y:auto;margin-bottom:12px;"></div>

              <!-- PHOTOS -->
              <div class="field">
                <label><span>Hình ảnh minh chứng / Ảnh camera nhiệt</span><span id="spImgCnt" style="color:var(--primary);">0 ảnh</span></label>
                <div class="dropzone" id="spDropzone">
                  <div style="font-size:13px;font-weight:700;">📷 Chọn ảnh hiện trường hoặc ảnh chụp nhiệt FLIR</div>
                  <div class="dropzone-actions">
                    <button type="button" class="btn btn-outline btn-sm">📷 Chụp ảnh minh chứng</button>
                  </div>
                  <input type="file" id="spFileInput" accept="image/*" multiple hidden />
                </div>
                <div class="preview-grid" id="spPrevGrid"></div>
              </div>

              <div class="progress-box" id="spProgressBox">
                <div class="progress-text" id="spProgressText">Đang lưu...</div>
                <div class="progress-bar-bg"><div class="progress-bar-fill" id="spProgressFill"></div></div>
              </div>

              <button type="submit" class="btn btn-primary btn-submit" id="spBtnSubmit">
                🚀 Lưu phiếu ${meta.shortName}
              </button>
            </form>
          </div>
        </div>

        <!-- RIGHT: SAVED REPORTS & EXPORT -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">📑 Hồ sơ ${meta.shortName} &amp; Xuất Biểu Mẫu Quy Định</div>
            <span class="badge b-cat" id="spFeedCount">0 hồ sơ</span>
          </div>
          <div class="toolbar">
            <div class="search-wrap"><input type="search" id="spSearchFeed" placeholder="🔍 Tìm mã phiếu, tuyến, trụ..." /></div>
          </div>
          <div class="feed-list" id="spFeedList"></div>
        </div>
      </section>
    `;

    bindShellEvents();
    populateRoutes();
    renderSpecFeed();
  }

  function populateRoutes() {
    const nhomSel = container.querySelector('#spNhom');
    const tuyenSel = container.querySelector('#spTuyen');
    const list = KTDK_ROUTES.filter((r) => r.team === nhomSel.value);
    tuyenSel.innerHTML = list.map((r) => `<option value="${esc(r.id)}">[${esc(r.sheet)}] ${esc(r.lineMain.substring(0, 62))} (${r.poleCount} trụ)</option>`).join('');
    onRouteChange();
  }

  function onRouteChange() {
    const rid = container.querySelector('#spTuyen').value;
    selectedRoute = KTDK_ROUTES.find((r) => r.id === rid) || KTDK_ROUTES[0];
    if (!selectedRoute) return;

    container.querySelector('#spRouteInfo').innerHTML = `
      <div class="ri-line">${esc(selectedRoute.lineMain)}</div>
      <div class="ri-sub"><b>Chung trụ:</b> ${esc(selectedRoute.lineShared || 'Không')} • <b>Cấp ĐA:</b> ${esc(selectedRoute.voltage)} • <b>${selectedRoute.poleCount} trụ</b></div>
    `;
    container.querySelector('#spNhanSu').value = (selectedRoute.inspectors || []).map((p) => p.name).join(', ');

    const poles = getRoutePoles();
    const qSel = container.querySelector('#spQuickPoleSel');
    qSel.innerHTML = poles.map((p) => `<option value="${esc(p[0])}">${esc(p[0])} (${esc(p[2])})</option>`).join('') || `<option value="">(Tuyến chưa có danh sách trụ)</option>`;

    currentEntries = [makeDefaultEntry(activeType)];
    renderEntries();
  }

  function evaluateEntryBadge(entry) {
    if (activeType === 'nhiet_do') {
      const td = parseFloat(entry.tDiemDo), tday = parseFloat(entry.tDayDan);
      if (!isNaN(td) && !isNaN(tday)) {
        const dt = Math.round((td - tday) * 10) / 10;
        if (dt >= 15) return { cls: 'b-red', text: `ΔT = ${dt}°C • QUÁ NHIỆT KHẨN` };
        if (dt >= 5) return { cls: 'b-amber', text: `ΔT = ${dt}°C • Theo dõi (Điều 28)` };
        return { cls: 'b-green', text: `ΔT = ${dt}°C • Bình thường` };
      }
      return { cls: 'b-cat', text: 'Chưa nhập T°C' };
    }
    if (activeType === 'pha_dat') {
      const n = parseFloat(String(entry.khoangCach || '').replace(',', '.'));
      const is220 = (selectedRoute?.voltage || '').includes('220');
      if (!isNaN(n)) {
        if (n < (is220 ? 8.0 : 7.0)) return { cls: 'b-red', text: `${n}m • VI PHẠM AN TOÀN` };
        if (n < 8.0) return { cls: 'b-amber', text: `${n}m • Điển hình < 8m (TB 4752)` };
        return { cls: 'b-green', text: `${n}m • Đạt` };
      }
      return { cls: 'b-cat', text: entry.khoangCach ? `${entry.khoangCach}m` : 'Nhập K/C (m)' };
    }
    if (activeType === 'dien_tro') {
      const rs = [entry.r1, entry.r2, entry.r3, entry.r4].map((v) => parseFloat(String(v || '').replace(',', '.'))).filter((n) => !isNaN(n));
      if (!rs.length) return { cls: 'b-cat', text: 'Chưa nhập R (Ω)' };
      const rMax = Math.round(Math.max(...rs) * 100) / 100;
      if (rMax > 10 && entry.ganTram2km) return { cls: 'b-red', text: `Rmax=${rMax}Ω • KHẨN ≤2km trạm (Đ29)` };
      if (rMax > 10) return { cls: 'b-amber', text: `Rmax=${rMax}Ω • >10Ω Cần đo ρ đất` };
      return { cls: 'b-green', text: `Rmax=${rMax}Ω • Đạt ≤10Ω` };
    }
    // ktd_dem
    const bad = (entry.phongDien && entry.phongDien !== 'Bình thường') || (entry.kqLeo && entry.kqLeo !== 'Bình thường') || entry.kqDen === 'Hỏng' || !!entry.batThuongKhac;
    return bad ? { cls: 'b-red', text: '⚠️ Có bất thường đêm' } : { cls: 'b-green', text: '✓ Bình thường' };
  }

  function renderEntries() {
    const wrap = container.querySelector('#spEntriesWrap');
    container.querySelector('#spRowCountBadge').textContent = `${currentEntries.length} dòng đo`;
    wrap.innerHTML = '';

    currentEntries.forEach((en, idx) => {
      const b = evaluateEntryBadge(en);
      const box = document.createElement('div');
      box.style.cssText = 'border:1px solid #cbd5e1;border-radius:10px;padding:10px;background:#fff;';

      let fieldsHtml = '';
      if (activeType === 'ktd_dem') {
        fieldsHtml = `
          <div class="form-grid">
            <div><label>Trụ / Khoảng trụ</label><input type="text" data-k="khoangTru" value="${esc(en.khoangTru)}" /></div>
            <div><label>Phóng điện bất thường</label><select data-k="phongDien"><option ${en.phongDien === 'Bình thường' ? 'selected' : ''}>Bình thường</option><option ${en.phongDien === 'Có vầng quang nhẹ' ? 'selected' : ''}>Có vầng quang nhẹ</option><option ${en.phongDien === 'Phóng điện mạnh - Cần XL ngay' ? 'selected' : ''}>Phóng điện mạnh - Cần XL ngay</option></select></div>
            <div><label>SL mối nối lèo / lực / SC</label><div style="display:flex;gap:4px;"><input type="text" data-k="slNoiLeo" value="${esc(en.slNoiLeo)}" placeholder="Lèo" /><input type="text" data-k="slNoiLuc" value="${esc(en.slNoiLuc)}" placeholder="Lực" /><input type="text" data-k="slSuaDay" value="${esc(en.slSuaDay)}" placeholder="SC" /></div></div>
            <div><label>Tiếp xúc lèo (KQ)</label><select data-k="kqLeo"><option ${en.kqLeo === 'Bình thường' ? 'selected' : ''}>Bình thường</option><option ${en.kqLeo === 'Phát sáng / Nóng đỏ' ? 'selected' : ''}>Phát sáng / Nóng đỏ</option></select></div>
            <div><label>Đèn báo không (SL / KQ)</label><div style="display:flex;gap:4px;"><input type="text" data-k="slDenBaoKhong" value="${esc(en.slDenBaoKhong)}" style="width:65px;" /><select data-k="kqDen"><option value="" ${!en.kqDen ? 'selected' : ''}>--</option><option ${en.kqDen === 'Sáng tốt' ? 'selected' : ''}>Sáng tốt</option><option ${en.kqDen === 'Hỏng' ? 'selected' : ''}>Hỏng</option></select></div></div>
            <div><label>Bất thường khác / Ghi chú</label><input type="text" data-k="batThuongKhac" value="${esc(en.batThuongKhac)}" placeholder="Nếu có..." /></div>
          </div>`;
      } else if (activeType === 'nhiet_do') {
        fieldsHtml = `
          <div class="form-grid-3">
            <div><label>Vị trí đo (Trụ)</label><input type="text" data-k="viTriDo" value="${esc(en.viTriDo)}" /></div>
            <div><label>Tên điểm đo</label><input type="text" data-k="tenDiemDo" value="${esc(en.tenDiemDo)}" placeholder="Mối nối khóa néo 1A" /></div>
            <div><label>Loại tiếp xúc</label><select data-k="loaiTiepXuc"><option ${en.loaiTiepXuc === 'Cosse lèo' ? 'selected' : ''}>Cosse lèo</option><option ${en.loaiTiepXuc === 'Mối nối lực' ? 'selected' : ''}>Mối nối lực</option><option ${en.loaiTiepXuc === 'Mối nối lèo' ? 'selected' : ''}>Mối nối lèo</option><option ${en.loaiTiepXuc === 'Đầu cáp / CSV' ? 'selected' : ''}>Đầu cáp / CSV</option></select></div>
            <div><label>T Điểm đo (°C) <span class="req">*</span></label><input type="text" data-k="tDiemDo" value="${esc(en.tDiemDo)}" placeholder="VD: 40.5" /></div>
            <div><label>T Dây dẫn (°C) <span class="req">*</span></label><input type="text" data-k="tDayDan" value="${esc(en.tDayDan)}" placeholder="VD: 35.8" /></div>
            <div><label>T Môi trường / I tải (A)</label><div style="display:flex;gap:4px;"><input type="text" data-k="tMoiTruong" value="${esc(en.tMoiTruong)}" placeholder="33" /><input type="text" data-k="iTai" value="${esc(en.iTai)}" placeholder="250A" /></div></div>
          </div>`;
      } else if (activeType === 'pha_dat') {
        fieldsHtml = `
          <div class="form-grid-3">
            <div><label>Khoảng trụ</label><input type="text" data-k="khoangTru" value="${esc(en.khoangTru)}" /></div>
            <div><label>Vị trí đo (địa chỉ)</label><input type="text" data-k="viTriDiaChi" value="${esc(en.viTriDiaChi)}" /></div>
            <div><label>Khoảng cách (m) <span class="req">*</span></label><input type="text" data-k="khoangCach" value="${esc(en.khoangCach)}" placeholder="VD: 10.5 hoặc >15" /></div>
            <div><label>Giờ đo</label><input type="text" data-k="gioDo" value="${esc(en.gioDo)}" /></div>
            <div><label>Phụ tải (A)</label><input type="text" data-k="phuTai" value="${esc(en.phuTai)}" /></div>
            <div><label>Kiến nghị xử lý</label><input type="text" data-k="kienNghi" value="${esc(en.kienNghi)}" placeholder="Nếu < 8m..." /></div>
          </div>`;
      } else {
        fieldsHtml = `
          <div class="form-grid-3">
            <div><label>Vị trí trụ</label><input type="text" data-k="viTriTru" value="${esc(en.viTriTru)}" /></div>
            <div><label>Tia 1 / R1 (Ω) <span class="req">*</span></label><input type="text" data-k="r1" value="${esc(en.r1)}" placeholder="VD: 2.4" /></div>
            <div><label>Tia 2 / R2 (Ω)</label><input type="text" data-k="r2" value="${esc(en.r2)}" placeholder="VD: 1.8" /></div>
            <div><label>Tia 3 / Tia 4 (Ω)</label><div style="display:flex;gap:4px;"><input type="text" data-k="r3" value="${esc(en.r3)}" placeholder="Tia 3" /><input type="text" data-k="r4" value="${esc(en.r4)}" placeholder="Tia 4" /></div></div>
            <div><label>Loại đất / ρ đất (Ω.m)</label><div style="display:flex;gap:4px;"><select data-k="loaiDat"><option ${en.loaiDat === 'Đất cứng' ? 'selected' : ''}>Đất cứng</option><option ${en.loaiDat === 'Đất ruộng' ? 'selected' : ''}>Đất ruộng</option><option ${en.loaiDat === 'Đất mềm' ? 'selected' : ''}>Đất mềm</option><option ${en.loaiDat === 'Đất cát' ? 'selected' : ''}>Đất cát</option></select><input type="text" data-k="dienTroSuat" value="${esc(en.dienTroSuat)}" placeholder="ρ (khi >10Ω)" style="width:92px;" /></div></div>
            <div><label>Đề xuất xử lý</label><input type="text" data-k="deXuat" value="${esc(en.deXuat)}" placeholder="Đóng cọc bổ sung..." /></div>
          </div>
          <label class="checkbox-row" style="margin-top:6px;"><input type="checkbox" data-k="ganTram2km" ${en.ganTram2km ? 'checked' : ''} /><span>Trụ nằm trong đoạn ≤ 2km gần trạm (Điều 29: > 10Ω xử lý ngay)</span></label>`;
      }

      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
          <span style="font-size:12px;font-weight:800;color:var(--navy);">#${idx + 1}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge ${b.cls} sp-row-badge">${esc(b.text)}</span>
            ${currentEntries.length > 1 ? `<button type="button" class="btn btn-danger-soft btn-sm sp-del-row">✕</button>` : ''}
          </div>
        </div>
        ${fieldsHtml}
      `;

      box.querySelectorAll('[data-k]').forEach((inp) => {
        const evt = inp.tagName === 'SELECT' || inp.type === 'checkbox' ? 'change' : 'input';
        inp.addEventListener(evt, () => {
          en[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value;
          const nb = evaluateEntryBadge(en);
          const badgeEl = box.querySelector('.sp-row-badge');
          badgeEl.className = `badge ${nb.cls} sp-row-badge`;
          badgeEl.textContent = nb.text;
        });
      });
      const delBtn = box.querySelector('.sp-del-row');
      if (delBtn) delBtn.addEventListener('click', () => {
        currentEntries = currentEntries.filter((x) => x.id !== en.id);
        renderEntries();
      });

      wrap.appendChild(box);
    });
  }

  function renderSpecFeed() {
    const feedEl = container.querySelector('#spFeedList');
    if (!feedEl) return;
    const pFilter = container.querySelector('#spFilterPeriod')?.value || '';
    const q = (container.querySelector('#spSearchFeed')?.value || '').trim().toLowerCase();
    const list = (allSpecReports[activeType] || []).filter((r) => {
      if (pFilter && r.period !== pFilter) return false;
      if (!q) return true;
      return `${r.maPhieu} ${r.maSheet} ${r.tenDuongDay} ${r.nhomKiemTra} ${r.nhanSu}`.toLowerCase().includes(q);
    });

    container.querySelector('#spFeedCount').textContent = `${list.length} hồ sơ`;
    feedEl.innerHTML = '';
    if (!list.length) {
      feedEl.innerHTML = `<div class="empty-state">Chưa có hồ sơ <b>${SPECIALIZED_META[activeType].shortName}</b> nào trong kỳ lọc. Hãy nhập phiếu đầu tiên bên trái!</div>`;
      return;
    }

    list.forEach((rep) => {
      const card = document.createElement('article');
      card.className = 'record-card';
      const imgs = Array.isArray(rep.images) ? rep.images : [];
      const stCls = rep.trangThaiDuyet === 'Đã duyệt hoàn tất' ? 'b-green' : 'b-amber';
      const entriesPreview = (rep.entries || []).slice(0, 4).map((e) => {
        if (activeType === 'nhiet_do') {
          const dt = (!isNaN(parseFloat(e.tDiemDo)) && !isNaN(parseFloat(e.tDayDan))) ? (Math.round((parseFloat(e.tDiemDo) - parseFloat(e.tDayDan)) * 10) / 10) : '?';
          return `• <b>${esc(e.viTriDo)}</b> — ${esc(e.tenDiemDo)}: ${esc(e.tDiemDo)}°C / dây ${esc(e.tDayDan)}°C (<b>ΔT=${dt}°C</b>)`;
        }
        if (activeType === 'pha_dat') return `• <b>${esc(e.khoangTru)}</b> (${esc(e.viTriDiaChi)}): <b>${esc(e.khoangCach)} m</b> • Phụ tải ${esc(e.phuTai)}A`;
        if (activeType === 'dien_tro') return `• <b>${esc(e.viTriTru)}</b>: R1=${esc(e.r1)}Ω${e.r2 ? `, R2=${esc(e.r2)}Ω` : ''} (${esc(e.loaiDat)})`;
        return `• <b>${esc(e.khoangTru)}</b>: Phóng điện=${esc(e.phongDien)}, Lèo=${esc(e.kqLeo)}${e.batThuongKhac ? ` | ${esc(e.batThuongKhac)}` : ''}`;
      }).join('<br/>');

      card.innerHTML = `
        <div class="record-top">
          <span class="rec-id">${esc(rep.maPhieu)}</span>
          <div class="badges">
            <span class="badge b-blue">${esc(rep.period)}</span>
            <span class="badge b-cat">${esc(rep.nhomKiemTra)}</span>
            <span class="badge ${rep.alertCount > 0 ? 'b-red' : 'b-green'}">${rep.alertCount > 0 ? `${rep.alertCount} cảnh báo` : `${rep.rowCount || (rep.entries || []).length} dòng đạt`}</span>
            <span class="badge ${stCls}">${esc(rep.trangThaiDuyet || 'Chờ Tổ trưởng duyệt')}</span>
          </div>
        </div>
        <div class="rec-title">[${esc(rep.maSheet)}] ${esc(rep.tenDuongDay)}</div>
        <div class="rec-meta">
          <span>📅 ${esc(rep.ngayKiemTra)}</span>
          <span>👷 ${esc(rep.nhanSu)}</span>
          <span>📊 ${(rep.entries || []).length} điểm đo</span>
        </div>
        <div class="rec-body" style="font-size:12px;">${entriesPreview}${(rep.entries || []).length > 4 ? `<br/><i>...và ${(rep.entries || []).length - 4} dòng khác</i>` : ''}</div>
        ${imgs.length ? `<div class="rec-thumbs">${imgs.map((im, i) => `
          <div class="rec-thumb" data-p="${esc(im.previewUrl || im.url)}" data-d="${esc(im.url)}" data-c="${esc(rep.maPhieu + ' #' + (i + 1))}">
            <img src="${esc(im.thumbUrl || im.previewUrl || im.url)}" loading="lazy" />
          </div>`).join('')}</div>` : ''}
        ${renderSpecSignStrip(rep)}
        <div class="rec-footer">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-success btn-sm sp-exp-xlsx">📥 Excel Chuẩn (.xlsx)</button>
            <button type="button" class="btn btn-primary btn-sm sp-exp-pdf">🖨️ In / PDF Chuẩn</button>
            ${rep.folderUrl ? `<a class="btn btn-outline btn-sm" href="${esc(rep.folderUrl)}" target="_blank">📁 Drive</a>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm sp-sign-worker">✍️ Ký thành viên</button>
            <button type="button" class="btn btn-outline btn-sm sp-sign-tt">✍️ Ký Tổ trưởng</button>
            <button type="button" class="btn btn-primary btn-sm sp-sign-ld">✍️ Ký Lãnh đạo Đội</button>
          </div>
        </div>
      `;

      card.querySelectorAll('.rec-thumb').forEach((th) => th.addEventListener('click', () => openLightbox(th.dataset.p, th.dataset.d, th.dataset.c)));
      card.querySelector('.sp-exp-xlsx').addEventListener('click', () => {
        exportSpecializedExcel([rep], activeType, `${rep.maSheet}_${rep.period}`);
        showToast(`Đã xuất Excel chuẩn <b>${SPECIALIZED_META[activeType].shortName}</b>!`, 'success');
      });
      card.querySelector('.sp-exp-pdf').addEventListener('click', () => openSpecializedPrintModal(rep, activeType));

      async function performSpecSign(roleType, ev) {
        const labelMap = { worker: 'ký xác nhận thành viên', toTruong: 'ký duyệt Tổ trưởng', lanhDao: 'ký duyệt Lãnh đạo Đội' };
        const actor = requireAuthorizedUser(labelMap[roleType]);
        if (!actor) return;
        if (roleType === 'toTruong' && actor.role !== 'TO_TRUONG' && actor.role !== 'LANH_DAO') {
          showToast('Chỉ tài khoản Tổ trưởng / CBKT hoặc Lãnh đạo Đội mới được ký mục Tổ trưởng.', 'error', 5000);
          return;
        }
        if (roleType === 'lanhDao' && actor.role !== 'LANH_DAO') {
          showToast('Chỉ tài khoản Lãnh đạo Đội mới được ký duyệt mục Lãnh đạo Đội.', 'error', 5000);
          return;
        }
        const btn = ev.currentTarget;
        const origTxt = btn.textContent;
        btn.disabled = true; btn.textContent = '⏳ Đang ký...';
        try {
          const vaiTroKy = roleType === 'worker' ? 'Thành viên KT/Đo' : (roleType === 'toTruong' ? 'Tổ trưởng' : 'Lãnh đạo Đội');
          const signRec = buildSignatureRecord(actor, {
            reportType: SPECIALIZED_META[activeType].shortName,
            maPhieu: rep.maPhieu,
            vaiTroKy
          });
          const nextSigs = { ...(rep.signatures || {}), workers: { ...((rep.signatures && rep.signatures.workers) || {}) } };
          let nextStatus = rep.trangThaiDuyet || 'Chờ Tổ trưởng duyệt';
          if (roleType === 'worker') {
            nextSigs.workers[actor.msnv || actor.name] = signRec;
          } else if (roleType === 'toTruong') {
            nextSigs.toTruong = signRec;
            nextStatus = 'Chờ Lãnh đạo Đội duyệt';
          } else {
            nextSigs.lanhDao = signRec;
            nextStatus = 'Đã duyệt hoàn tất';
          }
          await update(ref(db, `field_intake/meta/specialized_reports/${activeType}/${rep.maPhieu}`), {
            signatures: nextSigs,
            trangThaiDuyet: nextStatus,
            approvedBy: `${actor.name} (${actor.chucVu})`
          });
          if (roleType !== 'worker') {
            await fetch(config.GAS_WEBAPP_URL, {
              method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ action: 'approveSpecialized', apiToken: config.API_SECRET_TOKEN, actorEmail: actor.email, reportType: activeType, maPhieu: rep.maPhieu, trangThaiDuyet: nextStatus })
            }).catch(() => {});
          }
          await recordSignAuditLog({
            db, config, actor, signRec,
            reportType: SPECIALIZED_META[activeType].shortName,
            maPhieu: rep.maPhieu,
            tuyenDuongDay: rep.tenDuongDay || '',
            kyBaoCao: rep.period || ''
          });
          showToast(`✍️ <b>${esc(actor.name)}</b> đã ký ${esc(vaiTroKy)} hồ sơ <b>${esc(rep.maPhieu)}</b>!`, 'success', 5000);
        } catch (err) {
          showToast(`Lỗi ký duyệt: ${esc(err.message)}`, 'error', 6000);
        } finally {
          btn.disabled = false; btn.textContent = origTxt;
        }
      }

      card.querySelector('.sp-sign-worker').addEventListener('click', (ev) => performSpecSign('worker', ev));
      card.querySelector('.sp-sign-tt').addEventListener('click', (ev) => performSpecSign('toTruong', ev));
      card.querySelector('.sp-sign-ld').addEventListener('click', (ev) => performSpecSign('lanhDao', ev));

      feedEl.appendChild(card);
    });
  }

  function bindShellEvents() {
    container.querySelector('#spNhom').addEventListener('change', populateRoutes);
    container.querySelector('#spTuyen').addEventListener('change', onRouteChange);
    container.querySelector('#spFilterPeriod').addEventListener('change', renderSpecFeed);
    container.querySelector('#spSearchFeed').addEventListener('input', renderSpecFeed);

    container.querySelector('#spBtnAddRow')?.addEventListener('click', () => {
      const p = container.querySelector('#spQuickPoleSel').value;
      const preset = activeType === 'ktd_dem' ? { khoangTru: p ? `Trụ ${p}` : '' }
        : activeType === 'nhiet_do' ? { viTriDo: p ? `Trụ ${p}` : '' }
        : activeType === 'dien_tro' ? { viTriTru: p ? `Trụ ${p}` : '' }
        : { khoangTru: p };
      currentEntries.push(makeDefaultEntry(activeType, preset));
      renderEntries();
    });

    container.querySelector('#spBtnAdd6Pts')?.addEventListener('click', () => {
      const p = container.querySelector('#spQuickPoleSel').value || '1';
      const pts = ['Mối nối khóa néo 1A', 'Mối nối khóa néo 2A', 'Mối nối khóa néo 1B', 'Mối nối khóa néo 2B', 'Mối nối khóa néo 1C', 'Mối nối khóa néo 2C'];
      if (currentEntries.length === 1 && !currentEntries[0].tDiemDo) currentEntries = [];
      pts.forEach((pt) => currentEntries.push(makeDefaultEntry('nhiet_do', { viTriDo: `Trụ ${p}`, tenDiemDo: pt })));
      renderEntries();
      showToast(`Đã thêm nhanh 6 điểm đo khóa néo (1A..2C) cho Trụ ${esc(p)}!`, 'success');
    });

    container.querySelector('#spBtnLoadSpans')?.addEventListener('click', () => {
      const poles = getRoutePoles().slice(0, 6);
      if (poles.length < 2) return;
      currentEntries = [];
      for (let i = 0; i < poles.length - 1; i++) {
        currentEntries.push(makeDefaultEntry('pha_dat', { khoangTru: `${poles[i][0]} - ${poles[i + 1][0]}` }));
      }
      renderEntries();
    });

    container.querySelector('#spBtnLoadNight')?.addEventListener('click', () => {
      const poles = getRoutePoles().slice(0, 5);
      if (!poles.length) return;
      currentEntries = poles.map((p) => makeDefaultEntry('ktd_dem', { khoangTru: `Trụ ${p[0]}` }));
      renderEntries();
    });

    container.querySelector('#spBtnLoadPoles')?.addEventListener('click', () => {
      const poles = getRoutePoles().slice(0, 5);
      if (!poles.length) return;
      currentEntries = poles.map((p) => makeDefaultEntry('dien_tro', { viTriTru: `Trụ ${p[0]}` }));
      renderEntries();
    });

    // Photos
    const drop = container.querySelector('#spDropzone');
    const finp = container.querySelector('#spFileInput');
    drop.addEventListener('click', () => finp.click());
    finp.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
      for (const f of files.slice(0, 8 - pendingImages.length)) {
        pendingImages.push(await compressImageFile(f, { watermark: true, label: `${SPECIALIZED_META[activeType].shortName} | ${selectedRoute?.sheet || ''}` }));
      }
      e.target.value = '';
      renderSpecPreviews();
    });

    // Batch export
    container.querySelector('#spBtnExportBatch').addEventListener('click', () => {
      const pFilter = container.querySelector('#spFilterPeriod').value;
      const list = (allSpecReports[activeType] || []).filter((r) => !pFilter || r.period === pFilter);
      if (!list.length) { showToast('Chưa có hồ sơ nào trong kỳ để xuất Excel.', 'error'); return; }
      exportSpecializedExcel(list, activeType, `DoiQLLD2_${pFilter || 'ALL'}`);
      showToast(`Đã xuất Workbook ${SPECIALIZED_META[activeType].shortName} (${list.length} sheet)!`, 'success');
    });

    // Submit form
    container.querySelector('#spForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const actor = requireAuthorizedUser(`lưu phiếu ${SPECIALIZED_META[activeType].shortName}`);
      if (!actor) return;
      if (!selectedRoute || !currentEntries.length) return;
      const btn = container.querySelector('#spBtnSubmit');
      const pBox = container.querySelector('#spProgressBox');
      const pTxt = container.querySelector('#spProgressText');
      const pFill = container.querySelector('#spProgressFill');
      btn.disabled = true; pBox.classList.add('show'); pTxt.textContent = 'Đang lưu dữ liệu phiếu...'; pFill.style.width = '55%';

      const period = container.querySelector('#spPeriod').value;
      const ngayKT = formatIsoToVn(container.querySelector('#spNgay').value);
      const nhanSu = container.querySelector('#spNhanSu').value.trim();

      const payload = {
        action: 'submitSpecialized',
        apiToken: config.API_SECRET_TOKEN,
        actorEmail: actor.email,
        reportType: activeType,
        period,
        ngayKiemTra: ngayKT,
        nhomKiemTra: selectedRoute.team,
        maTuyenKtdk: selectedRoute.id,
        maSheet: selectedRoute.sheet,
        capDienAp: selectedRoute.voltage,
        tenDuongDay: selectedRoute.lineMain,
        duongDayChungTru: selectedRoute.lineShared,
        nhanSu,
        thietBiDo: container.querySelector('#spThietBi')?.value || '',
        thoiTiet: container.querySelector('#spThoiTiet')?.value || '',
        iDinhMuc: container.querySelector('#spIDm')?.value || '',
        iChoPhep: container.querySelector('#spICp')?.value || '',
        iTaiLucKT: container.querySelector('#spITai')?.value || '',
        diemLuuY: container.querySelector('#spLuuY')?.value || '',
        entries: currentEntries,
        images: pendingImages.map((im) => ({ name: im.name, mimeType: im.mimeType, base64: im.base64 }))
      };

      try {
        const res = await fetch(config.GAS_WEBAPP_URL, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        const r = await res.json();
        if (!r.ok) throw new Error(r.error || 'Apps Script error');

        pTxt.textContent = 'Đang đồng bộ hệ thống...'; pFill.style.width = '88%';
        const creatorSign = buildSignatureRecord(actor, {
          reportType: SPECIALIZED_META[activeType].shortName,
          maPhieu: r.maPhieu,
          vaiTroKy: 'Người lập phiếu'
        });
        const fbObj = {
          ...payload,
          apiToken: undefined,
          action: undefined,
          maPhieu: r.maPhieu,
          timestamp: r.timestamp,
          rowCount: r.rowCount,
          alertCount: r.alertCount || 0,
          folderUrl: r.folderUrl || '',
          images: r.images || [],
          signatures: { workers: { [actor.msnv || actor.name]: creatorSign } },
          trangThaiDuyet: r.trangThaiDuyet || 'Chờ Tổ trưởng duyệt',
          createdAtMs: Date.now(),
          submittedBy: getCurrentUser()?.email || ''
        };
        delete fbObj.apiToken; delete fbObj.action;
        await set(ref(db, `field_intake/meta/specialized_reports/${activeType}/${r.maPhieu}`), fbObj);
        await recordSignAuditLog({
          db, config, actor, signRec: creatorSign,
          reportType: SPECIALIZED_META[activeType].shortName,
          maPhieu: r.maPhieu,
          tuyenDuongDay: selectedRoute.lineMain || '',
          kyBaoCao: period
        });

        pTxt.textContent = `✅ Đã lưu ${r.maPhieu} (${r.rowCount} dòng đo)!`; pFill.style.width = '100%';
        showToast(`Lưu thành công <b>${esc(r.maPhieu)}</b> (${r.rowCount} dòng đo, ${r.alertCount || 0} cảnh báo)!`, 'success', 6000);
        pendingImages = []; renderSpecPreviews();
        currentEntries = [makeDefaultEntry(activeType)]; renderEntries();
        setTimeout(() => pBox.classList.remove('show'), 1600);
      } catch (err) {
        pBox.classList.remove('show');
        showToast(`Lỗi lưu phiếu: ${esc(err.message)}`, 'error', 7000);
      } finally { btn.disabled = false; }
    });
  }

  function renderSpecPreviews() {
    container.querySelector('#spImgCnt').textContent = `${pendingImages.length} ảnh`;
    const g = container.querySelector('#spPrevGrid');
    g.innerHTML = '';
    pendingImages.forEach((im) => {
      const d = document.createElement('div');
      d.className = 'preview-item';
      d.innerHTML = `<img src="${im.base64}" /><div class="preview-meta">${im.sizeKB}KB</div><button type="button" class="preview-del">×</button>`;
      d.querySelector('.preview-del').addEventListener('click', () => { pendingImages = pendingImages.filter((x) => x.id !== im.id); renderSpecPreviews(); });
      g.appendChild(d);
    });
  }

  return {
    switchType(type) {
      activeType = type;
      pendingImages = [];
      renderShell();
      const prof = getAuthorizedProfile?.();
      if (prof && KTDK_TEAMS.includes(prof.nhom)) {
        const sel = container.querySelector('#spNhom');
        if (sel) { sel.value = prof.nhom; populateRoutes(); }
      }
    }
  };
}

/* ============================================================================
 * OFFICIAL EXCEL (.xlsx) & IN-PAGE PRINT/PDF EXPORTERS FOR ALL 4 TYPES
 * ============================================================================ */
function buildSpecializedSheet(rep, type) {
  const XLSX = window.XLSX;
  const rows = [];
  const entries = rep.entries || [];

  rows.push(['CÔNG TY LƯỚI ĐIỆN CAO THẾ', '', '', '', '', '', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM']);
  rows.push(['THÀNH PHỐ HỒ CHÍ MINH', '', '', '', '', '', 'Độc lập - Tự do - Hạnh phúc']);
  rows.push(['ĐỘI QUẢN LÝ LƯỚI ĐIỆN 2', '', '', '', '', '', `TP HCM, ngày ${rep.ngayKiemTra || ''}`]);
  rows.push(['']);

  if (type === 'ktd_dem') {
    rows.push([`BIÊN BẢN KIỂM TRA ĐỊNH KỲ ĐÊM ${rep.period || ''}`]);
    rows.push([`TÊN ĐƯỜNG DÂY ${rep.capDienAp || '110KV'}: ${rep.tenDuongDay || ''}`]);
    rows.push([`DÒNG ĐIỆN ĐỊNH MỨC: ${rep.iDinhMuc || ''} A | DÒNG ĐIỆN TẢI LÚC KT: ${rep.iTaiLucKT || ''} A`]);
    rows.push([`I. Các điểm cần lưu ý: ${rep.diemLuuY || ''}`]);
    rows.push(['STT', 'KHOẢNG TRỤ', 'PHÓNG ĐIỆN BẤT THƯỜNG', 'SL MỐI NỐI LÈO', 'SL MỐI NỐI LỰC', 'SL SỬA CHỮA DÂY', 'TIẾP ĐỊA ĐẦU TRỤ/XÀ', 'LÈO COSSE', 'LÈO PG CLAMP', 'KQ TIẾP XÚC LÈO', 'SL ĐÈN BÁO KHÔNG', 'KQ ĐÈN BÁO KHÔNG', 'BẤT THƯỜNG KHÁC', 'GHI CHÚ']);
    entries.forEach((e, i) => rows.push([i + 1, e.khoangTru, e.phongDien, e.slNoiLeo, e.slNoiLuc, e.slSuaDay, e.tiepDiaDauTru, e.leoCosse, e.leoPgClamp, e.kqLeo, e.slDenBaoKhong, e.kqDen, e.batThuongKhac, e.ghiChu]));
  } else if (type === 'nhiet_do') {
    rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Mẫu 10']);
    rows.push(['BÁO CÁO KIỂM TRA NHIỆT ĐỘ']);
    rows.push([`ĐƯỜNG DÂY ${rep.capDienAp || '110KV'}: ${rep.tenDuongDay || ''}`]);
    rows.push([`Ngày đo: ${rep.ngayKiemTra || ''} | Thiết bị đo: ${rep.thietBiDo || 'FLIR'} | I_đm: ${rep.iDinhMuc || ''} A | I_cp: ${rep.iChoPhep || ''} A`]);
    rows.push(['STT', 'Vị trí đo', 'I tải (A)', 'Thời điểm đo', 'Tên điểm đo', 'Loại tiếp xúc', 'Màu sắc tiếp xúc', 'T Điểm đo (°C)', 'T Dây dẫn (°C)', 'T Môi trường (°C)', 'ΔT (°C)', 'Kết luận (Điều 28)', 'Lần đo trước (TG)', 'Lần đo trước (ΔT)', 'Ghi chú']);
    entries.forEach((e, i) => {
      const td = parseFloat(e.tDiemDo), tday = parseFloat(e.tDayDan);
      const dt = (!isNaN(td) && !isNaN(tday)) ? Math.round((td - tday) * 10) / 10 : '';
      const kl = dt === '' ? '' : (dt >= 15 ? 'Quá nhiệt nghiêm trọng' : (dt >= 5 ? 'Theo dõi (Điều 28)' : 'Bình thường'));
      rows.push([i + 1, e.viTriDo, e.iTai, e.thoiDiemDo, e.tenDiemDo, e.loaiTiepXuc, e.mauSac, e.tDiemDo, e.tDayDan, e.tMoiTruong, dt, kl, e.lanTruocTG, e.lanTruocDeltaT, e.ghiChu]);
    });
    rows.push([''], ['* Ghi chú: Đánh giá theo Điều 28 "Quy trình vận hành sửa chữa đường dây trên không điện áp 110, 220kV".']);
  } else if (type === 'pha_dat') {
    rows.push(['', '', '', '', '', '', '', 'Mẫu 9']);
    rows.push([`BẢNG THỐNG KÊ KHOẢNG CÁCH PHA ĐẤT ĐƯỜNG DÂY ${rep.capDienAp || '110KV'} ${rep.tenDuongDay || ''}`]);
    rows.push(['STT', 'Khoảng trụ', 'Vị trí đo (địa chỉ)', 'Khoảng cách pha - đất (m)', 'Giờ đo', 'Ngày đo', 'Phụ tải (A)', 'Kiến nghị xử lý']);
    entries.forEach((e, i) => rows.push([i + 1, e.khoangTru, e.viTriDiaChi, e.khoangCach, e.gioDo, rep.ngayKiemTra, e.phuTai, e.kienNghi]));
    rows.push([''], ['Theo thông báo cuộc họp 4752/LĐCT-KT ngày 13/8/2012: 5 năm đo toàn tuyến; quá tải đo lại trong 3 ngày các vị trí điển hình (< 8m); thay đổi địa hình đo 03 khoảng cột; cải tạo đo lại trong 3 ngày.']);
  } else {
    rows.push(['', '', '', '', '', '', '', '', '', 'Mẫu 11']);
    rows.push(['BIÊN BẢN ĐO ĐIỆN TRỞ TIẾP ĐẤT']);
    rows.push([`ĐƯỜNG DÂY ${rep.capDienAp || '110KV'} ${rep.tenDuongDay || ''}`]);
    rows.push([`Ngày đo: ${rep.ngayKiemTra || ''} | Thiết bị đo: ${rep.thietBiDo || 'KYORITSU MODEL 4200'} | Thời tiết: ${rep.thoiTiet || 'Trời nắng'}`]);
    rows.push(['STT', 'Vị trí trụ', 'Tia 1 / R1 (Ω)', 'Tia 2 / R2 (Ω)', 'Tia 3 (Ω)', 'Tia 4 (Ω)', 'Điện trở suất đất (Ω.m)', 'Thời gian đo', 'Loại đất', 'Đề xuất giải pháp xử lý', 'Ghi chú']);
    entries.forEach((e, i) => rows.push([i + 1, e.viTriTru, e.r1, e.r2, e.r3, e.r4, e.dienTroSuat, e.thoiGianDo, e.loaiDat, e.deXuat, e.ghiChu]));
    rows.push([''], ['* Ghi chú: Chỉ đo điện trở suất đất khi R > 10Ω. Đoạn trụ đến trạm ~2km có R > 10Ω phải xử lý ngay theo Điều 29 QTVH ĐDK 110, 220kV.']);
  }

  rows.push([''], [`Nhóm thực hiện: ${rep.nhanSu || ''}`, '', '', 'Tổ trưởng Tổ Đường Dây: TRẦN NGỌC LÂM', '', '', 'Lãnh đạo Đội QLLĐ 2: TRẦN CÔNG ĐẸP']);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = Array.from({ length: 15 }, () => ({ wch: 16 }));
  return ws;
}

function exportSpecializedExcel(reports, type, label) {
  const XLSX = window.XLSX;
  const wb = XLSX.utils.book_new();
  const used = new Set();
  reports.forEach((rep) => {
    let nm = String(rep.maSheet || rep.maPhieu).replace(/[\\/?*[\]:]/g, '-').substring(0, 31) || 'BC';
    let cand = nm, i = 2;
    while (used.has(cand)) cand = nm.substring(0, 28) + '_' + (i++);
    used.add(cand);
    XLSX.utils.book_append_sheet(wb, buildSpecializedSheet(rep, type), cand);
  });
  XLSX.writeFile(wb, `${type.toUpperCase()}_${String(label).replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`);
}

function renderSpecSignStrip(rep) {
  const sigs = rep.signatures || {};
  const workers = sigs.workers ? Object.values(sigs.workers) : [];
  const box = (label, rec) => {
    if (!rec) return `<div style="flex:1;min-width:130px;padding:6px 8px;border:1px dashed #cbd5e1;border-radius:8px;text-align:center;font-size:11px;color:#94a3b8;"><b>${label}</b><div style="margin-top:4px;">Chưa ký</div></div>`;
    const u = rec.signatureUrl ? resolveAbsoluteSigUrl(rec.signatureUrl) : '';
    return `<div style="flex:1;min-width:130px;padding:6px 8px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:8px;text-align:center;font-size:11px;color:#166534;">
      <b>${label}</b>
      ${u ? `<div style="margin:3px 0;"><img src="${esc(u)}" style="max-height:36px;max-width:120px;object-fit:contain;" /></div>` : ''}
      <div style="font-weight:700;">${esc(rec.name)}</div>
      <div style="font-size:10px;opacity:0.85;">${esc(rec.signedAt || '')}</div>
    </div>`;
  };
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;">
    ${box(`Nhóm KT/Đo (${workers.length})`, workers[0] || null)}
    ${box('Tổ trưởng', sigs.toTruong || null)}
    ${box('Lãnh đạo Đội', sigs.lanhDao || null)}
  </div>`;
}

function openSpecializedPrintModal(rep, type) {
  const meta = SPECIALIZED_META[type];
  const entries = rep.entries || [];
  let headCols = [], bodyRows = [], footerNote = '';

  if (type === 'ktd_dem') {
    headCols = ['STT', 'Khoảng trụ', 'Phóng điện', 'SL Nối lèo', 'SL Nối lực', 'Tiếp địa đầu trụ', 'KQ Tiếp xúc lèo', 'Đèn báo không', 'Bất thường khác', 'Ghi chú'];
    bodyRows = entries.map((e, i) => [i + 1, e.khoangTru, e.phongDien, e.slNoiLeo, e.slNoiLuc, e.tiepDiaDauTru, e.kqLeo, `${e.slDenBaoKhong || ''} ${e.kqDen || ''}`, e.batThuongKhac, e.ghiChu]);
  } else if (type === 'nhiet_do') {
    headCols = ['STT', 'Vị trí đo', 'I tải (A)', 'Thời điểm', 'Tên điểm đo', 'Loại tiếp xúc', 'T Điểm đo', 'T Dây dẫn', 'T MT', 'ΔT (°C)', 'Kết luận (Đ28)'];
    bodyRows = entries.map((e, i) => {
      const td = parseFloat(e.tDiemDo), tday = parseFloat(e.tDayDan);
      const dt = (!isNaN(td) && !isNaN(tday)) ? Math.round((td - tday) * 10) / 10 : '';
      const kl = dt === '' ? '' : (dt >= 15 ? 'Quá nhiệt KHẨN' : (dt >= 5 ? 'Theo dõi' : 'Bình thường'));
      return [i + 1, e.viTriDo, e.iTai, e.thoiDiemDo, e.tenDiemDo, e.loaiTiepXuc, e.tDiemDo, e.tDayDan, e.tMoiTruong, dt, kl];
    });
    footerNote = 'Đánh giá theo Điều 28 Quy trình vận hành sửa chữa đường dây trên không điện áp 110, 220kV.';
  } else if (type === 'pha_dat') {
    headCols = ['STT', 'Khoảng trụ', 'Vị trí đo (địa chỉ)', 'Khoảng cách (m)', 'Giờ đo', 'Ngày đo', 'Phụ tải (A)', 'Kiến nghị xử lý'];
    bodyRows = entries.map((e, i) => [i + 1, e.khoangTru, e.viTriDiaChi, e.khoangCach, e.gioDo, rep.ngayKiemTra, e.phuTai, e.kienNghi]);
    footerNote = 'Theo Thông báo 4752/LĐCT-KT ngày 13/8/2012: 5 năm đo toàn tuyến; khi quá tải đo lại trong 3 ngày các vị trí điển hình (< 8m).';
  } else {
    headCols = ['STT', 'Vị trí trụ', 'Tia 1 / R1 (Ω)', 'Tia 2 / R2 (Ω)', 'Tia 3 (Ω)', 'Tia 4 (Ω)', 'ρ đất (Ω.m)', 'Giờ đo', 'Loại đất', 'Đề xuất xử lý'];
    bodyRows = entries.map((e, i) => [i + 1, e.viTriTru, e.r1, e.r2, e.r3, e.r4, e.dienTroSuat, e.thoiGianDo, e.loaiDat, e.deXuat]);
    footerNote = 'Theo Điều 29 QTVH ĐDK 110, 220kV: Đo điện trở suất đất khi R > 10Ω; đoạn trụ đến trạm ~2km có R > 10Ω phải xử lý ngay.';
  }

  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><style>
    @page{size:A4 landscape;margin:10mm;}body{font-family:"Times New Roman",serif;font-size:11pt;padding:10px;color:#000;}
    table.hdr{width:100%;border-collapse:collapse;margin-bottom:8px;}table.hdr td{text-align:center;vertical-align:top;}
    h2{text-align:center;font-size:14pt;margin:6px 0;}
    table.dt{width:100%;border-collapse:collapse;font-size:10pt;margin-top:8px;}
    table.dt th,table.dt td{border:1px solid #000;padding:4px 6px;text-align:center;}table.dt th{background:#e2e8f0;}
    .signs{display:grid;grid-template-columns:1fr 1fr 1fr;text-align:center;margin-top:20px;page-break-inside:avoid;}
    .sname{margin-top:52px;font-weight:700;}
  </style></head><body>
    <table class="hdr"><tr><td style="width:45%">CÔNG TY LƯỚI ĐIỆN CAO THẾ TP.HCM<br/><b>ĐỘI QUẢN LÝ LƯỚI ĐIỆN 2</b></td><td style="width:55%"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br/><u>Độc lập - Tự do - Hạnh phúc</u><br/><i>TP HCM, ngày ${esc(rep.ngayKiemTra)}</i></td></tr></table>
    <h2>${esc(meta.title)} (${esc(rep.period)})</h2>
    <div><b>Đường dây:</b> ${esc(rep.tenDuongDay)} (${esc(rep.capDienAp || '110kV')}) • <b>Mã hồ sơ:</b> ${esc(rep.maPhieu)}</div>
    <table class="dt"><thead><tr>${headCols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${bodyRows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${footerNote ? `<p style="font-size:10pt;font-style:italic;margin-top:8px;">* Ghi chú: ${esc(footerNote)}</p>` : ''}
    <div class="signs">
      <div>
        <b>NHÓM KIỂM TRA / ĐO</b>
        ${(() => {
          const wList = rep.signatures?.workers ? Object.values(rep.signatures.workers) : [];
          if (wList.length) {
            return wList.map((w) => `<div style="margin-top:6px;">${renderPrintSignatureBox(w, w.name, { maxHeight: 48 })}</div>`).join('');
          }
          return renderPrintSignatureBox(null, rep.nhanSu || '', { maxHeight: 58 });
        })()}
      </div>
      <div>
        <b>TỔ TRƯỞNG TỔ ĐƯỜNG DÂY</b>
        ${renderPrintSignatureBox(rep.signatures?.toTruong, 'TRẦN NGỌC LÂM', { maxHeight: 64 })}
      </div>
      <div>
        <b>LÃNH ĐẠO ĐỘI QLLĐ 2</b>
        ${renderPrintSignatureBox(rep.signatures?.lanhDao, 'TRẦN CÔNG ĐẸP', { maxHeight: 64 })}
      </div>
    </div>
  </body></html>`;

  let modal = document.getElementById('ktdkPrintModal');
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'ktdkPrintModal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(15,23,42,0.88);display:flex;flex-direction:column;padding:14px;';
  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px 10px 0 0;">
      <div style="font-size:13.5px;font-weight:700;">🖨️ Xem trước ${esc(meta.title)} — ${esc(rep.maPhieu)}</div>
      <div style="display:flex;gap:8px;">
        <button type="button" id="spMPrint" style="padding:7px 14px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">🖨️ In / Lưu PDF</button>
        <button type="button" id="spMClose" style="padding:7px 12px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">✕ Đóng</button>
      </div>
    </div>
    <iframe id="spMFrame" style="flex:1;width:100%;border:none;background:#fff;border-radius:0 0 10px 10px;"></iframe>`;
  document.body.appendChild(modal);
  const f = modal.querySelector('#spMFrame');
  f.srcdoc = html;
  modal.querySelector('#spMPrint').addEventListener('click', () => { f.contentWindow?.focus(); f.contentWindow?.print(); });
  modal.querySelector('#spMClose').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}
