/**
 * Bộ từ điển Trích dẫn Pháp lý & Tiêu chuẩn An toàn Điện — HSE Công nghiệp
 * Cập nhật hiệu lực đến 12/2026 + Bộ lọc cảnh báo đỏ văn bản hết hiệu lực.
 */
window.LEGAL_DICT = {
  vbpl: {
    targetField: 'fVBPL',
    items: [
      'Luật Điện lực 61/2024/QH15',
      'NĐ 62/2025/NĐ-CP (An toàn điện)',
      'TT 02/2025/TT-BCT (Bảo vệ an toàn công trình điện lực)',
      'NĐ 133/2026/NĐ-CP (Điều 17 — Xử phạt VPHC lĩnh vực điện lực)',
      'NĐ 283/2026/NĐ-CP (Điều 32–33 — Xử phạt VPHC ATVSLĐ)',
      'NĐ 106/2025/NĐ-CP (SĐ NĐ 69 & 347/2026 — Xử phạt PCCC)',
      'BLHS 2015 (Đ.295 Vi phạm quy định ATVSLĐ)',
      'BLHS 2015 (Đ.313 Vi phạm quy định PCCC)',
      'BLHS 2015 (Đ.128, Đ.129 Vô ý làm chết người)'
    ]
  },
  qcvn: {
    targetField: 'fQCVN',
    items: [
      'QCVN 25:2025/BCT (Quy chuẩn kỹ thuật quốc gia về An toàn điện)',
      'QCVN 25:2025/BCT — Phụ lục A (Khoảng cách an toàn phóng điện)',
      'QCVN 25:2025/BCT — Phụ lục B (Tiếp địa & đẳng thế)',
      'QCVN 25:2025/BCT — Phụ lục C (Trang bị phương tiện bảo vệ)',
      'QCVN 06:2022/BXD & SĐ 1:2023 (An toàn cháy cho nhà và công trình)'
    ]
  },
  tcvn: {
    targetField: 'fTCVN',
    items: [
      'TCVN 9358:2012 (Lắp đặt hệ thống nối đất thiết bị — R ≤ 4 Ω)',
      'TCVN 9385:2012 (Chống sét cho công trình xây dựng — R ≤ 10 Ω)',
      'TCVN 7447 (Hệ thống lắp đặt điện hạ áp)',
      'IEC 60529 (Cấp bảo vệ vỏ tủ IP2X, IP65/IP67)',
      'IEC 61439 (Tủ điện đóng cắt và điều khiển hạ áp)',
      'IEC 60079 (Thiết bị điện trong môi trường khí/bụi nổ)',
      'NFPA 77 (Kiểm soát tĩnh điện công nghiệp)',
      'NFPA 660 (Tiêu chuẩn bụi cháy nổ công nghiệp)'
    ]
  },
  deheus: {
    targetField: 'fDeHeus',
    items: [
      'De Heus VN-HSQD04 (Quy định An toàn Điện nội bộ)',
      'De Heus Biểu mẫu 31F15–31F45 (Kiểm tra định kỳ tủ điện & tiếp địa)',
      'De Heus Phụ lục PL01–PL05a (Tiêu chuẩn lắp đặt & LOTO)',
      'De Heus Tiêu chuẩn EWS (Electrical Warning System)',
      'De Heus Tiêu chuẩn IP65 cho khu vực ẩm ướt / bụi cám'
    ]
  },
  chetai: {
    targetField: 'fCheTai',
    items: [
      'Phạt tiền theo Điều 17 NĐ 133/2026/NĐ-CP (An toàn điện)',
      'Phạt tiền theo Điều 32–33 NĐ 283/2026/NĐ-CP (ATVSLĐ)',
      'Phạt tiền / đình chỉ theo NĐ 106/2025/NĐ-CP (SĐ NĐ 69 & 347/2026)',
      'Truy cứu TNHS theo Đ.295, Đ.313, Đ.128, Đ.129 BLHS 2015 nếu gây hậu quả nghiêm trọng'
    ]
  }
};

/**
 * Danh sách văn bản HẾT HIỆU LỰC bắt buộc cảnh báo đỏ nếu còn sót.
 */
window.DEPRECATED_PATTERNS = [
  { label: 'QCVN 01:2020/BCT (đã thay bằng QCVN 25:2025/BCT)', regex: /QCVN\s*01\s*:\s*2020\s*\/?\s*BCT/i },
  { label: '11-TCN-18-2006 (hết hiệu lực)', regex: /11[\s-]*TCN[\s-]*18[\s-]*2006/i },
  { label: 'NĐ 134/2013 (đã thay bằng NĐ 133/2026/NĐ-CP)', regex: /NĐ\s*134\s*\/\s*2013/i },
  { label: 'NĐ 17/2022 (đã thay bằng NĐ 133/2026/NĐ-CP)', regex: /NĐ\s*17\s*\/\s*2022/i },
  { label: 'NĐ 12/2022 (đã thay bằng NĐ 283/2026/NĐ-CP)', regex: /NĐ\s*12\s*\/\s*2022/i },
  { label: 'TT 05/2021/TT-BCT (đã thay bằng TT 02/2025/TT-BCT)', regex: /TT\s*05\s*\/\s*2021/i },
  { label: 'NFPA 652 (đã hợp nhất vào NFPA 660)', regex: /NFPA\s*652/i }
];

window.scanDeprecatedCitations = function (text) {
  const hits = [];
  (window.DEPRECATED_PATTERNS || []).forEach(p => {
    if (p.regex.test(text || '')) hits.push(p.label);
  });
  return hits;
};
