// PA Renderer: Render 4 bước hiện trường (Tồn tại -> An toàn Gate -> Checklist -> Chốt KQ)
window.PaRenderer = (() => {
  let showZeroQty = false;

  function renderDetailModal(pa, detail, log, onSaveLog) {
    const titleEl = document.getElementById("paModalTitle");
    const bodyEl = document.getElementById("paModalBody");
    if (!titleEl || !bodyEl) return;

    titleEl.innerHTML = `${pa.so_pa || pa.pa_id} — ${pa.ten_duong_day}`;
    const tonTai = detail?.hien_trang?.ton_tai_trong_tam || [];
    const safetyList = detail?.bien_phap_at_tc || [];
    const checklist = detail?.hang_muc_btdk || [];
    const isSafetyConfirmed = Boolean(log?.da_xac_nhan_at);

    bodyEl.innerHTML = `
      <ul class="nav nav-tabs mb-3" role="tablist">
        <li class="nav-item"><button class="nav-link active" data-bs-toggle="tab" data-bs-target="#tabTonTai">1. Tồn tại (${tonTai.length})</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabAnToan">2. An toàn</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabKhoiLuong">3. Khối lượng</button></li>
        <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tabChotKq">4. Chốt KQ</button></li>
      </ul>
      <div class="tab-content">
        <div class="tab-pane fade show active" id="tabTonTai">
          ${tonTai.length
            ? `<div class="alert alert-warning"><ul class="mb-0">${tonTai.map((t) => `<li>${t}</li>`).join("")}</ul></div>`
            : `<div class="alert alert-success">Không ghi nhận tồn tại trọng tâm từ kỳ trước.</div>`}
          <button class="btn btn-outline-primary btn-sm" onclick="SyncManager.openPdfProxy('${pa.drive_pdf_id || ""}')">
            <i class="bi bi-file-earmark-pdf"></i> Xem PA PDF gốc
          </button>
        </div>

        <div class="tab-pane fade" id="tabAnToan">
          <div class="safety-gate-box p-3 ${isSafetyConfirmed ? "unlocked" : ""}" id="safetyGateBox">
            <h6><i class="bi bi-shield-exclamation"></i> Biện pháp An toàn & Thi công bắt buộc</h6>
            <ul class="small mb-3">
              ${safetyList.map((s) => `<li><strong>${s.hang_muc}:</strong> ${s.bien_phap_an_toan}</li>`).join("")}
            </ul>
            <div class="form-check">
              <input class="form-check-input" type="checkbox" id="cbSafetyConfirm" ${isSafetyConfirmed ? "checked" : ""}>
              <label class="form-check-label fw-bold" for="cbSafetyConfirm">
                Tôi xác nhận tổ công tác đã trang bị đầy đủ và triển khai các biện pháp an toàn trên.
              </label>
            </div>
          </div>
        </div>

        <div class="tab-pane fade" id="tabKhoiLuong">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="small text-muted">Mặc định ẩn dòng khối lượng = 0</span>
            <button class="btn btn-sm btn-outline-secondary" id="btnToggleZero">Hiện tất cả</button>
          </div>
          <div id="checklistContainer" class="${isSafetyConfirmed ? "" : "opacity-50 pe-none"}">
            ${!isSafetyConfirmed ? `<div class="alert alert-danger py-2 small">Vui lòng xác nhận An toàn ở Tab 2 để mở khóa checklist!</div>` : ""}
            ${renderChecklistItems(checklist, log)}
          </div>
        </div>

        <div class="tab-pane fade" id="tabChotKq">
          <div class="row g-2">
            <div class="col-md-6">
              <label class="form-label small">Ngày thực hiện</label>
              <input type="date" class="form-control" id="inpNgayThucHien" value="${log?.ngay_thuc_hien || new Date().toISOString().slice(0, 10)}">
            </div>
            <div class="col-md-6">
              <label class="form-label small">Mức độ hoàn tất</label>
              <select class="form-select" id="selMucDo">
                <option value="100%" ${log?.muc_do_hoan_tat === "100%" ? "selected" : ""}>Hoàn tất 100%</option>
                <option value="20%-80%" ${log?.muc_do_hoan_tat === "20%-80%" ? "selected" : ""}>Hoàn tất từ 20%-80%</option>
                <option value="chua_hoan_tat" ${log?.muc_do_hoan_tat === "chua_hoan_tat" ? "selected" : ""}>Chưa hoàn tất</option>
              </select>
            </div>
            <div class="col-12">
              <div class="form-check mt-2">
                <input class="form-check-input" type="checkbox" id="cbDatVanHanh" ${log?.dat_yeu_cau_van_hanh !== false ? "checked" : ""}>
                <label class="form-check-label" for="cbDatVanHanh">Đường dây đạt yêu cầu vận hành</label>
              </div>
            </div>
            <div class="col-12">
              <label class="form-label small">Tồn tại phát sinh mới / Ghi chú</label>
              <textarea class="form-control" id="txtTonTaiMoi" rows="2">${log?.ton_tai_phat_sinh || ""}</textarea>
            </div>
            <div class="col-12">
              <label class="form-label small">Chụp ảnh hiện trường (nén JPEG 1280px)</label>
              <input type="file" accept="image/*" capture="environment" class="form-control" id="inpFieldPhoto">
            </div>
            <div class="col-12 mt-3">
              <button class="btn btn-primary w-100" id="btnSaveExecution"><i class="bi bi-save"></i> Lưu kết quả thực hiện</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("cbSafetyConfirm")?.addEventListener("change", (e) => {
      const ok = e.target.checked;
      document.getElementById("safetyGateBox")?.classList.toggle("unlocked", ok);
      const cl = document.getElementById("checklistContainer");
      if (cl) {
        cl.classList.toggle("opacity-50", !ok);
        cl.classList.toggle("pe-none", !ok);
      }
    });

    document.getElementById("btnToggleZero")?.addEventListener("click", () => {
      showZeroQty = !showZeroQty;
      const cl = document.getElementById("checklistContainer");
      if (cl) cl.innerHTML = renderChecklistItems(checklist, log);
    });

    document.getElementById("btnSaveExecution")?.addEventListener("click", () => {
      const updatedLog = {
        ngay_thuc_hien: document.getElementById("inpNgayThucHien").value,
        da_xac_nhan_at: document.getElementById("cbSafetyConfirm").checked,
        muc_do_hoan_tat: document.getElementById("selMucDo").value,
        dat_yeu_cau_van_hanh: document.getElementById("cbDatVanHanh").checked,
        ton_tai_phat_sinh: document.getElementById("txtTonTaiMoi").value
      };
      onSaveLog(pa.pa_id, updatedLog);
    });
  }

  function renderChecklistItems(items, log) {
    const filtered = showZeroQty ? items : items.filter((i) => Number(i.khoi_luong) > 0);
    if (!filtered.length) return `<p class="text-muted small">Không có hạng mục khối lượng > 0.</p>`;
    return filtered.map((it) => `
      <div class="border rounded p-2 mb-2 bg-white">
        <div class="d-flex justify-content-between">
          <strong class="small">${it.ma} - ${it.ten}</strong>
          <span class="badge bg-secondary">${it.khoi_luong} ${it.dvt}</span>
        </div>
        ${it.vi_tri ? `<div class="small text-primary"><i class="bi bi-geo-alt"></i> ${it.vi_tri}</div>` : ""}
      </div>
    `).join("");
  }

  return { renderDetailModal };
})();
