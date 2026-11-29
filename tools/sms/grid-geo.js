// Geographic Reference Model for Đội QLLĐ 2 (35 official 110kV / 220kV routes & HCMC substations)
// Supports real-time highlighting of active PCT/LCT work segments & contractor construction sites.

export const SUBSTATIONS = {
  TAO_DAN:     { name: 'TBA 110kV Tao Đàn',          lat: 10.7746, lng: 106.6922, volt: '110kV' },
  HOA_HUNG:    { name: 'TBA 110kV Hòa Hưng',         lat: 10.7812, lng: 106.6672, volt: '110kV' },
  TRUONG_DUA:  { name: 'TBA 110kV Trường Đua',       lat: 10.7652, lng: 106.6578, volt: '110kV' },
  CHO_LON:     { name: 'TBA 110kV Chợ Lớn',          lat: 10.7518, lng: 106.6512, volt: '110kV' },
  PHU_DINH:    { name: 'TBA 110kV Phú Định',         lat: 10.7332, lng: 106.6258, volt: '110kV' },
  PHU_LAM:     { name: 'TBA 220/110kV Phú Lâm',      lat: 10.7478, lng: 106.6152, volt: '220/110kV' },
  POUYUEN:     { name: 'TBA 110kV PouYuen',          lat: 10.7586, lng: 106.5974, volt: '110kV' },
  BINH_TAN:    { name: 'TBA 220/110kV Bình Tân',     lat: 10.7755, lng: 106.5938, volt: '220/110kV' },
  TAN_TAO:     { name: 'TBA 110kV Tân Tạo',          lat: 10.7495, lng: 106.5825, volt: '110kV' },
  TAN_TUC:     { name: 'TBA 110kV Tân Túc',          lat: 10.6924, lng: 106.5872, volt: '110kV' },
  BINH_CHANH:  { name: 'TBA 110kV Bình Chánh',       lat: 10.6745, lng: 106.5655, volt: '110kV' },
  NAM_SG2:     { name: 'TBA 110kV Nam Sài Gòn 2',    lat: 10.7082, lng: 106.6458, volt: '110kV' },
  BEN_LUC:     { name: 'TBA 110kV Bến Lức',          lat: 10.6415, lng: 106.4892, volt: '110kV' },
  HUU_THANH:   { name: 'TBA 110kV Udico Hựu Thạnh',  lat: 10.7720, lng: 106.4585, volt: '110kV' },
  VINH_LOC:    { name: 'TBA 110kV Vĩnh Lộc',         lat: 10.8185, lng: 106.5865, volt: '110kV' },
  TAN_BINH_1:  { name: 'TBA 110kV Tân Bình 1',       lat: 10.8124, lng: 106.6328, volt: '110kV' },
  TAN_BINH_2:  { name: 'TBA 110kV Tân Bình 2',       lat: 10.7932, lng: 106.6258, volt: '110kV' },
  TAN_BINH_3:  { name: 'TBA 110kV Tân Bình 3',       lat: 10.8082, lng: 106.6095, volt: '110kV' },
  BA_QUEO:     { name: 'TBA 110kV Bà Quẹo',          lat: 10.8012, lng: 106.6395, volt: '110kV' },
  GO_VAP:      { name: 'TBA 110kV Gò Vấp',           lat: 10.8412, lng: 106.6695, volt: '110kV' },
  BA_DIEM:     { name: 'TBA LĐ Bà Điểm',             lat: 10.8428, lng: 106.6052, volt: '110kV' },
  HOC_MON:     { name: 'TBA 220/110kV Hóc Môn',      lat: 10.8886, lng: 106.5912, volt: '220/110kV' },
  DONG_THANH:  { name: 'TBA 110kV Đông Thạnh',       lat: 10.9095, lng: 106.6345, volt: '110kV' },
  TAN_HIEP:    { name: 'TBA 110kV Tân Hiệp',         lat: 10.9035, lng: 106.5725, volt: '110kV' },
  CAU_BONG:    { name: 'TBA 500/220/110kV Cầu Bông', lat: 10.9465, lng: 106.5515, volt: '220/110kV' },
  TAN_PHU_TRG: { name: 'TBA 110kV Tân Phú Trung',    lat: 10.9585, lng: 106.5305, volt: '110kV' },
  DONG_NAM:    { name: 'TBA 110kV Đông Nam',         lat: 10.9712, lng: 106.6185, volt: '110kV' },
  TAN_QUY:     { name: 'TBA 110kV Tân Quy',          lat: 10.9965, lng: 106.5905, volt: '110kV' },
  PHU_HOA_DG:  { name: 'TBA 110kV Phú Hòa Đông',     lat: 11.0315, lng: 106.5658, volt: '110kV' },
  GO_DAU:      { name: 'TBA 110kV Gò Đậu',           lat: 11.0065, lng: 106.6525, volt: '110kV' },
  TAN_DINH:    { name: 'TBA 220/110kV Tân Định',     lat: 11.1025, lng: 106.6385, volt: '220/110kV' },
  CU_CHI:      { name: 'TBA 110kV Củ Chi',           lat: 10.9852, lng: 106.4895, volt: '110kV' },
  CU_CHI_2:    { name: 'TBA 220/110kV Củ Chi 2',     lat: 11.0165, lng: 106.4785, volt: '220/110kV' },
  BAU_DUNG:    { name: 'TBA 110kV Bàu Đưng',         lat: 11.0645, lng: 106.4495, volt: '110kV' },
  TRANG_BANG:  { name: 'TBA 220/110kV Trảng Bàng',   lat: 11.0455, lng: 106.3825, volt: '220/110kV' }
};

function pt(key, dLat = 0, dLng = 0) {
  const s = SUBSTATIONS[key];
  return [+(s.lat + dLat).toFixed(5), +(s.lng + dLng).toFixed(5)];
}

function mid(k1, k2, biasLat = 0, biasLng = 0) {
  const a = SUBSTATIONS[k1], b = SUBSTATIONS[k2];
  return [+((a.lat + b.lat) / 2 + biasLat).toFixed(5), +((a.lng + b.lng) / 2 + biasLng).toFixed(5)];
}

// Route geometry paths keyed by KTDK_ROUTES id (LD2-N1-01 .. LD2-N4-08)
export const ROUTE_GEOMETRIES = {
  // Nhóm 1 - T.Trường (14 routes)
  'LD2-N1-01': { path: [pt('CHO_LON'), mid('CHO_LON', 'TRUONG_DUA', 0.002, -0.002), pt('TRUONG_DUA')], kw: ['trường đua', 'chợ lớn', 'tđ-cl'] },
  'LD2-N1-02': { path: [mid('CHO_LON', 'TRUONG_DUA', 0.004, -0.005), [10.785, 106.647], pt('BA_QUEO')], kw: ['bà quẹo', 'nr bq', 'nhánh rẽ bà quẹo'] },
  'LD2-N1-03': { path: [pt('TAO_DAN'), mid('TAO_DAN', 'HOA_HUNG', 0.002, 0.001), pt('HOA_HUNG')], kw: ['tao đàn', 'hòa hưng', 'tđ-hh'] },
  'LD2-N1-04': { path: [pt('TAO_DAN'), [10.769, 106.676], pt('TRUONG_DUA')], kw: ['tao đàn', 'trường đua', 'tđ-tđ'] },
  'LD2-N1-05': { path: [pt('PHU_LAM'), [10.749, 106.633], pt('CHO_LON')], kw: ['phú lâm', 'chợ lớn', 'pl-cl'] },
  'LD2-N1-06': { path: [pt('HOC_MON'), [10.865, 106.599], pt('BA_DIEM'), [10.808, 106.601], pt('BINH_TAN')], kw: ['hóc môn', 'bà điểm', 'bình tân', 'hm-lđ-bt'] },
  'LD2-N1-07': { path: [[10.858, 106.612], [10.844, 106.620], [10.831, 106.627]], kw: ['t46', 't48', 'hmntb1'] },
  'LD2-N1-08': { path: [pt('BINH_TAN'), [10.798, 106.589], pt('VINH_LOC')], kw: ['bình tân', 'vĩnh lộc', 'bt-vl'] },
  'LD2-N1-09': { path: [pt('TAN_BINH_1'), mid('TAN_BINH_1', 'TAN_BINH_3', 0.003, 0), pt('TAN_BINH_3')], kw: ['tân bình 3', 'tân bình 1', 'tb3-tb1'] },
  'LD2-N1-10': { path: [pt('BINH_TAN'), [10.792, 106.602], pt('TAN_BINH_3')], kw: ['bình tân', 'tân bình 3', 'bt-tb3'] },
  'LD2-N1-11': { path: [pt('HOC_MON'), [10.869, 106.626], [10.855, 106.652], pt('GO_VAP')], kw: ['hóc môn', 'gò vấp', 'hm-gv'] },
  'LD2-N1-12': { path: [pt('PHU_LAM', 0, -0.002), [10.761, 106.603], pt('BINH_TAN', 0, -0.002)], kw: ['trụ 76', 'phú lâm', 'bình tân', 'bt-t76'] },
  'LD2-N1-13': { path: [pt('PHU_LAM'), pt('POUYUEN'), [10.777, 106.612], pt('TAN_BINH_2')], kw: ['pouyuen', 'tân bình 2', 'pl-tb2'] },
  'LD2-N1-14': { path: [pt('BINH_TAN'), [10.789, 106.618], pt('BA_QUEO')], kw: ['bình tân', 'bà quẹo', 'bt-bq', 'tân bình 2'] },

  // Nhóm 2 - Khoa (5 routes)
  'LD2-N2-01': { path: [pt('BINH_CHANH'), [10.688, 106.604], pt('NAM_SG2')], kw: ['bình chánh', 'nam sài gòn', 'bc-nsg2', 't13'] },
  'LD2-N2-02': { path: [pt('PHU_LAM'), [10.708, 106.565], [10.672, 106.528], pt('BEN_LUC')], kw: ['phú lâm', 'bến lức', 'pl-bl'] },
  'LD2-N2-03': { path: [pt('PHU_LAM'), mid('PHU_LAM', 'PHU_DINH', -0.002, 0.003), pt('PHU_DINH')], kw: ['phú lâm', 'phú định', 'pl-pđ'] },
  'LD2-N2-04': { path: [pt('PHU_LAM'), [10.758, 106.548], [10.766, 106.501], pt('HUU_THANH')], kw: ['hựu thạnh', 'udico', 'pl-ht'] },
  'LD2-N2-05': { path: [pt('TAN_TAO'), [10.722, 106.584], pt('TAN_TUC')], kw: ['tân tạo', 'tân túc', 'tt-ttao'] },

  // Nhóm 3 - Nhã (8 routes)
  'LD2-N3-01': { path: [pt('CAU_BONG'), [10.925, 106.562], pt('TAN_HIEP')], kw: ['cầu bông', 'tân hiệp', 'cb-th'] },
  'LD2-N3-02': { path: [pt('CAU_BONG'), [10.958, 106.586], pt('DONG_NAM'), [10.989, 106.636], pt('GO_DAU')], kw: ['cầu bông', 'đông nam', 'gò đậu', 'cb-đn-gđ', 'đn2', 'đn1'] },
  'LD2-N3-03': { path: [pt('HOC_MON'), [10.928, 106.606], pt('DONG_NAM')], kw: ['hóc môn', 'đông nam', 'hm-đn', 't48'] },
  'LD2-N3-04': { path: [pt('PHU_HOA_DG'), [11.015, 106.579], pt('TAN_QUY'), [11.045, 106.615], pt('TAN_DINH')], kw: ['phú hòa đông', 'tân quy', 'tân định', 'phđ-tq', 'hóc môn - tân quy', 't3 đến t6a', 't6a đến t9a'] },
  'LD2-N3-05': { path: [pt('TAN_DINH'), [11.055, 106.647], pt('GO_DAU')], kw: ['tân định', 'gò đậu', 'tđ-gđ', '200a'] },
  'LD2-N3-06': { path: [pt('HOC_MON'), [10.899, 106.612], pt('DONG_THANH')], kw: ['hóc môn', 'đông thạnh', 'hm-đt'] },
  'LD2-N3-07': { path: [pt('CAU_BONG'), mid('CAU_BONG', 'TAN_PHU_TRG', 0.002, -0.002), pt('TAN_PHU_TRG')], kw: ['cầu bông', 'tân phú trung', 'cb-tpt', 'xuân thới sơn'] },
  'LD2-N3-08': { path: [pt('HOC_MON', 0.012, 0.005), [10.945, 106.595], pt('TAN_QUY')], kw: ['hóc môn - tân quy', 'hóc môn', 'tân quy', '48-11a', 't6a', 't9a', 't3 đến t6a'] },

  // Nhóm 4 - Sơn (8 routes)
  'LD2-N4-01': { path: [pt('CAU_BONG'), [10.971, 106.571], pt('TAN_QUY')], kw: ['cầu bông', 'tân quy', 'nre cb-tq', 't20'] },
  'LD2-N4-02': { path: [pt('CU_CHI_2'), [11.042, 106.463], pt('BAU_DUNG')], kw: ['củ chi 2', 'bàu đưng', 'cc2-bđ'] },
  'LD2-N4-03': { path: [pt('CU_CHI_2'), [11.031, 106.432], pt('TRANG_BANG')], kw: ['củ chi 2', 'trảng bàng', 'cc2-tb'] },
  'LD2-N4-04': { path: [pt('CU_CHI_2'), mid('CU_CHI_2', 'CU_CHI', -0.002, 0.003), pt('CU_CHI')], kw: ['củ chi 2', 'củ chi', 'cc2-cc'] },
  'LD2-N4-05': { path: [pt('GO_DAU'), [11.022, 106.609], pt('PHU_HOA_DG'), [11.012, 106.576], pt('TAN_QUY')], kw: ['gò đậu - phú hòa đông', 'gò đậu', 'phú hòa đông', '210a'] },
  'LD2-N4-06': { path: [pt('CAU_BONG', 0.003, -0.003), [10.982, 106.516], pt('CU_CHI_2', 0.003, -0.003)], kw: ['cầu bông', 'củ chi 2', 'cb-cc 220kv', 't50'] },
  'LD2-N4-07': { path: [pt('CU_CHI_2', 0.003, 0), [11.038, 106.430], pt('TRANG_BANG', 0.003, 0)], kw: ['trảng bàng', '34b', 'cc2-tb 220kv'] },
  'LD2-N4-08': { path: [pt('TAN_DINH', 0, -0.004), [11.061, 106.558], pt('CU_CHI_2', 0.004, 0.002)], kw: ['tân định', 'củ chi 2', '34a', 'tđ-cc2'] }
};

function normText(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ');
}

export function matchTaskToRouteIds(taskText) {
  const low = normText(taskText);
  if (!low) return [];
  const hits = [];

  // High-precision corridor matching first
  if (low.includes('hóc môn') && low.includes('tân quy')) return ['LD2-N3-08', 'LD2-N3-04'];
  if (low.includes('gò đậu') && low.includes('phú hòa đông')) return ['LD2-N4-05'];
  if (low.includes('củ chi 2') && low.includes('bàu đưng')) return ['LD2-N4-02'];
  if (low.includes('cầu bông') && low.includes('củ chi 2')) return ['LD2-N4-06'];
  if (low.includes('củ chi 2') && low.includes('34a')) return ['LD2-N4-08', 'LD2-N4-07'];
  if (low.includes('củ chi 2') && low.includes('củ chi')) return ['LD2-N4-04'];
  if (low.includes('bình tân') && low.includes('tân bình')) return ['LD2-N1-10', 'LD2-N1-09'];
  if (low.includes('tân bình 2') && low.includes('bà quẹo')) return ['LD2-N1-14'];
  if (low.includes('gò vấp') && low.includes('hóc môn')) return ['LD2-N1-11', 'LD2-N1-06'];
  if (low.includes('bình chánh')) return ['LD2-N2-01'];
  if (low.includes('đông nam') && low.includes('t48')) return ['LD2-N3-03'];
  if (low.includes('đn2') && low.includes('đn1')) return ['LD2-N3-02'];
  if (low.includes('cầu bông') && low.includes('tân phú trung')) return ['LD2-N3-07'];
  if (low.includes('210a')) return ['LD2-N4-05'];

  // Fallback keyword score
  for (const [rid, geo] of Object.entries(ROUTE_GEOMETRIES)) {
    const score = (geo.kw || []).reduce((acc, k) => acc + (low.includes(k) ? 1 : 0), 0);
    if (score >= 2) hits.push(rid);
  }
  if (!hits.length) {
    for (const [rid, geo] of Object.entries(ROUTE_GEOMETRIES)) {
      if ((geo.kw || []).some((k) => k.length >= 6 && low.includes(k))) {
        hits.push(rid);
        if (hits.length >= 2) break;
      }
    }
  }
  return hits;
}

export function getRouteMidpoint(routeId) {
  const geo = ROUTE_GEOMETRIES[routeId];
  if (!geo || !geo.path || !geo.path.length) return [10.89, 106.59];
  const p = geo.path[Math.floor(geo.path.length / 2)];
  return [p[0], p[1]];
}
