// Material Planner: Cộng dồn vật tư xuất kho theo tuần / danh sách PA đã chọn
window.MaterialPlanner = (() => {
  function aggregate(paIds, paDetailsMap) {
    const totals = {};
    paIds.forEach((id) => {
      const detail = paDetailsMap[id];
      if (!detail || !Array.isArray(detail.vat_tu)) return;
      detail.vat_tu.forEach((vt) => {
        const key = `${vt.ten}__${vt.dvt}`;
        if (!totals[key]) {
          totals[key] = { ten: vt.ten, dvt: vt.dvt, sl_du_toan: 0, thanh_tien: 0 };
        }
        totals[key].sl_du_toan += Number(vt.sl_du_toan || 0);
        totals[key].thanh_tien += Number(vt.thanh_tien || 0);
      });
    });
    return Object.values(totals).sort((a, b) => a.ten.localeCompare(b.ten));
  }

  function renderModal(paMasterMap, paDetailsMap) {
    const listEl = document.getElementById("materialPaCheckboxes");
    const tbody = document.getElementById("materialSummaryBody");
    if (!listEl || !tbody) return;

    const entries = Object.values(paMasterMap);
    listEl.innerHTML = entries.map((pa) => `
      <label class="list-group-item d-flex gap-2 align-items-center small">
        <input class="form-check-input flex-shrink-0 mat-pa-cb" type="checkbox" value="${pa.pa_id}">
        <span><strong>${pa.so_pa || pa.pa_id}</strong> - ${pa.ten_duong_day}</span>
      </label>
    `).join("");

    const recalc = () => {
      const selected = Array.from(listEl.querySelectorAll(".mat-pa-cb:checked")).map((c) => c.value);
      const rows = aggregate(selected, paDetailsMap);
      tbody.innerHTML = rows.length
        ? rows.map((r, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${r.ten}</td>
              <td>${r.dvt}</td>
              <td class="text-end fw-bold">${r.sl_du_toan}</td>
            </tr>`).join("")
        : `<tr><td colspan="4" class="text-center text-muted">Chọn ít nhất 1 PA để tổng hợp vật tư</td></tr>`;
    };

    listEl.querySelectorAll(".mat-pa-cb").forEach((cb) => cb.addEventListener("change", recalc));
    recalc();
  }

  return { aggregate, renderModal };
})();
