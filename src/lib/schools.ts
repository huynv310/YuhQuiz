import { supabase } from './supabase';
import { SchoolItem } from '../types/exam';
import { PROVINCE_SELECT_OPTIONS, mapLegacyProvinceTo2025 } from '../constants/vnProvinces';

export interface VnSchoolCatalog {
  provinces: string[];
  schoolsByProvince: Record<string, string[]>;
}

export const SUGGESTED_SCHOOLS: SchoolItem[] = [
  { id: 'local-nk-ltt', name: 'THPT Nguyễn Khuyến - Lê Thánh Tông', province: 'Thành phố Hồ Chí Minh', is_verified: true },
  { id: 'local-td2', name: 'THPT Tam Đảo II', province: 'Tỉnh Phú Thọ', is_verified: true },
  { id: 'local-kn', name: 'THPT Kim Ngọc', province: 'Tỉnh Phú Thọ', is_verified: true },
  { id: 'local-ctq', name: 'THPT Chuyên Tuyên Quang', province: 'Tỉnh Tuyên Quang', is_verified: true },
  { id: 'local-ntmk', name: 'THPT Nguyễn Thị Minh Khai', province: 'Thành phố Hồ Chí Minh', is_verified: true },
  { id: 'local-cva', name: 'THPT Chu Văn An', province: 'Thành phố Hà Nội', is_verified: true },
  { id: 'local-ams', name: 'THPT Chuyên Hà Nội - Amsterdam', province: 'Thành phố Hà Nội', is_verified: true },
  { id: 'local-lhp', name: 'THPT Chuyên Lê Hồng Phong', province: 'Thành phố Hồ Chí Minh', is_verified: true },
  { id: 'local-fpt', name: 'Đại học FPT', province: 'Khối Đại học / Cao đẳng / Khác', is_verified: true },
];

const SCHOOL_ALIASES: Record<string, string> = {
  'td2': 'THPT Tam Đảo II',
  'thpt tam dao ii': 'THPT Tam Đảo II',
  'thpt tam dao 2': 'THPT Tam Đảo II',
  'tam dao 2': 'THPT Tam Đảo II',
  'tam dao ii': 'THPT Tam Đảo II',
  'thpt tam dao': 'THPT Tam Đảo',
  'tam dao': 'THPT Tam Đảo',
  'thpt tam duong': 'THPT Tam Dương',
  'thpt nguyen khuyen le thanh tong': 'THPT Nguyễn Khuyến - Lê Thánh Tông',
  'nguyen khuyen le thanh tong': 'THPT Nguyễn Khuyến - Lê Thánh Tông',
  'nguyen thi minh khai': 'THPT Nguyễn Thị Minh Khai',
  'fpt': 'Đại học FPT',
  'fptu': 'Đại học FPT',
  'fpt university': 'Đại học FPT',
  'dai hoc fpt': 'Đại học FPT',
};

let catalogPromise: Promise<VnSchoolCatalog> | null = null;

/** Nạp lười danh mục 34 tỉnh/thành mới & trường THPT cả nước để giữ bundle ban đầu gọn nhẹ. */
export async function loadVnSchoolCatalog(): Promise<VnSchoolCatalog> {
  if (!catalogPromise) {
    catalogPromise = import('../data/vnSchools.json').then((m) => {
      const data = (m as any).default || m;
      return {
        provinces: data.provinces || [...PROVINCE_SELECT_OPTIONS],
        schoolsByProvince: data.schoolsByProvince || {},
      };
    });
  }
  return catalogPromise;
}

/** Trả về danh sách 34 tỉnh/thành mới + nhóm Đại học/Khác. */
export function getProvinces(): readonly string[] {
  return PROVINCE_SELECT_OPTIONS;
}

/** Chuẩn hóa khóa tìm kiếm trường học (bỏ dấu, chữ thường, gộp khoảng trắng). */
export function normalizeSchoolKey(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Chuẩn hóa tên trường hiển thị phía client (gộp các viết tắt phổ biến như "td2", "Tam Đảo 2" -> "THPT Tam Đảo II"). */
export function canonicalSchoolName(raw?: string | null): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const key = normalizeSchoolKey(clean);
  return SCHOOL_ALIASES[key] || clean;
}

/** Lấy danh sách trường chuẩn thuộc một tỉnh/thành từ catalog client. */
export async function getSchoolsByProvince(province: string): Promise<string[]> {
  if (!province) return [];
  const normProv = mapLegacyProvinceTo2025(province) || province;
  const catalog = await loadVnSchoolCatalog();
  return catalog.schoolsByProvince[normProv] || [];
}

/** Tìm tỉnh/thành tương ứng với tên trường đã có (trả về '' nếu là trường rác / không hợp lệ). */
export async function findProvinceForSchool(schoolName?: string | null): Promise<string> {
  const canonical = canonicalSchoolName(schoolName);
  if (!canonical) return '';
  const targetKey = normalizeSchoolKey(canonical);
  const catalog = await loadVnSchoolCatalog();

  // Ưu tiên tên chuẩn gợi ý nếu trùng tên giữa nhiều tỉnh (vd: THPT Chu Văn An -> Hà Nội)
  const hint = SUGGESTED_SCHOOLS.find((s) => normalizeSchoolKey(s.name) === targetKey);
  if (hint?.province && (catalog.schoolsByProvince[hint.province] || []).some((n) => normalizeSchoolKey(n) === targetKey)) {
    return hint.province;
  }

  for (const prov of catalog.provinces) {
    const list = catalog.schoolsByProvince[prov] || [];
    if (list.some((n) => normalizeSchoolKey(n) === targetKey)) {
      return prov;
    }
  }
  return '';
}

/** Kiểm tra tên trường có thuộc danh mục chuẩn của tỉnh hay không. */
export async function isVerifiedSchoolInProvince(province: string, schoolName: string): Promise<boolean> {
  const list = await getSchoolsByProvince(province);
  const key = normalizeSchoolKey(canonicalSchoolName(schoolName));
  return Boolean(key) && list.some((s) => normalizeSchoolKey(s) === key);
}

/** Tải danh sách trường đã xác thực từ DB theo tỉnh & từ khóa (kèm fallback catalog chuẩn). */
export async function fetchSchools(query = '', province?: string | null): Promise<SchoolItem[]> {
  const qKey = normalizeSchoolKey(query);
  const prov = province ? mapLegacyProvinceTo2025(province) || province : '';

  try {
    const { data, error } = await supabase.rpc('list_schools', {
      p_query: query.trim(),
      p_province: prov || null,
    });
    if (!error && Array.isArray(data) && data.length > 0) {
      return (data as SchoolItem[]).filter((s) => s.is_verified !== false);
    }
  } catch {
    // Fallback sang catalog JSON cục bộ
  }

  const catalog = await loadVnSchoolCatalog();
  const targetProvs = prov ? [prov] : catalog.provinces;
  const out: SchoolItem[] = [];
  for (const p of targetProvs) {
    for (const name of catalog.schoolsByProvince[p] || []) {
      if (!qKey || normalizeSchoolKey(name).includes(qKey)) {
        out.push({ id: `cat-${p}-${normalizeSchoolKey(name)}`, name, province: p, is_verified: true });
      }
      if (out.length >= 300) return out;
    }
  }
  return out;
}

/** Tra cứu trường chuẩn trên DB (tuyệt đối không tự tạo trường mới ngoài danh mục). */
export async function resolveOrCreateSchool(
  name: string,
  knownId?: string | null,
  province?: string | null
): Promise<{ id: string | null; name: string }> {
  const canonical = canonicalSchoolName(name);
  if (!canonical) return { id: null, name: '' };

  if (knownId && !knownId.startsWith('local-') && !knownId.startsWith('cat-')) {
    return { id: knownId, name: canonical };
  }

  try {
    const { data, error } = await supabase.rpc('resolve_or_create_school', {
      p_name: canonical,
      p_province: province || null,
    });
    if (!error && data?.id) {
      return { id: data.id, name: data.name || canonical };
    }
  } catch {
    // Fallback an toàn nếu RPC chưa đồng bộ
  }

  return { id: null, name: canonical };
}
