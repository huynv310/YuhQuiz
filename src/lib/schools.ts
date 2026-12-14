import { supabase } from './supabase';
import { SchoolItem } from '../types/exam';

export const SUGGESTED_SCHOOLS: SchoolItem[] = [
  { id: 'local-nk-ltt', name: 'THPT Nguyễn Khuyến - Lê Thánh Tông', is_verified: true },
  { id: 'local-td2', name: 'THPT Tam Đảo 2', is_verified: true },
  { id: 'local-kn', name: 'THPT Kim Ngọc', is_verified: true },
  { id: 'local-ctq', name: 'THPT Chuyên Tuyên Quang', is_verified: true },
  { id: 'local-ntmk', name: 'THPT Nguyễn Thị Minh Khai', is_verified: true },
  { id: 'local-cva', name: 'THPT Chu Văn An', is_verified: true },
  { id: 'local-ams', name: 'THPT Chuyên Hà Nội - Amsterdam', is_verified: true },
  { id: 'local-lhp', name: 'THPT Lê Hồng Phong', is_verified: true },
  { id: 'local-fptu', name: 'FPT University', is_verified: true },
];

const SCHOOL_ALIASES: Record<string, string> = {
  'td2': 'THPT Tam Đảo 2',
  'thpt tam dao ii': 'THPT Tam Đảo 2',
  'tam dao 2': 'THPT Tam Đảo 2',
  'thpt nguyen khuyen le thanh tong': 'THPT Nguyễn Khuyến - Lê Thánh Tông',
  'nguyen khuyen le thanh tong': 'THPT Nguyễn Khuyến - Lê Thánh Tông',
  'fpt': 'FPT University',
  'fptu': 'FPT University',
};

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

/** Chuẩn hóa tên trường hiển thị phía client (gộp các viết tắt phổ biến như "td2", "Tam Đảo II"). */
export function canonicalSchoolName(raw?: string | null): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const key = normalizeSchoolKey(clean);
  return SCHOOL_ALIASES[key] || clean;
}

/** Tải danh sách trường gợi ý từ DB (kèm fallback danh mục mặc định nếu RPC chưa có). */
export async function fetchSchools(query = ''): Promise<SchoolItem[]> {
  const qKey = normalizeSchoolKey(query);
  try {
    const { data, error } = await supabase.rpc('list_schools', { p_query: query.trim() });
    if (!error && Array.isArray(data) && data.length > 0) {
      return data as SchoolItem[];
    }
  } catch {
    // Fallback an toàn khi môi trường chưa chạy migration mới
  }

  return SUGGESTED_SCHOOLS.filter(
    (s) => !qKey || normalizeSchoolKey(s.name).includes(qKey)
  );
}

/** Chuẩn hóa hoặc tạo trường mới trên DB qua RPC, trả về { id, name }. */
export async function resolveOrCreateSchool(
  name: string,
  knownId?: string | null
): Promise<{ id: string | null; name: string }> {
  const canonical = canonicalSchoolName(name);
  if (!canonical) return { id: null, name: '' };

  if (knownId && !knownId.startsWith('local-')) {
    return { id: knownId, name: canonical };
  }

  try {
    const { data, error } = await supabase.rpc('resolve_or_create_school', {
      p_name: canonical,
    });
    if (!error && data?.id) {
      return { id: data.id, name: data.name || canonical };
    }
  } catch {
    // Fallback khi backend chưa cập nhật migration
  }

  return { id: null, name: canonical };
}
