/**
 * app.js — Điều khiển giao diện Thẩm định Ảnh An toàn Điện De Heus 2026
 * Chế độ Duyệt nhanh & Xác nhận (1-click Confirm, Save & Next, Hide from .docx, Phím tắt)
 */
(function () {
  let allRecords = [];
  let filtered = [];
  let currentIndex = 0;
  let onlyAIWarn = false;

  // Image viewer state
  let zoom = 1;
  let rotation = 0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };

  let map = null;
  let marker = null;

  const el = id => document.getElementById(id);
  const LOCAL_KEY = 'deheus_2026_audit_edits_v1';
  const imageCache = new Map();
  let gasStatusText = 'Đang kiểm tra...';

  function setBusy(active, message = 'Đang xử lý...') {
    const ov = el('busyOverlay');
    if (!ov) return;
    if (active) {
      if (el('busyText')) el('busyText').textContent = message;
      ov.classList.remove('hidden');
    } else {
      ov.classList.add('hidden');
    }
  }

  function normalizeText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesFacility(recordCoSo, filterVal) {
    if (!filterVal) return true;
    const r = normalizeText(recordCoSo);
    const f = normalizeText(filterVal);
    if (f.includes('dak lak')) return r.includes('dak lak');
    if (f.includes('dong nai')) return r.includes('dong nai');
    return r.includes(f);
  }

  function updateDiagnosticBar(rec) {
    if (el('diagGas')) el('diagGas').textContent = gasStatusText;
    if (el('diagTotal')) el('diagTotal').textContent = `${allRecords.length} (đang lọc: ${filtered.length})`;
    if (el('diagCurrent')) {
      el('diagCurrent').textContent = rec ? `${rec.Ten_Anh} (${rec.Drive_File_ID})` : '—';
    }
  }

  async function resolveImageSrc(rec) {
    if (!rec) return '';
    if (rec.Local_Preview_Path) return rec.Local_Preview_Path;
    const fid = rec.Drive_File_ID;
    if (!fid) return '';
    if (imageCache.has(fid)) return imageCache.get(fid);

    // Tầng 1: GAS Image Proxy (ưu tiên, chống CORS/403)
    if (window.ApiClient.isConfigured()) {
      try {
        const res = await window.ApiClient.getImage(fid);
        if (res && (res.ok || res.status === 'ok') && res.dataUrl) {
          if (imageCache.size > 80) imageCache.delete(imageCache.keys().next().value);
          imageCache.set(fid, res.dataUrl);
          return res.dataUrl;
        }
      } catch (e) {
        console.warn('GAS Image Proxy fallback cho', fid, e);
      }
    }
    // Tầng 3: Fallback Googleusercontent CDN
    return `https://lh3.googleusercontent.com/d/${fid}=s1200`;
  }

  function preloadNeighbors(idx) {
    [idx + 1, idx + 2, idx - 1].forEach(i => {
      if (i >= 0 && i < filtered.length) {
        const r = filtered[i];
        if (r && !r.Local_Preview_Path && r.Drive_File_ID && !imageCache.has(r.Drive_File_ID)) {
          resolveImageSrc(r).then(src => {
            if (src && !src.startsWith('data:')) {
              const pre = new Image();
              pre.src = src;
            }
          }).catch(() => {});
        }
      }
    });
  }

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
    el('auditImage').style.transform = `translate(${panX}px, ${panY}px) scale(${zoom}) rotate(${rotation}deg)`;
  }

  function resetView() {
    zoom = 1;
    rotation = 0;
    panX = 0;
    panY = 0;
    applyImageTransform();
  }

  function updateProgressBar() {
    const isConfirmed = r => r.Trang_Thai_Duyet === 'Đã xác nhận' || r.Trang_Thai_Duyet === 'Đã duyệt';
    const total = allRecords.length;
    const done = allRecords.filter(isConfirmed).length;
    const warnCount = allRecords.filter(r => (r.Goi_Y_Canh_Bao_AI || '').trim() !== '').length;
    if (el('aiWarnCount')) el('aiWarnCount').textContent = warnCount;

    const dl = allRecords.filter(r => r.Co_So === 'De Heus Dak Lak');
    const dlDone = dl.filter(isConfirmed).length;

    const dn = allRecords.filter(r => r.Co_So === 'De Heus Dong Nai');
    const dnDone = dn.filter(isConfirmed).length;

    el('progTotal').innerHTML = `Tổng: <strong>${done} / ${total}</strong> đã xác nhận`;
    el('progDakLak').innerHTML = `Đắk Lắk: <strong>${dlDone} / ${dl.length}</strong>`;
    el('progDongNai').innerHTML = `Đồng Nai: <strong>${dnDone} / ${dn.length}</strong>`;
    const pct = total ? Math.round((done / total) * 100) : 0;
    el('progressFill').style.width = `${pct}%`;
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
      if (coSo && !matchesFacility(r.Co_So, coSo)) return false;
      if (xepLoai && r.Xep_Loai !== xepLoai) return false;
      // Mặc định ẨN HOÀN TOÀN các ảnh "Đã loại bỏ" khi mở/refresh ứng dụng (chỉ hiện nếu người dùng chủ động chọn lọc "Đã loại bỏ")
      if (trangThai) {
        if (r.Trang_Thai_Duyet !== trangThai) return false;
      } else if (r.Trang_Thai_Duyet === 'Đã loại bỏ') {
        return false;
      }
      if (onlyAIWarn && !(r.Goi_Y_Canh_Bao_AI || '').trim()) return false;
      if (q) {
        const hay = `${r.Phan_Khu_Vi_Tri} ${r.Ten_Anh} ${r.Ma_Ghi_Nhan} ${r.Thu_Muc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    currentIndex = 0;
    updateProgressBar();
    renderCurrent();
  }

  function syncNavControls() {
    const total = filtered.length;
    const pos = total ? currentIndex + 1 : 0;
    ['jumpIndexTop', 'jumpIndexBottom'].forEach(id => {
      if (el(id)) {
        el(id).value = pos;
        el(id).max = total || 1;
      }
    });
    ['totalFilteredTop', 'totalFilteredBottom'].forEach(id => {
      if (el(id)) el(id).textContent = total;
    });
    const atStart = currentIndex <= 0;
    const atEnd = !total || currentIndex >= total - 1;
    ['btnPrev', 'btnPrevBottom'].forEach(id => { if (el(id)) el(id).disabled = atStart; });
    ['btnNext', 'btnNextBottom'].forEach(id => { if (el(id)) el(id).disabled = atEnd; });
  }

  async function renderCurrent() {
    syncNavControls();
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
    const expectedId = rec.Drive_File_ID;
    // Xóa ngay ảnh cũ để không bao giờ hiển thị nhầm ảnh cũ kèm nội dung mới khi đang tải
    img.src = '';
    img.dataset.fileId = expectedId;
    el('imagePlaceholder').classList.add('hidden');
    el('imageErrorBox').classList.add('hidden');
    el('imageSpinner').classList.remove('hidden');
    updateDiagnosticBar(rec);

    const loadImg = async (forceFallback = false) => {
      el('imageErrorBox').classList.add('hidden');
      el('imageSpinner').classList.remove('hidden');
      const src = forceFallback
        ? `https://lh3.googleusercontent.com/d/${expectedId}=s1200`
        : await resolveImageSrc(rec);
      if (!filtered[currentIndex] || filtered[currentIndex].Drive_File_ID !== expectedId || img.dataset.fileId !== expectedId) return;
      img.onload = () => {
        if (img.dataset.fileId !== expectedId) return;
        el('imageSpinner').classList.add('hidden');
        el('imageErrorBox').classList.add('hidden');
        preloadNeighbors(currentIndex);
      };
      img.onerror = () => {
        if (img.dataset.fileId !== expectedId) return;
        if (!forceFallback && src.startsWith('data:')) {
          loadImg(true);
          return;
        }
        el('imageSpinner').classList.add('hidden');
        el('imageErrorText').textContent = `Không tải được ảnh ${rec.Ten_Anh} (${expectedId})`;
        el('imageErrorBox').classList.remove('hidden');
      };
      img.src = src;
    };
    el('btnRetryImage').onclick = () => {
      imageCache.delete(expectedId);
      loadImg(false);
    };
    loadImg(false);

    // Hiển thị Gợi ý cảnh báo AI ngay dưới ảnh nếu có
    const warn = (rec.Goi_Y_Canh_Bao_AI || '').trim();
    if (warn) {
      el('aiWarningText').textContent = warn;
      el('aiWarningBanner').classList.remove('hidden');
    } else {
      el('aiWarningBanner').classList.add('hidden');
    }

    el('fNhomGhepAnh').value = rec.Nhom_Ghep_Anh || '';
    el('fToaDoGPS').value = rec.Toa_Do_GPS || '';
    el('fPhanKhu').value = rec.Phan_Khu_Vi_Tri || '';
    el('fPhanQuyen').value = rec.Phan_Quyen_Trach_Nhiem || 'Vận hành Cơ sở';
    el('fXepLoai').value = rec.Xep_Loai || 'P1';
    el('fHienThiDocx').checked = rec.Hien_Thi_Trong_Docx !== 'KHONG';
    el('fViPhamPPE').checked = rec.Xep_Loai === 'Loại bỏ PPE';
    el('fTrangThai').value = rec.Trang_Thai_Duyet || 'AI đã đánh giá - Chờ xác nhận';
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

    await window.FirebaseService.acquireLock(rec.Ma_Ghi_Nhan || rec.Drive_File_ID, ownerEmail => {
      el('lockBanner').textContent = `🔒 Đang được hiệu chỉnh bởi: ${ownerEmail}`;
      el('lockBanner').classList.remove('hidden');
    });
  }

  function collectFormRecord(rec, overrides = {}) {
    return {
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
      Bien_Phap_Khac_Phuc: el('fBienPhap').value.trim(),
      ...overrides
    };
  }

  function persistLocalEdit(updated) {
    try {
      const store = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
      store[updated.Drive_File_ID || updated.Ma_Ghi_Nhan] = updated;
      localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function mergeLocalEdits(records) {
    try {
      const store = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
      return records.map(r => store[r.Drive_File_ID || r.Ma_Ghi_Nhan] || r);
    } catch (_) {
      return records;
    }
  }

  async function saveCurrent(overrides = {}, moveNext = true, busyLabel = 'Đang lưu dữ liệu lên Google Sheet...') {
    if (!filtered.length) return;
    setBusy(true, busyLabel);
    try {
      const rec = filtered[currentIndex];
      const updated = collectFormRecord(rec, overrides);
      Object.assign(rec, updated);
      persistLocalEdit(updated);
      updateProgressBar();

      const email = window.FirebaseService.getUserEmail() || window.APP_CONFIG.ADMIN_EMAIL;
      window.FirebaseService.logAudit(rec.Ma_Ghi_Nhan, `${updated.Trang_Thai_Duyet} | ${updated.Xep_Loai} | Docx=${updated.Hien_Thi_Trong_Docx}`);

      if (window.ApiClient.isConfigured()) {
        el('saveStatus').textContent = 'Đang đồng bộ lên Google Sheet...';
        try {
          const res = await window.ApiClient.updateRecord(email, updated);
          el('saveStatus').textContent = res.ok
            ? `✅ Đã lưu Google Sheet (${res.Cap_Nhat_Luc})`
            : `⚠️ Lỗi Sheet: ${res.error}`;
        } catch (err) {
          el('saveStatus').textContent = `⚠️ Đã lưu cục bộ (Lỗi API: ${err.message})`;
        }
      } else {
        el('saveStatus').textContent = `✅ Đã lưu trạng thái "${updated.Trang_Thai_Duyet}" cho ${updated.Ma_Ghi_Nhan}`;
      }

      if (moveNext) {
        const activeStatusFilter = el('filterTrangThai').value;
        if (updated.Trang_Thai_Duyet === 'Đã loại bỏ' && activeStatusFilter !== 'Đã loại bỏ') {
          filtered.splice(currentIndex, 1);
          if (currentIndex >= filtered.length) currentIndex = Math.max(0, filtered.length - 1);
          renderCurrent();
          return;
        }
        if (currentIndex < filtered.length - 1) currentIndex++;
      }
      renderCurrent();
    } finally {
      setBusy(false);
    }
  }

  async function loadRecords() {
    el('saveStatus').textContent = 'Đang tải dữ liệu thẩm định De Heus 2026...';
    try {
      if (window.ApiClient.isConfigured()) {
        const res = await window.ApiClient.listRecords('');
        if (res.ok && res.records && res.records.length) {
          allRecords = mergeLocalEdits(res.records);
          gasStatusText = 'OK (Live Google Sheet)';
          el('saveStatus').textContent = `Đã nạp ${allRecords.length} bản ghi trực tiếp từ Google Sheet.`;
          applyFilters();
          return;
        }
        gasStatusText = 'Lỗi API (Fallback JSON)';
      } else {
        gasStatusText = 'Chế độ tĩnh JSON (Chưa gắn GAS URL)';
      }
      // Fallback sang dữ liệu đã đánh giá hàng loạt (data/audit_records.json)
      const resp = await fetch('data/audit_records.json');
      if (resp.ok) {
        const payload = await resp.json();
        allRecords = mergeLocalEdits(payload.records || []);
        if (el('reconBadge')) {
          el('reconBadge').textContent = `✅ Đối soát: Drive ${payload.totalDrive} ảnh == Sheet ${payload.totalSheet} bản ghi (Chênh lệch = ${payload.diff})`;
        }
        el('saveStatus').textContent = `Đã nạp đủ 100% (${allRecords.length} ảnh) — ${payload.generatedAt}.`;
        applyFilters();
      } else {
        el('saveStatus').textContent = 'Chưa tìm thấy dữ liệu đánh giá.';
      }
    } catch (e) {
      el('saveStatus').textContent = 'Lỗi tải dữ liệu: ' + e.message;
    }
  }

  function bindEvents() {
    el('btnLogin').onclick = () => window.FirebaseService.signInWithGoogle();
    el('btnLogout').onclick = () => window.FirebaseService.signOut();

    ['filterCoSo', 'filterXepLoai', 'filterTrangThai'].forEach(id => el(id).onchange = applyFilters);
    el('filterPhanKhu').oninput = applyFilters;

    const goPrev = () => { if (currentIndex > 0) { currentIndex--; renderCurrent(); } };
    const goNext = () => { if (currentIndex < filtered.length - 1) { currentIndex++; renderCurrent(); } };
    const jumpTo = val => {
      const n = parseInt(val, 10);
      if (!isNaN(n) && n >= 1 && n <= filtered.length) {
        currentIndex = n - 1;
        renderCurrent();
      } else {
        syncNavControls();
      }
    };
    ['btnPrev', 'btnPrevBottom'].forEach(id => { if (el(id)) el(id).onclick = goPrev; });
    ['btnNext', 'btnNextBottom'].forEach(id => { if (el(id)) el(id).onclick = goNext; });
    ['jumpIndexTop', 'jumpIndexBottom'].forEach(id => {
      if (el(id)) {
        el(id).onchange = e => jumpTo(e.target.value);
        el(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); jumpTo(e.target.value); } };
      }
    });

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

    el('fViPhamPPE').onchange = e => {
      if (e.target.checked) {
        el('fHienThiDocx').checked = false;
        el('fXepLoai').value = 'Loại bỏ PPE';
      }
    };

    document.querySelectorAll('.dict-tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.dict-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderDictChips(btn.dataset.group);
      };
    });

    ['fDiemSang', 'fGhiNhan', 'fVBPL', 'fQCVN', 'fTCVN', 'fDeHeus', 'fCheTai', 'fBienPhap']
      .forEach(id => el(id).oninput = checkDeprecated);

    // Bộ lọc nhanh cảnh báo AI
    if (el('btnFilterAIWarn')) {
      el('btnFilterAIWarn').onclick = () => {
        onlyAIWarn = !onlyAIWarn;
        el('btnFilterAIWarn').classList.toggle('active', onlyAIWarn);
        applyFilters();
      };
    }

    // 3 nút quyết định ngay dưới khung ảnh
    if (el('btnKeepConfirm')) {
      el('btnKeepConfirm').onclick = () => {
        el('fHienThiDocx').checked = true;
        saveCurrent({ Trang_Thai_Duyet: 'Đã xác nhận', Hien_Thi_Trong_Docx: 'CO' }, true);
      };
    }
    if (el('btnHideKeepData')) {
      el('btnHideKeepData').onclick = () => {
        el('fHienThiDocx').checked = false;
        const note = el('fGhiNhan').value.trim();
        const reason = '[Người dùng ẩn ảnh trong .docx — Giữ số liệu/nội dung]';
        const nextNote = note.includes(reason) ? note : (note ? `${note} | ${reason}` : reason);
        el('fGhiNhan').value = nextNote;
        saveCurrent({ Trang_Thai_Duyet: 'Đã xác nhận', Hien_Thi_Trong_Docx: 'KHONG', Ghi_Nhan_Mat_An_Toan: nextNote }, true);
      };
    }
    if (el('btnRejectImage')) {
      el('btnRejectImage').onclick = () => {
        el('fHienThiDocx').checked = false;
        saveCurrent({ Trang_Thai_Duyet: 'Đã loại bỏ', Hien_Thi_Trong_Docx: 'KHONG' }, true);
      };
    }

    // 3 nút Duyệt nhanh 1-click ở cuối form
    el('btnQuickConfirm').onclick = () => saveCurrent({ Trang_Thai_Duyet: 'Đã xác nhận', Hien_Thi_Trong_Docx: 'CO' }, true);
    el('auditForm').onsubmit = e => { e.preventDefault(); saveCurrent({}, true); };
    el('btnHideDocx').onclick = () => {
      el('fHienThiDocx').checked = false;
      saveCurrent({ Hien_Thi_Trong_Docx: 'KHONG', Trang_Thai_Duyet: 'Đã xác nhận' }, true);
    };

    // Phím tắt bàn phím: Ctrl+Enter (Xác nhận & Chuyển tiếp), ArrowLeft / ArrowRight (Chuyển ảnh)
    window.addEventListener('keydown', e => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        saveCurrent({ Trang_Thai_Duyet: 'Đã xác nhận' }, true);
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft' && currentIndex > 0) {
        currentIndex--;
        renderCurrent();
      } else if (e.key === 'ArrowRight' && currentIndex < filtered.length - 1) {
        currentIndex++;
        renderCurrent();
      }
    });

    el('btnSyncDrive').onclick = async () => {
      if (!window.ApiClient.isConfigured()) {
        return alert('Cần hoàn tất deploy Apps Script (GAS_WEBAPP_URL) để quét lại Drive trực tiếp từ trình duyệt.');
      }
      setBusy(true, 'Đang đồng bộ thư mục Drive De Heus 2026...');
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
      } finally {
        setBusy(false);
      }
    };

    el('btnExportBrowser').onclick = async () => {
      if (!filtered.length) return alert('Chưa có dữ liệu để xuất.');
      setBusy(true, 'Đang dựng file báo cáo .docx tại trình duyệt...');
      el('saveStatus').textContent = 'Đang dựng file .docx tại trình duyệt...';
      try {
        await window.DocxBuilder.exportBrowserDocx(filtered, el('filterCoSo').value, msg => {
          setBusy(true, msg);
          el('saveStatus').textContent = msg;
        });
        el('saveStatus').textContent = 'Đã xuất xong file .docx!';
      } catch (err) {
        el('saveStatus').textContent = 'Lỗi xuất .docx: ' + err.message;
      } finally {
        setBusy(false);
      }
    };

    el('btnExportDrive').onclick = async () => {
      if (!window.ApiClient.isConfigured()) {
        return alert('Cần cấu hình GAS_WEBAPP_URL để xuất .docx lưu trực tiếp vào Drive.');
      }
      setBusy(true, 'Đang tạo Google Doc & xuất .docx lưu vào Drive...');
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
      } finally {
        setBusy(false);
      }
    };
  }

  window.addEventListener('DOMContentLoaded', () => {
    initMap();
    renderDictChips('vbpl');
    bindEvents();
    loadRecords();

    window.FirebaseService.init(user => {
      if (user) {
        el('btnLogin').classList.add('hidden');
        el('userInfo').classList.remove('hidden');
        el('userEmail').textContent = user.email;
      } else {
        el('btnLogin').classList.remove('hidden');
        el('userInfo').classList.add('hidden');
      }
    });
  });
})();
