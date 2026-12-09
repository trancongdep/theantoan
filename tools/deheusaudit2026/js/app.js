/**
 * app.js — Điều khiển giao diện Thẩm định Ảnh An toàn Điện De Heus 2026
 */
(function () {
  let allRecords = [];
  let filtered = [];
  let currentIndex = 0;

  // Image viewer state
  let zoom = 1;
  let rotation = 0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };

  // Leaflet map
  let map = null;
  let marker = null;

  const el = id => document.getElementById(id);

  function initMap() {
    map = L.map('miniMap').setView([12.6667, 108.05], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(map);
  }

  function updateMap(gpsStr) {
    if (!map) return;
    const m = String(gpsStr || '').match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (!m) return;
    const lat = parseFloat(m[1]);
    const lng = parseFloat(m[2]);
    map.setView([lat, lng], 16);
    if (marker) map.removeLayer(marker);
    marker = L.marker([lat, lng]).addTo(map);
  }

  function applyImageTransform() {
    const img = el('auditImage');
    img.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom}) rotate(${rotation}deg)`;
  }

  function resetView() {
    zoom = 1;
    rotation = 0;
    panX = 0;
    panY = 0;
    applyImageTransform();
  }

  function renderDictChips(groupKey) {
    const grp = window.LEGAL_DICT[groupKey];
    const box = el('dictChips');
    box.innerHTML = '';
    if (!grp) return;

    grp.items.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = '+ ' + item;
      btn.onclick = () => {
        const target = el(grp.targetField);
        const cur = target.value.trim();
        if (!cur.includes(item)) {
          target.value = cur ? cur + '; ' + item : item;
        }
        checkDeprecated();
      };
      box.appendChild(btn);
    });
  }

  function checkDeprecated() {
    const combined = [
      el('fDiemSang').value,
      el('fGhiNhan').value,
      el('fVBPL').value,
      el('fQCVN').value,
      el('fTCVN').value,
      el('fDeHeus').value,
      el('fCheTai').value,
      el('fBienPhap').value
    ].join('\n');

    const hits = window.scanDeprecatedCitations(combined);
    const alertBox = el('deprecatedAlert');
    if (hits.length) {
      el('deprecatedList').textContent = hits.join(' | ');
      alertBox.classList.remove('hidden');
    } else {
      alertBox.classList.add('hidden');
    }
  }

  function applyFilters() {
    const coSo = el('filterCoSo').value;
    const q = el('filterPhanKhu').value.trim().toLowerCase();
    const xepLoai = el('filterXepLoai').value;
    const trangThai = el('filterTrangThai').value;

    filtered = allRecords.filter(r => {
      if (coSo && r.Co_So !== coSo) return false;
      if (xepLoai && r.Xep_Loai !== xepLoai) return false;
      if (trangThai && r.Trang_Thai_Duyet !== trangThai) return false;
      if (q) {
        const hay = `${r.Phan_Khu_Vi_Tri} ${r.Ten_Anh} ${r.Ma_Ghi_Nhan} ${r.Thu_Muc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    currentIndex = 0;
    renderCurrent();
  }

  async function renderCurrent() {
    el('recordCounter').textContent = filtered.length ? `${currentIndex + 1} / ${filtered.length}` : '0 / 0';
    el('lockBanner').classList.add('hidden');

    if (!filtered.length) {
      el('auditImage').src = '';
      el('imagePlaceholder').classList.remove('hidden');
      return;
    }

    const rec = filtered[currentIndex];
    resetView();

    el('metaMa').textContent = rec.Ma_Ghi_Nhan || '—';
    el('metaCoSo').textContent = rec.Co_So || '—';
    el('metaThuMuc').textContent = rec.Thu_Muc || '—';
    el('metaTime').textContent = rec.Thoi_Gian_Chup || '—';
    el('linkOpenDrive').href = rec.Link_Xem_Anh || `https://drive.google.com/file/d/${rec.Drive_File_ID}/view`;

    const img = el('auditImage');
    el('imagePlaceholder').classList.add('hidden');
    img.src = `https://lh3.googleusercontent.com/d/${rec.Drive_File_ID}=s1200`;

    el('fNhomGhepAnh').value = rec.Nhom_Ghep_Anh || '';
    el('fToaDoGPS').value = rec.Toa_Do_GPS || '';
    el('fPhanKhu').value = rec.Phan_Khu_Vi_Tri || '';
    el('fPhanQuyen').value = rec.Phan_Quyen_Trach_Nhiem || 'Vận hành Cơ sở';
    el('fXepLoai').value = rec.Xep_Loai || 'P1';
    el('fHienThiDocx').checked = rec.Hien_Thi_Trong_Docx !== 'KHONG';
    el('fViPhamPPE').checked = rec.Xep_Loai === 'Loại bỏ PPE';
    el('fTrangThai').value = rec.Trang_Thai_Duyet || 'Chờ thẩm định';
    el('fChuThich').value = rec.Chu_Thich_Anh_Docx || '';
    el('fDiemSang').value = rec.Diem_Sang_An_Toan || '';
    el('fGhiNhan').value = rec.Ghi_Nhan_Mat_An_Toan || '';
    el('fVBPL').value = rec.Trich_Dan_VBPL || '';
    el('fQCVN').value = rec.Trich_Dan_QCVN || '';
    el('fTCVN').value = rec.Trich_Dan_TCVN_Quoc_Te || '';
    el('fDeHeus').value = rec.Trich_Dan_Tieu_Chuan_De_Heus || '';
    el('fCheTai').value = rec.Che_Tai_VPHC_Hinh_Su || '';
    el('fBienPhap').value = rec.Bien_Phap_Khac_Phuc || '';

    updateMap(rec.Toa_Do_GPS);
    checkDeprecated();

    // Khóa phiên làm việc trên Firebase RTDB
    await window.FirebaseService.acquireLock(rec.Ma_Ghi_Nhan || rec.Drive_File_ID, ownerEmail => {
      el('lockBanner').textContent = `🔒 Đang được hiệu chỉnh bởi: ${ownerEmail}`;
      el('lockBanner').classList.remove('hidden');
    });
  }

  async function loadRecords() {
    el('saveStatus').textContent = 'Đang tải dữ liệu từ Google Sheet...';
    try {
      const res = await window.ApiClient.listRecords('');
      if (res.ok) {
        allRecords = res.records || [];
        el('saveStatus').textContent = `Đã nạp ${allRecords.length} bản ghi.`;
        applyFilters();
      } else {
        el('saveStatus').textContent = 'Lỗi: ' + (res.error || 'Không tải được');
      }
    } catch (e) {
      el('saveStatus').textContent = e.message;
    }
  }

  function bindEvents() {
    // Auth
    el('btnLogin').onclick = () => window.FirebaseService.signInWithGoogle();
    el('btnLogout').onclick = () => window.FirebaseService.signOut();

    // Filters
    ['filterCoSo', 'filterXepLoai', 'filterTrangThai'].forEach(id => el(id).onchange = applyFilters);
    el('filterPhanKhu').oninput = applyFilters;

    // Navigation
    el('btnPrev').onclick = () => { if (currentIndex > 0) { currentIndex--; renderCurrent(); } };
    el('btnNext').onclick = () => { if (currentIndex < filtered.length - 1) { currentIndex++; renderCurrent(); } };

    // Viewer controls
    el('btnZoomIn').onclick = () => { zoom = Math.min(5, zoom + 0.25); applyImageTransform(); };
    el('btnZoomOut').onclick = () => { zoom = Math.max(0.5, zoom - 0.25); applyImageTransform(); };
    el('btnRotateLeft').onclick = () => { rotation -= 90; applyImageTransform(); };
    el('btnRotateRight').onclick = () => { rotation += 90; applyImageTransform(); };
    el('btnResetView').onclick = resetView;

    const stage = el('imageStage');
    stage.onmousedown = e => { isDragging = true; dragStart = { x: e.clientX - panX, y: e.clientY - panY }; };
    window.onmouseup = () => { isDragging = false; };
    window.onmousemove = e => {
      if (!isDragging) return;
      panX = e.clientX - dragStart.x;
      panY = e.clientY - dragStart.y;
      applyImageTransform();
    };

    // PPE Auto-toggle: nếu đánh dấu vi phạm PPE -> tự tắt Hien_Thi_Trong_Docx nhưng giữ nguyên số liệu
    el('fViPhamPPE').onchange = e => {
      if (e.target.checked) {
        el('fHienThiDocx').checked = false;
        el('fXepLoai').value = 'Loại bỏ PPE';
      }
    };

    // Legal dict tabs
    document.querySelectorAll('.dict-tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.dict-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderDictChips(btn.dataset.group);
      };
    });

    // Live deprecated citation check
    ['fDiemSang', 'fGhiNhan', 'fVBPL', 'fQCVN', 'fTCVN', 'fDeHeus', 'fCheTai', 'fBienPhap']
      .forEach(id => el(id).oninput = checkDeprecated);

    // Save record
    el('auditForm').onsubmit = async e => {
      e.preventDefault();
      if (!filtered.length) return;
      const rec = filtered[currentIndex];
      const updated = {
        ...rec,
        Nhom_Ghep_Anh: el('fNhomGhepAnh').value.trim(),
        Toa_Do_GPS: el('fToaDoGPS').value.trim(),
        Phan_Khu_Vi_Tri: el('fPhanKhu').value.trim(),
        Phan_Quyen_Trach_Nhiem: el('fPhanQuyen').value,
        Xep_Loai: el('fXepLoai').value,
        Hien_Thi_Trong_Docx: el('fHienThiDocx').checked ? 'CO' : 'KHONG',
        Trang_Thai_Duyet: el('fTrangThai').value,
        Chu_Thich_Anh_Docx: el('fChuThich').value.trim(),
        Diem_Sang_An_Toan: el('fDiemSang').value.trim(),
        Ghi_Nhan_Mat_An_Toan: el('fGhiNhan').value.trim(),
        Trich_Dan_VBPL: el('fVBPL').value.trim(),
        Trich_Dan_QCVN: el('fQCVN').value.trim(),
        Trich_Dan_TCVN_Quoc_Te: el('fTCVN').value.trim(),
        Trich_Dan_Tieu_Chuan_De_Heus: el('fDeHeus').value.trim(),
        Che_Tai_VPHC_Hinh_Su: el('fCheTai').value.trim(),
        Bien_Phap_Khac_Phuc: el('fBienPhap').value.trim()
      };

      el('saveStatus').textContent = 'Đang lưu vào Google Sheet...';
      try {
        const email = window.FirebaseService.getUserEmail() || window.APP_CONFIG.ADMIN_EMAIL;
        const res = await window.ApiClient.updateRecord(email, updated);
        if (res.ok) {
          Object.assign(rec, updated);
          el('saveStatus').textContent = `Đã lưu lúc ${res.Cap_Nhat_Luc}`;
          window.FirebaseService.logAudit(rec.Ma_Ghi_Nhan, `Cập nhật ${rec.Xep_Loai} / ${rec.Trang_Thai_Duyet}`);
        } else {
          el('saveStatus').textContent = 'Lỗi lưu: ' + res.error;
        }
      } catch (err) {
        el('saveStatus').textContent = 'Lỗi: ' + err.message;
      }
    };

    // Sync Drive
    el('btnSyncDrive').onclick = async () => {
      el('saveStatus').textContent = 'Đang quét thư mục Drive De Heus 2026...';
      try {
        const email = window.FirebaseService.getUserEmail() || window.APP_CONFIG.ADMIN_EMAIL;
        const res = await window.ApiClient.syncDrive(email, { coSo: el('filterCoSo').value });
        if (res.ok) {
          el('saveStatus').textContent = `Đã đồng bộ ${res.totalSynced} ảnh từ Drive!`;
          await loadRecords();
        } else {
          el('saveStatus').textContent = 'Lỗi đồng bộ: ' + res.error;
        }
      } catch (err) {
        el('saveStatus').textContent = 'Lỗi: ' + err.message;
      }
    };

    // Mode 1: Browser .docx
    el('btnExportBrowser').onclick = async () => {
      if (!filtered.length) return alert('Chưa có dữ liệu để xuất.');
      el('saveStatus').textContent = 'Đang dựng file .docx tại trình duyệt...';
      try {
        await window.DocxBuilder.exportBrowserDocx(filtered, el('filterCoSo').value, msg => {
          el('saveStatus').textContent = msg;
        });
        el('saveStatus').textContent = 'Đã xuất xong file .docx!';
      } catch (err) {
        el('saveStatus').textContent = 'Lỗi xuất .docx: ' + err.message;
      }
    };

    // Mode 2: Drive Google Doc + .docx
    el('btnExportDrive').onclick = async () => {
      el('saveStatus').textContent = 'Đang tạo Google Doc & xuất .docx lưu vào Drive...';
      try {
        const email = window.FirebaseService.getUserEmail() || window.APP_CONFIG.ADMIN_EMAIL;
        const res = await window.ApiClient.exportDocxDrive(email, { coSo: el('filterCoSo').value });
        if (res.ok) {
          el('saveStatus').innerHTML = `Đã lưu Drive: <a href="${res.docxUrl}" target="_blank">${res.fileName}</a>`;
        } else {
          el('saveStatus').textContent = 'Lỗi: ' + res.error;
        }
      } catch (err) {
        el('saveStatus').textContent = 'Lỗi: ' + err.message;
      }
    };
  }

  window.addEventListener('DOMContentLoaded', () => {
    initMap();
    renderDictChips('vbpl');
    bindEvents();

    window.FirebaseService.init(user => {
      if (user) {
        el('btnLogin').classList.add('hidden');
        el('userInfo').classList.remove('hidden');
        el('userEmail').textContent = user.email;
        if (window.ApiClient.isConfigured()) loadRecords();
      } else {
        el('btnLogin').classList.remove('hidden');
        el('userInfo').classList.add('hidden');
      }
    });
  });
})();
