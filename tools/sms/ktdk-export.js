// Official EVNHCMC LĐCT - Đội QLLĐ 2 KTĐK Ngày (1 tháng/lần)
// Excel (.xlsx) Workbook & Print/PDF Report Exporter (with Authentic Digital Signatures)
import { renderPrintSignatureBox, renderInlineWorkerSignature, findWorkerSignatureInReport } from './signatures.js';

function parseDateParts(ngayStr) {
  const m = String(ngayStr || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return { d: m[1].padStart(2, '0'), mo: m[2].padStart(2, '0'), y: m[3] };
  const now = new Date();
  return {
    d: String(now.getDate()).padStart(2, '0'),
    mo: String(now.getMonth() + 1).padStart(2, '0'),
    y: String(now.getFullYear())
  };
}

function parseInspectors(report) {
  if (Array.isArray(report.inspectorsList) && report.inspectorsList.length) {
    return report.inspectorsList;
  }
  const str = String(report.thanhVienKiemTra || '').trim();
  if (!str) {
    return report.chiHuyTrucTiep ? [{ name: report.chiHuyTrucTiep, role: 'CHỈ HUY TRỰC TIẾP' }] : [];
  }
  return str.split(';').map((chunk) => {
    const t = chunk.trim();
    const m = t.match(/^(.+?)\s*\((.+?)\)$/);
    if (m) return { name: m[1].trim(), role: m[2].trim() };
    return { name: t, role: 'CÔNG NHÂN' };
  }).filter((x) => x.name);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sanitizeSheetName(name, used) {
  let clean = String(name || 'Phieu').replace(/[\\/?*[\]:]/g, '-').trim().substring(0, 31) || 'Phieu';
  let candidate = clean;
  let idx = 2;
  while (used.has(candidate)) {
    const suffix = `_${idx++}`;
    candidate = clean.substring(0, 31 - suffix.length) + suffix;
  }
  used.add(candidate);
  return candidate;
}

export function buildOfficialWorksheet(report, checklist) {
  const XLSX = window.XLSX;
  if (!XLSX) throw new Error('Thư viện SheetJS (XLSX) chưa sẵn sàng.');

  const dt = parseDateParts(report.ngayKiemTra);
  const cap = report.capDienAp || '110kV';
  const inspectors = parseInspectors(report);
  const abnByCode = {};
  (report.abnormals || []).forEach((a) => {
    if (!a || !a.code) return;
    if (!abnByCode[a.code]) abnByCode[a.code] = [];
    abnByCode[a.code].push(a);
  });

  const cableEnabled = report.hasCableChecked !== false;
  const rows = [];
  const merges = [];

  rows.push(['CÔNG TY LƯỚI ĐIỆN CAO THẾ', '', '', '', '', '', '', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', '', '']);
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }, { s: { r: 0, c: 7 }, e: { r: 0, c: 9 } });

  rows.push(['THÀNH PHỐ HỒ CHÍ MINH', '', '', '', '', '', '', 'Độc lập - Tự do - Hạnh phúc', '', '']);
  merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 4 } }, { s: { r: 1, c: 7 }, e: { r: 1, c: 9 } });

  rows.push(['ĐỘI QUẢN LÝ LƯỚI ĐIỆN 2', '', '', '', '', '', '', `TP HCM, ngày ${dt.d} tháng ${dt.mo} năm ${dt.y}`, '', '']);
  merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 4 } }, { s: { r: 2, c: 7 }, e: { r: 2, c: 9 } });

  rows.push([`Số phiếu: ${report.soPhieu || '/2026/ĐD-LĐ2'}`, '', '', '', '', '', '', '', '', '']);
  merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: 4 } });

  rows.push(['', '', '', `PHIẾU KIỂM TRA ĐỊNH KỲ ĐƯỜNG DÂY ${cap.toUpperCase()}`, '', '', '', '', '', '']);
  merges.push({ s: { r: 4, c: 0 }, e: { r: 4, c: 9 } });
  rows[4][0] = `PHIẾU KIỂM TRA ĐỊNH KỲ ĐƯỜNG DÂY ${cap.toUpperCase()}`;
  rows[4][3] = '';

  rows.push(['']);
  rows.push([`I. Tên đường dây ${cap}: ${report.tenDuongDay || ''}`]);
  merges.push({ s: { r: 6, c: 0 }, e: { r: 6, c: 9 } });

  rows.push([`II. Đường dây chung trụ: ${report.duongDayChungTru || 'Không'}`]);
  merges.push({ s: { r: 7, c: 0 }, e: { r: 7, c: 9 } });

  rows.push([`III. Thời gian kiểm tra: Từ ${report.gioBatDau || '07:30'} đến ${report.gioKetThuc || '16:30'} ngày ${report.ngayKiemTra || ''}`]);
  merges.push({ s: { r: 8, c: 0 }, e: { r: 8, c: 9 } });

  rows.push(['IV. Nhóm kiểm tra (Hoặc cặp công nhân kiểm tra):']);
  merges.push({ s: { r: 9, c: 0 }, e: { r: 9, c: 9 } });

  inspectors.forEach((p) => {
    const rIdx = rows.length;
    rows.push([`ÔNG: ${p.name}`, '', '', `Chức danh: ${p.role}`, '', '', '', '', '', '']);
    merges.push({ s: { r: rIdx, c: 0 }, e: { r: rIdx, c: 2 } }, { s: { r: rIdx, c: 3 }, e: { r: rIdx, c: 9 } });
  });

  const vRow = rows.length;
  rows.push([`V. Nhóm kiểm tra tiến hành kiểm tra dọc tuyến đường dây ${cap} ${report.tenDuongDay || ''}, kết quả ghi nhận:`]);
  merges.push({ s: { r: vRow, c: 0 }, e: { r: vRow, c: 9 } });

  const hdrRow = rows.length;
  rows.push([
    'Hạng mục chính', 'Tiểu mục', 'Hạng mục kiểm tra', 'Đơn vị tính',
    'Bình thường', 'Bất thường', 'Vị trí (trụ/k.trụ)',
    'Tình trạng bất thường', 'Biện pháp đề xuất & thời gian xử lý', 'Ghi chú'
  ]);
  rows.push(['1', '', '2', '3', '4', '5', '6', '7', '8', '9']);

  let prevSec = '';
  let prevSub = '';
  checklist.forEach((hm) => {
    const secLabel = hm.sec !== prevSec ? hm.sec : '';
    const subLabel = hm.sub !== prevSub ? hm.sub : '';
    prevSec = hm.sec;
    prevSub = hm.sub;

    const abns = abnByCode[hm.code] || [];
    let btNormal = '';
    let btAbnormal = '';
    let vitri = '';
    let tinhtrang = '';
    let bienphap = '';
    let ghichu = '';

    if (abns.length > 0) {
      btAbnormal = 'X';
      vitri = abns.map((x) => x.vitri).filter(Boolean).join('\n');
      tinhtrang = abns.map((x) => x.tinhtrang).filter(Boolean).join('\n');
      bienphap = abns.map((x) => x.bienphap).filter(Boolean).join('\n');
      ghichu = abns.map((x) => {
        const imgs = (x.images || []).map((im) => im.url).join(', ');
        return [x.ghichu, imgs ? `Ảnh: ${imgs}` : ''].filter(Boolean).join(' | ');
      }).filter(Boolean).join('\n');
    } else if (!hm.isCable || cableEnabled) {
      btNormal = 'X';
    }

    rows.push([secLabel, subLabel, hm.item, hm.unit, btNormal, btAbnormal, vitri, tinhtrang, bienphap, ghichu]);
  });

  rows.push(['']);
  const rVI = rows.length;
  rows.push(['VI. Nhận xét, đề xuất, kiến nghị của Nhóm kiểm tra:']);
  merges.push({ s: { r: rVI, c: 0 }, e: { r: rVI, c: 9 } });
  const rVIc = rows.length;
  rows.push([report.nhanXetNhom || '- Đường dây vận hành an toàn, ổn định. Nhóm kiểm tra tiếp tục theo dõi định kỳ theo quy định.']);
  merges.push({ s: { r: rVIc, c: 0 }, e: { r: rVIc, c: 9 } });

  inspectors.forEach((p) => {
    const ri = rows.length;
    rows.push([p.name, '', 'Chữ ký:', '', '', '', '', '', '', '']);
    merges.push({ s: { r: ri, c: 0 }, e: { r: ri, c: 1 } });
  });

  rows.push(['']);
  const rVII = rows.length;
  rows.push(['VII. Ý kiến của Tổ Đường Dây:']);
  merges.push({ s: { r: rVII, c: 0 }, e: { r: rVII, c: 9 } });
  const rVIIc = rows.length;
  rows.push([report.yKienToTruong || '- Nhóm lập kế hoạch kiểm tra/tuần tra định kỳ đúng quy định.']);
  merges.push({ s: { r: rVIIc, c: 0 }, e: { r: rVIIc, c: 9 } });
  rows.push(['', '', 'Ký và ghi rõ họ tên:']);
  rows.push(['']);
  rows.push(['', '', report.tenToTruong || 'TRẦN NGỌC LÂM']);

  rows.push(['']);
  const rVIII = rows.length;
  rows.push(['VIII. Ý kiến của Lãnh đạo Đội QLLĐ 2:']);
  merges.push({ s: { r: rVIII, c: 0 }, e: { r: rVIII, c: 9 } });
  const rVIIIc = rows.length;
  rows.push([report.yKienLanhDao || '- Nhóm quản lý thực hiện kiểm tra, tuần tra đường dây đúng quy định 1 tháng/lần.']);
  merges.push({ s: { r: rVIIIc, c: 0 }, e: { r: rVIIIc, c: 9 } });
  rows.push(['', '', `TP HCM, ngày ${dt.d} tháng ${dt.mo} năm ${dt.y}`]);
  rows.push(['', '', '(Ký và ghi rõ họ tên)']);
  rows.push(['']);
  rows.push(['', '', report.tenLanhDao || 'TRẦN CÔNG ĐẸP']);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 24 }, { wch: 22 }, { wch: 46 }, { wch: 11 },
    { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 30 }, { wch: 30 }, { wch: 22 }
  ];
  return ws;
}

export function exportSingleReportExcel(report, checklist) {
  const XLSX = window.XLSX;
  const wb = XLSX.utils.book_new();
  const used = new Set();
  const ws = buildOfficialWorksheet(report, checklist);
  const tabName = sanitizeSheetName(report.maSheet || report.maTuyenKtdk || 'KTDK', used);
  XLSX.utils.book_append_sheet(wb, ws, tabName);
  const safeFile = `KTDK_${(report.maSheet || report.maPhieu).replace(/[^a-zA-Z0-9_-]/g, '_')}_${report.kyThang || '2026'}.xlsx`;
  XLSX.writeFile(wb, safeFile);
}

export function exportBatchWorkbookExcel(reports, label, kyThang, checklist) {
  const XLSX = window.XLSX;
  const wb = XLSX.utils.book_new();
  const used = new Set(['Tong_Hop_Thang']);

  // Summary tab first
  const sumRows = [
    [`BÁO CÁO TỔNG HỢP KIỂM TRA ĐỊNH KỲ NGÀY THÁNG ${kyThang || ''} - ĐỘI QUẢN LÝ LƯỚI ĐIỆN 2`],
    [`Phạm vi xuất: ${label} | Tổng số phiếu: ${reports.length}`],
    [''],
    ['STT', 'Mã phiếu', 'Số phiếu', 'Ngày KT', 'Nhóm KT', 'Mã tuyến', 'Cấp ĐA', 'Tên đường dây', 'Số HM Bất thường', 'Số ảnh Drive', 'Trạng thái duyệt', 'Thư mục Drive']
  ];
  reports.forEach((r, idx) => {
    sumRows.push([
      idx + 1, r.maPhieu, r.soPhieu, r.ngayKiemTra, r.nhomKiemTra, r.maSheet || r.maTuyenKtdk,
      r.capDienAp, r.tenDuongDay, r.soHmBatThuong || (r.abnormals || []).length,
      r.totalImages || 0, r.trangThaiDuyet || '', r.folderUrl || ''
    ]);
  });
  const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
  wsSum['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 11 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 11 } }];
  wsSum['!cols'] = [
    { wch: 6 }, { wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 14 },
    { wch: 10 }, { wch: 44 }, { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 36 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSum, 'Tong_Hop_Thang');

  // One official sheet per route
  reports.forEach((r) => {
    const ws = buildOfficialWorksheet(r, checklist);
    const tabName = sanitizeSheetName(r.maSheet || r.maTuyenKtdk, used);
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  });

  const safeLabel = String(label || 'Doi_QLLD2').replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `KTDK_${safeLabel}_${kyThang || '2026'}.xlsx`);
}

export function openOfficialPrintView(report, checklist) {
  const dt = parseDateParts(report.ngayKiemTra);
  const cap = report.capDienAp || '110kV';
  const inspectors = parseInspectors(report);
  const abnByCode = {};
  const allPhotos = [];

  (report.abnormals || []).forEach((a) => {
    if (!a || !a.code) return;
    if (!abnByCode[a.code]) abnByCode[a.code] = [];
    abnByCode[a.code].push(a);
    (a.images || []).forEach((im) => {
      allPhotos.push({ ...im, cap: `${a.code} | ${a.vitri || ''} — ${a.tinhtrang || ''}` });
    });
  });
  (report.generalImages || []).forEach((im, idx) => {
    allPhotos.push({ ...im, cap: `Ảnh chung hiện trường #${idx + 1}` });
  });

  const cableEnabled = report.hasCableChecked !== false;

  // Group rowspans for section & subsection
  const secCounts = {};
  const subCounts = {};
  checklist.forEach((hm) => {
    secCounts[hm.sec] = (secCounts[hm.sec] || 0) + 1;
    subCounts[hm.sub] = (subCounts[hm.sub] || 0) + 1;
  });
  const usedSec = new Set();
  const usedSub = new Set();

  const bodyRowsHtml = checklist.map((hm) => {
    const abns = abnByCode[hm.code] || [];
    const isAbn = abns.length > 0;
    const normMark = !isAbn && (!hm.isCable || cableEnabled) ? 'X' : '';
    const abnMark = isAbn ? 'X' : '';

    const secTd = !usedSec.has(hm.sec)
      ? (usedSec.add(hm.sec), `<td rowspan="${secCounts[hm.sec]}" class="sec-col">${escapeHtml(hm.sec)}</td>`)
      : '';
    const subTd = !usedSub.has(hm.sub)
      ? (usedSub.add(hm.sub), `<td rowspan="${subCounts[hm.sub]}" class="sub-col">${escapeHtml(hm.sub)}</td>`)
      : '';

    const vitriHtml = abns.map((x) => `<div><b>${escapeHtml(x.vitri)}</b>${x.gps ? ` <small>(${escapeHtml(x.gps)})</small>` : ''}</div>`).join('');
    const ttHtml = abns.map((x) => `<div>${escapeHtml(x.tinhtrang)}</div>`).join('');
    const bpHtml = abns.map((x) => `<div>${escapeHtml(x.bienphap)}</div>`).join('');
    const gcHtml = abns.map((x) => `<div>${escapeHtml(x.ghichu)}</div>`).join('');

    return `<tr class="${isAbn ? 'row-abn' : ''}">
      ${secTd}${subTd}
      <td>${escapeHtml(hm.item)}</td>
      <td class="c">${escapeHtml(hm.unit)}</td>
      <td class="c bold">${normMark}</td>
      <td class="c bold red">${abnMark}</td>
      <td>${vitriHtml}</td>
      <td>${ttHtml}</td>
      <td>${bpHtml}</td>
      <td>${gcHtml}</td>
    </tr>`;
  }).join('');

  const photosHtml = allPhotos.length ? `
    <div class="page-break"></div>
    <h3 class="appendix-title">PHỤ LỤC HÌNH ẢNH HIỆN TRƯỜNG — ${escapeHtml(report.maPhieu)} (${allPhotos.length} ảnh)</h3>
    <div class="photo-grid">
      ${allPhotos.map((p) => `
        <div class="photo-box">
          <img src="${escapeHtml(p.previewUrl || p.thumbUrl || p.url)}" alt="Ảnh" />
          <div class="photo-cap">${escapeHtml(p.cap)}</div>
        </div>
      `).join('')}
    </div>
  ` : '';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<title>Phiếu KTĐK ${escapeHtml(report.maSheet || report.maPhieu)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: "Times New Roman", serif; font-size: 11.5pt; color: #000; margin: 0; padding: 14px; }
  .no-print { position: sticky; top: 0; background: #0f172a; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; margin: -14px -14px 16px; font-family: sans-serif; font-size: 13px; }
  .no-print button { padding: 7px 14px; border-radius: 7px; border: none; background: #2563eb; color: #fff; font-weight: 700; cursor: pointer; }
  @media print { .no-print { display: none; } body { padding: 0; } }
  .hdr { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .hdr td { vertical-align: top; text-align: center; border: none; padding: 2px; }
  .title { text-align: center; font-size: 15pt; font-weight: 700; margin: 8px 0 10px; text-transform: uppercase; }
  .meta p { margin: 4px 0; }
  .insp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 20px; margin: 4px 0 8px 18px; }
  table.kt { width: 100%; border-collapse: collapse; font-size: 9.8pt; margin-top: 6px; }
  table.kt th, table.kt td { border: 1px solid #000; padding: 3px 5px; vertical-align: middle; }
  table.kt th { background: #e2e8f0; text-align: center; font-weight: 700; }
  .c { text-align: center; }
  .bold { font-weight: 700; }
  .red { color: #b91c1c; }
  .sec-col { font-weight: 700; width: 13%; }
  .sub-col { font-weight: 600; width: 11%; }
  .row-abn { background: #fef2f2; }
  .sign-section { margin-top: 14px; page-break-inside: avoid; }
  .sign-box { border: 1px solid #94a3b8; padding: 8px 12px; margin-bottom: 10px; }
  .sign-cols { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; text-align: center; margin-top: 12px; }
  .sign-name { margin-top: 52px; font-weight: 700; text-transform: uppercase; }
  .page-break { page-break-before: always; }
  .appendix-title { text-align: center; font-size: 13pt; margin: 8px 0 12px; }
  .photo-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .photo-box { border: 1px solid #cbd5e1; padding: 6px; text-align: center; page-break-inside: avoid; }
  .photo-box img { max-width: 100%; max-height: 240px; object-fit: contain; }
  .photo-cap { font-size: 9.5pt; margin-top: 4px; text-align: left; }
</style>
</head>
<body>
  <div class="no-print">
    <span>Bản xem trước Phiếu KTĐK chuẩn EVNHCMC Đội QLLĐ 2 — <b>${escapeHtml(report.maPhieu)}</b></span>
    <button onclick="window.print()">🖨️ In / Lưu PDF (A4 Ngang)</button>
  </div>
  <table class="hdr">
    <tr>
      <td style="width:45%">
        <div>CÔNG TY LƯỚI ĐIỆN CAO THẾ</div>
        <div>THÀNH PHỐ HỒ CHÍ MINH</div>
        <div class="bold">ĐỘI QUẢN LÝ LƯỚI ĐIỆN 2</div>
        <div style="margin-top:4px;">Số phiếu: <b>${escapeHtml(report.soPhieu || '/2026/ĐD-LĐ2')}</b></div>
      </td>
      <td style="width:55%">
        <div class="bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
        <div class="bold" style="text-decoration:underline;">Độc lập - Tự do - Hạnh phúc</div>
        <div style="font-style:italic;margin-top:4px;">TP HCM, ngày ${dt.d} tháng ${dt.mo} năm ${dt.y}</div>
      </td>
    </tr>
  </table>

  <div class="title">PHIẾU KIỂM TRA ĐỊNH KỲ ĐƯỜNG DÂY ${escapeHtml(cap)}</div>

  <div class="meta">
    <p><b>I. Tên đường dây ${escapeHtml(cap)}:</b> ${escapeHtml(report.tenDuongDay)}</p>
    <p><b>II. Đường dây chung trụ:</b> ${escapeHtml(report.duongDayChungTru || 'Không')}</p>
    <p><b>III. Thời gian kiểm tra:</b> Từ ${escapeHtml(report.gioBatDau || '07:30')} đến ${escapeHtml(report.gioKetThuc || '16:30')} ngày ${escapeHtml(report.ngayKiemTra)}</p>
    <p><b>IV. Nhóm kiểm tra (Hoặc cặp công nhân kiểm tra):</b> (${escapeHtml(report.nhomKiemTra || '')})</p>
    <div class="insp-grid">
      ${inspectors.map((p) => `<div>ÔNG: <b>${escapeHtml(p.name)}</b></div><div>Chức danh: ${escapeHtml(p.role)}</div>`).join('')}
    </div>
    <p><b>V. Nhóm kiểm tra tiến hành kiểm tra dọc tuyến đường dây ${escapeHtml(cap)} ${escapeHtml(report.tenDuongDay)}, kết quả ghi nhận:</b></p>
  </div>

  <table class="kt">
    <thead>
      <tr>
        <th colspan="2">Hạng mục chính</th>
        <th>Hạng mục kiểm tra</th>
        <th style="width:52px;">Đơn vị tính</th>
        <th style="width:52px;">Bình thường</th>
        <th style="width:52px;">Bất thường</th>
        <th style="width:12%;">Vị trí (trụ/k.trụ)</th>
        <th style="width:15%;">Tình trạng bất thường</th>
        <th style="width:15%;">Biện pháp đề xuất &amp; thời gian xử lý</th>
        <th style="width:8%;">Ghi chú</th>
      </tr>
      <tr>
        <th colspan="2">1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th>
      </tr>
    </thead>
    <tbody>${bodyRowsHtml}</tbody>
  </table>

  <div class="sign-section">
    <div class="sign-box">
      <b>VI. Nhận xét, đề xuất, kiến nghị của Nhóm kiểm tra:</b>
      <div style="white-space:pre-wrap;margin-top:4px;">${escapeHtml(report.nhanXetNhom || '- Đường dây vận hành bình thường, đảm bảo an toàn.')}</div>
      <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:10.5pt;">
        ${inspectors.map((p) => {
          const wSig = findWorkerSignatureInReport(report, p.name);
          return `<tr>
            <td style="border:none;padding:4px 6px;width:45%;font-weight:700;text-transform:uppercase;">${escapeHtml(p.name)} <span style="font-weight:400;text-transform:none;font-size:9.5pt;">(${escapeHtml(p.role)})</span></td>
            <td style="border:none;padding:4px 6px;width:55%;">Chữ ký: ${renderInlineWorkerSignature(wSig, p.name)}</td>
          </tr>`;
        }).join('')}
      </table>
    </div>
    <div class="sign-box">
      <b>VII. Ý kiến của Tổ Đường Dây:</b>
      <div style="white-space:pre-wrap;margin-top:4px;">${escapeHtml(report.yKienToTruong || '- Nhóm lập kế hoạch kiểm tra/tuần tra định kỳ đúng quy định.')}</div>
    </div>
    <div class="sign-box">
      <b>VIII. Ý kiến của Lãnh đạo Đội QLLĐ 2:</b>
      <div style="white-space:pre-wrap;margin-top:4px;">${escapeHtml(report.yKienLanhDao || '- Nhóm quản lý thực hiện kiểm tra, tuần tra đường dây đúng quy định 1 tháng/lần.')}</div>
    </div>
    <div class="sign-cols">
      <div>
        <div class="bold">ĐẠI DIỆN NHÓM KIỂM TRA</div>
        <div><i>(Ký và ghi rõ họ tên)</i></div>
        ${renderPrintSignatureBox(
          findWorkerSignatureInReport(report, report.chiHuyTrucTiep || (inspectors[0]?.name || '')) || (report.signatures?.workers ? Object.values(report.signatures.workers)[0] : null),
          report.chiHuyTrucTiep || (inspectors[0]?.name || ''),
          { maxHeight: 62 }
        )}
      </div>
      <div>
        <div class="bold">TỔ TRƯỞNG TỔ ĐƯỜNG DÂY</div>
        <div><i>(Ký và ghi rõ họ tên)</i></div>
        ${renderPrintSignatureBox(report.signatures?.toTruong, report.tenToTruong || 'TRẦN NGỌC LÂM', { maxHeight: 66 })}
      </div>
      <div>
        <div class="bold">LÃNH ĐẠO ĐỘI QLLĐ 2</div>
        <div><i>TP HCM, ngày ${dt.d} tháng ${dt.mo} năm ${dt.y}</i></div>
        ${renderPrintSignatureBox(report.signatures?.lanhDao, report.tenLanhDao || 'TRẦN CÔNG ĐẸP', { maxHeight: 66 })}
      </div>
    </div>
  </div>
  ${photosHtml}
</body>
</html>`;

  // Bulletproof in-page full-screen Print/PDF Preview Modal (never blocked by mobile/WebView popup blockers)
  let modal = document.getElementById('ktdkPrintModal');
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'ktdkPrintModal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(15,23,42,0.88);display:flex;flex-direction:column;padding:14px;';
  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px 10px 0 0;border:1px solid rgba(255,255,255,0.12);">
      <div style="font-size:13.5px;font-weight:700;">🖨️ Xem trước Phiếu KTĐK chuẩn EVNHCMC Đội QLLĐ 2 — <span style="color:#93c5fd;">${escapeHtml(report.maPhieu)}</span></div>
      <div style="display:flex;gap:8px;">
        <button type="button" id="ktdkModalPrintBtn" style="padding:7px 14px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;font-size:12.5px;">🖨️ In / Lưu PDF (A4 Ngang)</button>
        <button type="button" id="ktdkModalCloseBtn" style="padding:7px 12px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;font-size:12.5px;">✕ Đóng</button>
      </div>
    </div>
    <iframe id="ktdkPrintFrame" style="flex:1;width:100%;border:none;background:#fff;border-radius:0 0 10px 10px;"></iframe>
  `;
  document.body.appendChild(modal);
  const frame = modal.querySelector('#ktdkPrintFrame');
  frame.srcdoc = html.replace('<div class="no-print">', '<div class="no-print" style="display:none;">');
  modal.querySelector('#ktdkModalPrintBtn').addEventListener('click', () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  });
  modal.querySelector('#ktdkModalCloseBtn').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}
