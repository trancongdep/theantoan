/**
 * docx-builder.js — Chế độ 1: Xuất báo cáo .docx trực tiếp tại trình duyệt bằng docx.js
 * Tải ảnh base64 từ Drive_File_ID qua GAS endpoint, tự động xoay đúng chiều EXIF bằng Canvas,
 * ghép 2 ảnh cạnh nhau nếu cùng Nhom_Ghep_Anh, và xuất file .docx chuẩn A4.
 */
window.DocxBuilder = (function () {
  /**
   * Chuẩn hóa ảnh qua Canvas (trình duyệt hiện đại tự động áp dụng EXIF orientation
   * khi vẽ <img> lên Canvas -> xuất JPEG chuẩn chiều & tối ưu dung lượng).
   */
  async function normalizeImageForDocx(dataUrl, maxWidth = 900) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.naturalWidth);
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(async blob => {
          const buf = await blob.arrayBuffer();
          resolve({ bytes: new Uint8Array(buf), width: w, height: h });
        }, 'image/jpeg', 0.85);
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function fetchNormalizedImage(fileId) {
    try {
      const res = await window.ApiClient.getImageBase64(fileId);
      if (!res.ok || !res.dataUrl) return null;
      return await normalizeImageForDocx(res.dataUrl);
    } catch (e) {
      console.warn('Không tải được ảnh', fileId, e);
      return null;
    }
  }

  function groupPairs(list) {
    const used = new Set();
    const groups = [];
    for (let i = 0; i < list.length; i++) {
      if (used.has(i)) continue;
      const g = [list[i]];
      used.add(i);
      const pairKey = (list[i].Nhom_Ghep_Anh || '').trim();
      if (pairKey) {
        for (let j = i + 1; j < list.length; j++) {
          if (!used.has(j) && (list[j].Nhom_Ghep_Anh || '').trim() === pairKey) {
            g.push(list[j]);
            used.add(j);
            break;
          }
        }
      }
      groups.push(g);
    }
    return groups;
  }

  async function exportBrowserDocx(records, coSoLabel, onProgress) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, ImageRun, WidthType, AlignmentType } = window.docx;

    const visible = records.filter(r => r.Hien_Thi_Trong_Docx === 'CO');
    const highlights = visible.filter(r => r.Xep_Loai === 'Đạt chuẩn' || (r.Diem_Sang_An_Toan || '').trim() !== '');
    const issues = visible.filter(r => r.Xep_Loai !== 'Đạt chuẩn' && r.Xep_Loai !== 'Loại bỏ PPE');

    const children = [
      new Paragraph({
        text: 'BÁO CÁO THẨM ĐỊNH AN TOÀN ĐIỆN & HSE CÔNG NGHIỆP — DỰ ÁN DE HEUS 2026',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER
      }),
      new Paragraph({
        children: [
          new TextRun({ text: `Cơ sở: ${coSoLabel || 'Tất cả cơ sở'} | Ngày xuất: ${new Date().toLocaleString('vi-VN')}`, italics: true })
        ]
      }),
      new Paragraph({ text: '1. CÁC ĐIỂM SÁNG AN TOÀN CẦN LAN RỘNG', heading: HeadingLevel.HEADING_2 })
    ];

    let done = 0;
    const total = highlights.length + issues.length;

    for (let i = 0; i < highlights.length; i++) {
      const rec = highlights[i];
      if (onProgress) onProgress(`Đang tải ảnh điểm sáng ${++done}/${total}...`);
      children.push(new Paragraph({
        children: [new TextRun({ text: `1.${i + 1}. [${rec.Ma_Ghi_Nhan}] ${rec.Phan_Khu_Vi_Tri || rec.Thu_Muc} (${rec.Co_So})`, bold: true })]
      }));
      children.push(new Paragraph({ text: `Điểm sáng: ${rec.Diem_Sang_An_Toan || rec.Chu_Thich_Anh_Docx || ''}` }));
      const img = await fetchNormalizedImage(rec.Drive_File_ID);
      if (img) {
        const w = 420;
        const h = Math.round((img.height / img.width) * w);
        children.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new ImageRun({ data: img.bytes, transformation: { width: w, height: h } })]
        }));
      }
    }

    children.push(new Paragraph({ text: '2. CHI TIẾT CÁC TỒN TẠI MẤT AN TOÀN THEO TỪNG PHÂN KHU', heading: HeadingLevel.HEADING_2 }));
    const grouped = groupPairs(issues);

    for (let i = 0; i < grouped.length; i++) {
      const grp = grouped[i];
      const p = grp[0];
      children.push(new Paragraph({
        children: [new TextRun({ text: `2.${i + 1}. [${p.Xep_Loai}] ${p.Phan_Khu_Vi_Tri || p.Thu_Muc} — ${p.Co_So}`, bold: true })]
      }));

      if (grp.length >= 2) {
        const cells = [];
        for (let c = 0; c < 2; c++) {
          if (onProgress) onProgress(`Đang tải cặp ảnh ${++done}/${total}...`);
          const img = await fetchNormalizedImage(grp[c].Drive_File_ID);
          const cellChildren = [];
          if (img) {
            const w = 240;
            const h = Math.round((img.height / img.width) * w);
            cellChildren.push(new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new ImageRun({ data: img.bytes, transformation: { width: w, height: h } })]
            }));
          }
          cellChildren.push(new Paragraph({ text: grp[c].Chu_Thich_Anh_Docx || grp[c].Ten_Anh }));
          cells.push(new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: cellChildren }));
        }
        children.push(new Table({ rows: [new TableRow({ children: cells })], width: { size: 100, type: WidthType.PERCENTAGE } }));
      } else {
        if (onProgress) onProgress(`Đang tải ảnh tồn tại ${++done}/${total}...`);
        const img = await fetchNormalizedImage(p.Drive_File_ID);
        if (img) {
          const w = 420;
          const h = Math.round((img.height / img.width) * w);
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new ImageRun({ data: img.bytes, transformation: { width: w, height: h } })]
          }));
        }
      }

      const fields = [
        ['Mã / Thời gian / GPS', `${p.Ma_Ghi_Nhan} | ${p.Thoi_Gian_Chup} | ${p.Toa_Do_GPS || 'N/A'}`],
        ['Phân quyền trách nhiệm', p.Phan_Quyen_Trach_Nhiem || ''],
        ['Ghi nhận mất an toàn', p.Ghi_Nhan_Mat_An_Toan || ''],
        ['VBPL (Hiệu lực 12/2026)', p.Trich_Dan_VBPL || ''],
        ['QCVN', p.Trich_Dan_QCVN || ''],
        ['TCVN / Quốc tế', p.Trich_Dan_TCVN_Quoc_Te || ''],
        ['Tiêu chuẩn De Heus', p.Trich_Dan_Tieu_Chuan_De_Heus || ''],
        ['Chế tài VPHC / Hình sự', p.Che_Tai_VPHC_Hinh_Su || ''],
        ['Biện pháp khắc phục', p.Bien_Phap_Khac_Phuc || '']
      ];
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: fields.map(([k, v]) => new TableRow({
          children: [
            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: k, bold: true })] })] }),
            new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: v })] })
          ]
        }))
      }));
    }

    children.push(new Paragraph({ text: '3. BẢNG TỔNG HỢP LỘ TRÌNH P0–P1–P2 & KIẾN NGHỊ CHỦ ĐẦU TƯ', heading: HeadingLevel.HEADING_2 }));
    const summaryHeader = new TableRow({
      children: ['Mã', 'Cơ sở', 'Phân khu', 'Mức độ', 'Trách nhiệm', 'Khắc phục'].map(t =>
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t, bold: true })] })] })
      )
    });
    const summaryRows = issues.map(r => new TableRow({
      children: [r.Ma_Ghi_Nhan, r.Co_So, r.Phan_Khu_Vi_Tri || r.Thu_Muc, r.Xep_Loai, r.Phan_Quyen_Trach_Nhiem, r.Bien_Phap_Khac_Phuc || '']
        .map(v => new TableCell({ children: [new Paragraph({ text: String(v || '') })] }))
    }));
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [summaryHeader, ...summaryRows] }));

    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    const filename = `Bao_Cao_ATD_De_Heus_2026_${new Date().toISOString().slice(0, 10)}.docx`;
    window.saveAs(blob, filename);
  }

  return { exportBrowserDocx };
})();
