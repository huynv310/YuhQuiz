/**
 * Danh mục 34 đơn vị hành chính cấp tỉnh Việt Nam sau sắp xếp theo Nghị quyết 202/2025/QH15
 * (06 Thành phố trực thuộc Trung ương + 28 Tỉnh, hiệu lực từ 01/07/2025)
 * kèm 1 nhóm cố định cho khối Đại học / Cao đẳng / Trung tâm GDTX / Tự do.
 */
export const VN_PROVINCES_2025: readonly string[] = [
  // 06 Thành phố trực thuộc Trung ương
  'Thành phố Hà Nội',
  'Thành phố Hồ Chí Minh',
  'Thành phố Hải Phòng',
  'Thành phố Đà Nẵng',
  'Thành phố Cần Thơ',
  'Thành phố Huế',
  // 28 Tỉnh
  'Tỉnh An Giang',
  'Tỉnh Bắc Ninh',
  'Tỉnh Cà Mau',
  'Tỉnh Cao Bằng',
  'Tỉnh Đắk Lắk',
  'Tỉnh Điện Biên',
  'Tỉnh Đồng Nai',
  'Tỉnh Đồng Tháp',
  'Tỉnh Gia Lai',
  'Tỉnh Hà Tĩnh',
  'Tỉnh Hưng Yên',
  'Tỉnh Khánh Hòa',
  'Tỉnh Lai Châu',
  'Tỉnh Lạng Sơn',
  'Tỉnh Lào Cai',
  'Tỉnh Lâm Đồng',
  'Tỉnh Nghệ An',
  'Tỉnh Ninh Bình',
  'Tỉnh Phú Thọ',
  'Tỉnh Quảng Ngãi',
  'Tỉnh Quảng Ninh',
  'Tỉnh Quảng Trị',
  'Tỉnh Sơn La',
  'Tỉnh Tây Ninh',
  'Tỉnh Thái Nguyên',
  'Tỉnh Thanh Hóa',
  'Tỉnh Tuyên Quang',
  'Tỉnh Vĩnh Long',
] as const;

export const OTHER_SCHOOL_GROUP = 'Khối Đại học / Cao đẳng / Khác';

export const PROVINCE_SELECT_OPTIONS: readonly string[] = [
  ...VN_PROVINCES_2025,
  OTHER_SCHOOL_GROUP,
];

function norm(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/^(tinh|thanh pho|tp\.?)\s+/i, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LEGACY_TO_2025: Record<string, string> = {
  // 6 TP trực thuộc TW
  'ha noi': 'Thành phố Hà Nội',
  'ho chi minh': 'Thành phố Hồ Chí Minh',
  'tp hcm': 'Thành phố Hồ Chí Minh',
  'tphcm': 'Thành phố Hồ Chí Minh',
  'binh duong': 'Thành phố Hồ Chí Minh',
  'ba ria vung tau': 'Thành phố Hồ Chí Minh',
  'hai phong': 'Thành phố Hải Phòng',
  'hai duong': 'Thành phố Hải Phòng',
  'da nang': 'Thành phố Đà Nẵng',
  'quang nam': 'Thành phố Đà Nẵng',
  'can tho': 'Thành phố Cần Thơ',
  'hau giang': 'Thành phố Cần Thơ',
  'soc trang': 'Thành phố Cần Thơ',
  'hue': 'Thành phố Huế',
  'thua thien hue': 'Thành phố Huế',

  // 28 Tỉnh
  'tuyen quang': 'Tỉnh Tuyên Quang',
  'ha giang': 'Tỉnh Tuyên Quang',
  'cao bang': 'Tỉnh Cao Bằng',
  'lai chau': 'Tỉnh Lai Châu',
  'lao cai': 'Tỉnh Lào Cai',
  'yen bai': 'Tỉnh Lào Cai',
  'thai nguyen': 'Tỉnh Thái Nguyên',
  'bac kan': 'Tỉnh Thái Nguyên',
  'dien bien': 'Tỉnh Điện Biên',
  'lang son': 'Tỉnh Lạng Sơn',
  'son la': 'Tỉnh Sơn La',
  'phu tho': 'Tỉnh Phú Thọ',
  'vinh phuc': 'Tỉnh Phú Thọ',
  'hoa binh': 'Tỉnh Phú Thọ',
  'bac ninh': 'Tỉnh Bắc Ninh',
  'bac giang': 'Tỉnh Bắc Ninh',
  'quang ninh': 'Tỉnh Quảng Ninh',
  'hung yen': 'Tỉnh Hưng Yên',
  'thai binh': 'Tỉnh Hưng Yên',
  'ninh binh': 'Tỉnh Ninh Bình',
  'ha nam': 'Tỉnh Ninh Bình',
  'nam dinh': 'Tỉnh Ninh Bình',
  'thanh hoa': 'Tỉnh Thanh Hóa',
  'nghe an': 'Tỉnh Nghệ An',
  'ha tinh': 'Tỉnh Hà Tĩnh',
  'quang tri': 'Tỉnh Quảng Trị',
  'quang binh': 'Tỉnh Quảng Trị',
  'quang ngai': 'Tỉnh Quảng Ngãi',
  'kon tum': 'Tỉnh Quảng Ngãi',
  'gia lai': 'Tỉnh Gia Lai',
  'binh dinh': 'Tỉnh Gia Lai',
  'khanh hoa': 'Tỉnh Khánh Hòa',
  'ninh thuan': 'Tỉnh Khánh Hòa',
  'lam dong': 'Tỉnh Lâm Đồng',
  'dak nong': 'Tỉnh Lâm Đồng',
  'binh thuan': 'Tỉnh Lâm Đồng',
  'dak lak': 'Tỉnh Đắk Lắk',
  'phu yen': 'Tỉnh Đắk Lắk',
  'tay ninh': 'Tỉnh Tây Ninh',
  'long an': 'Tỉnh Tây Ninh',
  'dong nai': 'Tỉnh Đồng Nai',
  'binh phuoc': 'Tỉnh Đồng Nai',
  'vinh long': 'Tỉnh Vĩnh Long',
  'ben tre': 'Tỉnh Vĩnh Long',
  'tra vinh': 'Tỉnh Vĩnh Long',
  'dong thap': 'Tỉnh Đồng Tháp',
  'tien giang': 'Tỉnh Đồng Tháp',
  'an giang': 'Tỉnh An Giang',
  'kien giang': 'Tỉnh An Giang',
  'ca mau': 'Tỉnh Cà Mau',
  'bac lieu': 'Tỉnh Cà Mau',
};

/** Ánh xạ tên tỉnh/thành cũ (63 tỉnh) hoặc rút gọn sang tên chuẩn 34 tỉnh/thành 2025. */
export function mapLegacyProvinceTo2025(raw?: string | null): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  if (clean === OTHER_SCHOOL_GROUP) return OTHER_SCHOOL_GROUP;
  const k = norm(clean);
  if (k === 'khoi dai hoc cao dang khac') return OTHER_SCHOOL_GROUP;
  return LEGACY_TO_2025[k] || null;
}
