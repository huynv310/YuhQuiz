/**
 * Script thu thập danh mục trường THPT trên toàn quốc theo 34 tỉnh/thành mới (NQ 202/2025/QH15),
 * chuẩn hóa tên chính thức (gồm THPT Tam Đảo II thuộc Tỉnh Phú Thọ) và xuất ra:
 *   1. src/data/vnSchools.json (danh mục chuẩn gọn nhẹ cho frontend)
 *   2. supabase/migrations/20261215_vn_provinces_schools_strict.sql
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PROVINCE_SOURCES = [
  ['Thành phố Hà Nội', [
    'ma-so-cac-truong-thpt-cong-lap-tp-ha-noi-nam-hoc-2026-2027.jsp',
    'danh-sach-cac-truong-thpt-cong-lap-o-ha-noi.jsp',
    'danh-sach-cac-truong-thpt-dan-lap-o-ha-noi.jsp',
    'danh-sach-cac-truong-thpt-tu-thuc-o-ha-noi.jsp',
    'ma-tp-ha-noi.jsp',
  ]],
  ['Thành phố Hồ Chí Minh', ['ma-tp-ho-chi-minh.jsp']],
  ['Thành phố Hải Phòng', ['ma-tp-hai-phong.jsp']],
  ['Thành phố Đà Nẵng', ['ma-tp-da-nang.jsp']],
  ['Thành phố Cần Thơ', ['ma-tinh-can-tho.jsp']],
  ['Thành phố Huế', ['ma-tinh-thua-thien-hue.jsp']],
  ['Tỉnh An Giang', ['ma-tinh-an-giang.jsp']],
  ['Tỉnh Bắc Ninh', ['ma-tinh-bac-ninh.jsp']],
  ['Tỉnh Cà Mau', ['ma-tinh-ca-mau.jsp']],
  ['Tỉnh Cao Bằng', ['ma-tinh-cao-bang.jsp']],
  ['Tỉnh Đắk Lắk', ['ma-tinh-dak-lak.jsp']],
  ['Tỉnh Điện Biên', ['ma-tinh-dien-bien.jsp']],
  ['Tỉnh Đồng Nai', ['ma-tinh-dong-nai.jsp']],
  ['Tỉnh Đồng Tháp', ['ma-tinh-dong-thap.jsp']],
  ['Tỉnh Gia Lai', ['ma-tinh-gia-lai.jsp']],
  ['Tỉnh Hà Tĩnh', ['ma-tinh-ha-tinh.jsp']],
  ['Tỉnh Hưng Yên', ['ma-tinh-hung-yen.jsp']],
  ['Tỉnh Khánh Hòa', ['ma-tinh-khanh-hoa.jsp']],
  ['Tỉnh Lai Châu', ['ma-tinh-lai-chau.jsp']],
  ['Tỉnh Lạng Sơn', ['ma-tinh-lang-son.jsp']],
  ['Tỉnh Lào Cai', ['ma-tinh-lao-cai.jsp']],
  ['Tỉnh Lâm Đồng', ['ma-tinh-lam-dong.jsp']],
  ['Tỉnh Nghệ An', ['ma-tinh-nghe-an.jsp']],
  ['Tỉnh Ninh Bình', ['ma-tinh-ninh-binh.jsp']],
  ['Tỉnh Phú Thọ', ['ma-tinh-phu-tho.jsp']],
  ['Tỉnh Quảng Ngãi', ['ma-tinh-quang-ngai.jsp']],
  ['Tỉnh Quảng Ninh', ['ma-tinh-quang-ninh.jsp']],
  ['Tỉnh Quảng Trị', ['ma-tinh-quang-tri.jsp']],
  ['Tỉnh Sơn La', ['ma-tinh-son-la.jsp']],
  ['Tỉnh Tây Ninh', ['ma-tinh-tay-ninh.jsp']],
  ['Tỉnh Thái Nguyên', ['ma-tinh-thai-nguyen.jsp']],
  ['Tỉnh Thanh Hóa', ['ma-tinh-thanh-hoa.jsp']],
  ['Tỉnh Tuyên Quang', ['ma-tinh-tuyen-quang.jsp']],
  ['Tỉnh Vĩnh Long', ['ma-tinh-vinh-long.jsp']],
];

const OTHER_GROUP = 'Khối Đại học / Cao đẳng / Khác';
const OTHER_SCHOOLS = [
  'Đại học FPT',
  'Đại học / Cao đẳng khác',
  'Trung tâm GDTX / Thí sinh tự do',
];

function decodeHtml(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;|&#8211;|&mdash;|&#8212;/g, ' - ')
    .replace(/&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normKey(raw) {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const EXCLUDE_RE = /^(Sở\s+GD|Sở\s+Giáo\s+dục|Trung\s+tâm\s+(?:GD|Giáo\s+dục|Kỹ\s+thuật)|TTGDTX|GDNN|Học\s+ở\s+nước\s+ngoài|Quân\s+nhân|Công\s+an|Thí\s+sinh\s+tự\s+do|Cục\s+Nhà\s+trường|Phường\s+|Xã\s+|Thị\s+trấn\s+|Quận\s+|Huyện\s+|Dự\s+bị\s+[Đđ]ại\s+học|(?:Trường\s+)?(?:Cao\s+đẳng|Trung\s+cấp|Đại\s+học|CĐ|TC|ĐH)\b)/i;
const EXCLUDE_CONTAINS_RE = /(Khu\s+vực|\bKV\s*\d|\b2NT\b|\(\s*(?:Hệ\s+)?GDTX\s*\)|\bTHPT\s+bán\s+công\b|Giáo\s+dục\s+thường\s+xuyên|GDNN\s*-\s*GDTX|TTGDTX|Trung\s+cấp\s+nghề|Cao\s+đẳng\s+nghề|Dự\s+bị\s+Đại\s+học|Bổ\s+túc\s+văn\s+hóa|Năng\s+khiếu\s+TDTT|Năng\s+khiếu\s+Nghệ\s+thuật|Thí\s+sinh\s+tự\s+do|Quân\s+nhân|Công\s+an|Học\s+ở\s+nước\s+ngoài|Cụm\s+thi|Đối\s+tượng\s+ưu\s+tiên)/i;
const INCLUDE_RE = /(THPT|Trung\s+học\s+phổ\s+thông|THCS\s*(?:và|&|-)\s*THPT|TH[\s,&-]+THCS[\s,&-]+THPT|PTDTNT|DTNT|Phổ\s+thông|PTTH|Tiểu\s+học.*THPT|Liên\s+cấp|Cấp\s+2[\s,-]*3|Cấp\s+II[\s,-]*III)/i;

const FORMER_PROVINCE_RE = /^\s*(Quảng\s*Bình|Quảng\s*Trị|Cần\s*Thơ|Hậu\s*Giang|Sóc\s*Trăng|Bạc\s*Liêu|Bình\s*Phước|Đắk\s*Nông|Gia\s*Lai|Bình\s*Định|Phú\s*Yên|Ninh\s*Thuận|Bình\s*Thuận|Hải\s*Dương|Hòa\s*Bình|Vĩnh\s*Phúc|Yên\s*Bái|Bắc\s*Kạn|Hà\s*Giang|Thái\s*Bình|Nam\s*Định|Hà\s*Nam|Bến\s*Tre|Trà\s*Vinh|Tiền\s*Giang|Long\s*An|Bà\s*Rịa[^)]*|Bình\s*Dương|Kiên\s*Giang|Kon\s*Tum)(?:\s*(?:cũ|[-–]?\s*20\d{2}|trước\s+[^)]*|từ\s+[^)]*|đến\s+[^)]*))+\s*$/i;

function normalizeFormerProvinceLabel(rawInner) {
  const m = rawInner.match(FORMER_PROVINCE_RE);
  if (!m) return null;
  const prov = m[1].replace(/\s+/g, ' ').trim();
  if (/^Kon\s*Tum$/i.test(prov)) return 'Kon Tum';
  if (/^Quảng\s*Bình$/i.test(prov)) return 'Quảng Bình';
  if (/^Quảng\s*Trị$/i.test(prov)) return 'Quảng Trị';
  if (/^Cần\s*Thơ$/i.test(prov)) return 'Cần Thơ';
  return prov;
}

const ACRONYM_KEEP = new Set([
  'THPT', 'THCS', 'TH', 'PTDTNT', 'DTNT', 'PT', 'FPT', 'IVS', 'HAS',
  'ĐHSP', 'ĐHQG', 'ĐHLN', 'KHTN', 'KHXH', 'XHCN', 'TPHCM', 'TP', 'CS',
  'UKA', 'IEC', 'VAS', 'BIS', 'SIS', 'II', 'III', 'IV', 'VI', 'VII',
]);

function toTitleCaseIfAllCaps(str) {
  // Chỉ chuyển đổi nếu toàn bộ phần chữ cái đang viết HOA
  const letters = str.replace(/[^A-Za-zÀ-Ỹà-ỹ]/gu, '');
  if (letters.length < 6 || letters !== letters.toUpperCase()) return str;
  const minor = new Set(['và', 'của', 'tại', 'tỉnh', 'huyện', 'thị', 'xã', 'cơ', 'sở']);
  return str
    .split(/(\s+|-|,|&|\(|\))/)
    .map((tok, idx) => {
      if (!tok || /^[\s-,&()]+$/.test(tok)) return tok;
      const up = tok.toUpperCase();
      if (ACRONYM_KEEP.has(up)) return up;
      const low = tok.toLocaleLowerCase('vi');
      if (idx > 0 && minor.has(low)) return low;
      return low[0].toLocaleUpperCase('vi') + low.slice(1);
    })
    .join('');
}

function cleanSchoolName(raw) {
  let s = (raw || '')
    .replace(/\s+/g, ' ')
    .replace(/[–—]/g, '-')
    // Sửa lỗi chính tả / dính chữ từ nguồn
    .replace(/^Trường(?=[A-ZÀ-Ỹ])/u, '')
    .replace(/^Trường\s+/i, '')
    .replace(/\bThPT(?=\s|$)/g, 'THPT')
    .replace(/Khỉêm/g, 'Khiêm')
    .replace(/(số\s+\d+)([A-ZÀ-Ỹ])/gu, '$1 $2')
    .replace(/Phan Bội châu(?=\s|$)/g, 'Phan Bội Châu')
    .replace(/Châu á(?=\s|$)/g, 'Châu Á')
    .replace(/THPT\s+chuyên(?=\s|$)/g, 'THPT Chuyên')
    .replace(/\bH\.A\.S\b/g, 'HAS')
    .trim();

  s = toTitleCaseIfAllCaps(s);

  // Làm sạch từng cụm ngoặc đơn: giữ địa danh sáp nhập gọn hoặc (CS ...), bỏ mốc thời gian/tên gọi trùng
  s = s.replace(/\s*\(([^)]*)\)/g, (_, inner) => {
    const t = inner.trim();
    if (/^CS\s+/i.test(t)) return ` (${t})`;
    const former = normalizeFormerProvinceLabel(t);
    if (former) return ` (${former})`;
    if (/^(?:từ|đến|trước|sau|tính\s+đến|năm|cũ|tên\s+gọi|trường\s+thpt)/i.test(t)) return '';
    if (/^(?:20\d{2}|\d{1,2}\/\d{4}|\d{1,2}\/\d{1,2}\/\d{4})$/.test(t)) return '';
    if (/\b(?:từ|đến|trước|sau|tính\s+đến|năm)\b|\b20\d{2}\b|\b\d{1,2}\/\d{4}\b/i.test(t)) return '';
    if (/^tên\s+cũ/i.test(t)) return '';
    return ` (${t})`;
  });

  // Chuẩn hóa "Trung học phổ thông" -> "THPT" & gộp dạng đầy đủ "Tiểu học, Trung học cơ sở và THPT"
  s = s.replace(/\bTiểu\s+học,\s*Trung\s+học\s+cơ\s+sở\s+và\s+THPT\b/gi, 'TH, THCS và THPT');
  s = s.replace(/\bTrung\s+học\s+[Pp]hổ\s+thông\b/g, 'THPT');
  s = s.replace(/\bPT\s+DTNT\b/gi, 'PTDTNT').replace(/\bPTDT\s+NT\b/gi, 'PTDTNT');
  s = s.replace(/\bPTTH\b/g, 'THPT');
  s = s.replace(/\s*-\s*/g, ' - ').replace(/\s+/g, ' ').trim();
  s = s.replace(/\bTHCS\s*-\s*THPT\b/gi, 'THCS-THPT');
  if (s && /^[a-zà-ỹ]/u.test(s)) {
    s = s[0].toLocaleUpperCase('vi') + s.slice(1);
  }
  return s;
}

function isValidHighSchool(rawName) {
  const s = cleanSchoolName(rawName);
  if (!s || s.length < 5 || s.length > 110) return false;
  if (/^\d+$/.test(s)) return false;
  if (EXCLUDE_RE.test(s) || EXCLUDE_CONTAINS_RE.test(s)) return false;
  if (!INCLUDE_RE.test(s)) return false;
  // Bỏ tiêu đề bảng nếu lọt vào
  if (/^(Tên\s+trường|Trường\s+THPT|Mã\s+trường|Danh\s+sách)/i.test(s)) return false;
  return true;
}

function extractNamesFromHtml(html, isHaNoiMainSlug) {
  const names = [];
  const tables = [...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)];
  for (const tbl of tables) {
    const rows = [...tbl[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((rm) =>
      [...rm[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cm) => decodeHtml(cm[1]))
    );
    if (rows.length < 2) continue;
    const hdr = rows[0].map((h) => normKey(h));
    // Bỏ qua bảng đơn vị hành chính xã/phường ("STT | Mã số | Tên đơn vị hành chính")
    if (hdr.some((h) => h.includes('don vi hanh chinh') || h.includes('doi tuong') || h.includes('ma dtn'))) {
      continue;
    }
    let nameCol = hdr.findIndex((h) => h === 'ten truong' || h === 'truong thpt' || h === 'truong');
    if (nameCol < 0) continue;

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || r.length <= 1) continue; // bỏ dòng tiêu đề quận/phường chỉ có 1 ô
      if (r.length <= nameCol) continue;
      // Nếu là bảng Hà Nội thiếu 35 dòng nhưng có trường hợp khớp vẫn merge, không sao
      void isHaNoiMainSlug;
      const candidate = r[nameCol];
      if (isValidHighSchool(candidate)) {
        names.push(cleanSchoolName(candidate));
      }
    }
  }
  return names;
}

// Danh sách bổ sung kiểm chứng cho các trường có mặt sẵn trong hệ thống / alias chuẩn hóa
const ANCHOR_SCHOOLS = {
  'Thành phố Hồ Chí Minh': [
    'THPT Nguyễn Khuyến - Lê Thánh Tông',
    'THPT Nguyễn Thị Minh Khai',
    'THPT Chuyên Lê Hồng Phong',
  ],
  'Thành phố Hà Nội': [
    'THPT Chuyên Hà Nội - Amsterdam',
    'THPT Chu Văn An',
  ],
  'Tỉnh Tuyên Quang': ['THPT Chuyên Tuyên Quang'],
  'Tỉnh Phú Thọ': ['THPT Tam Đảo II', 'THPT Tam Đảo', 'THPT Tam Dương', 'THPT Kim Ngọc'],
};

async function run() {
  const schoolsByProvince = {};

  for (const [province, slugs] of PROVINCE_SOURCES) {
    const rawNames = [];
    for (const slug of slugs) {
      const url = `https://vietjack.com/thong-tin-tuyen-sinh/${slug}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (YuhQuiz Catalog Sync)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const html = await res.text();
      rawNames.push(...extractNamesFromHtml(html, slug === 'ma-tp-ha-noi.jsp'));
    }

    if (ANCHOR_SCHOOLS[province]) {
      rawNames.push(...ANCHOR_SCHOOLS[province]);
    }

    // Deduplicate theo normalized_key, ưu tiên tên chuẩn có dấu đầy đủ & độ dài rõ ràng
    const byKey = new Map();
    for (const raw of rawNames) {
      let name = cleanSchoolName(raw);
      // Chuẩn hóa nhất quán trường THPT Tam Đảo 2 -> THPT Tam Đảo II
      if (province === 'Tỉnh Phú Thọ' && /^THPT Tam Đảo (2|II)$/i.test(name)) {
        name = 'THPT Tam Đảo II';
      }
      const key = normKey(name);
      if (!key) continue;
      // Hợp nhất cặp "THPT chuyên X" vs "THPT Chuyên X"
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, name);
      } else {
        const existingCaps = existing.replace(/[^A-Za-zÀ-Ỹà-ỹ]/gu, '');
        const nameCaps = name.replace(/[^A-Za-zÀ-Ỹà-ỹ]/gu, '');
        const existingAllCaps = existingCaps.length >= 6 && existingCaps === existingCaps.toUpperCase();
        const nameAllCaps = nameCaps.length >= 6 && nameCaps === nameCaps.toUpperCase();
        if ((existingAllCaps && !nameAllCaps) || (/Chuyên/.test(name) && !/Chuyên/.test(existing))) {
          byKey.set(key, name);
        }
      }
    }

    // Nhóm theo tên gốc (bỏ hậu tố ngoặc đơn) để xử lý trùng tên sau sáp nhập tỉnh
    const groupsByBase = new Map();
    for (const name of byKey.values()) {
      const base = name.replace(/\s*\([^)]*\)\s*$/, '').trim();
      const baseKey = normKey(base);
      if (!groupsByBase.has(baseKey)) groupsByBase.set(baseKey, []);
      groupsByBase.get(baseKey).push(name);
    }

    const cleanedList = [];
    for (const group of groupsByBase.values()) {
      if (group.length === 1) {
        const only = group[0];
        // Giữ nguyên (CS ...) nếu là cơ sở; bỏ hậu tố tỉnh cũ thừa nếu trong tỉnh không hề trùng tên
        const stripped = /\(\s*CS\s+/i.test(only)
          ? only
          : only.replace(/\s*\([^)]*\)\s*$/, '').trim();
        cleanedList.push(stripped);
      } else {
        const tagged = group.filter((n) => /\([^)]*\)\s*$/.test(n));
        if (tagged.length >= 2) {
          // Có >= 2 trường phân biệt bằng địa danh cũ (vd Quảng Bình / Quảng Trị) -> bỏ bản không gắn hậu tố mơ hồ
          cleanedList.push(...tagged);
        } else {
          // Nếu chỉ có 1 bản gắn hậu tố và 1 bản trơn cùng gốc (vd THPT Chu Văn An & THPT Chu Văn An (Kon Tum)), giữ nguyên để phân biệt
          cleanedList.push(...group);
        }
      }
    }

    const sorted = Array.from(new Set(cleanedList)).sort((a, b) => a.localeCompare(b, 'vi'));
    if (sorted.length < 10) {
      throw new Error(`Province ${province} has too few schools (${sorted.length})`);
    }
    schoolsByProvince[province] = sorted;
    console.log(`✓ ${province}: ${sorted.length} trường`);
  }

  schoolsByProvince[OTHER_GROUP] = [...OTHER_SCHOOLS];
  const provinces = Object.keys(schoolsByProvince);
  const totalSchools = provinces.reduce((acc, p) => acc + schoolsByProvince[p].length, 0);

  // Kiểm tra các trường bắt buộc & quy tắc sạch dữ liệu
  if (!schoolsByProvince['Tỉnh Phú Thọ'].includes('THPT Tam Đảo II')) {
    throw new Error('Missing THPT Tam Đảo II under Tỉnh Phú Thọ');
  }
  if (schoolsByProvince['Tỉnh Phú Thọ'].includes('THPT Tam Đảo 2')) {
    throw new Error('THPT Tam Đảo 2 still present under Tỉnh Phú Thọ');
  }
  for (const prov of provinces) {
    for (const s of schoolsByProvince[prov]) {
      if (/Khu\s+vực|\bKV\s*\d|\b2NT\b/i.test(s)) {
        throw new Error(`Dirty Khu vực entry survived: ${prov} :: ${s}`);
      }
      if (/\([^)]*(?:từ|đến|trước|tính\s+đến|năm\s+20|\b20\d{2}\b)[^)]*\)/i.test(s)) {
        throw new Error(`Dirty date/year entry survived: ${prov} :: ${s}`);
      }
      if (/\(\s*(?:Hệ\s+)?GDTX\s*\)|\bTHPT\s+bán\s+công\b/i.test(s)) {
        throw new Error(`Dirty GDTX/ban cong entry survived: ${prov} :: ${s}`);
      }
      if (/TrườngTHPT|\bThPT\b|Khỉêm|số\s+\d+[A-ZÀ-Ỹ]|Châu á|Bội châu/u.test(s)) {
        throw new Error(`Typo entry survived: ${prov} :: ${s}`);
      }
    }
  }

  const jsonPath = path.join(ROOT, 'src', 'data', 'vnSchools.json');
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify({ provinces, schoolsByProvince }, null, 2), 'utf8');
  console.log(`\nWrote ${jsonPath} (${provinces.length} groups, ${totalSchools} schools)`);

  // Sinh SQL migration
  const sqlValues = [];
  const esc = (str) => `'${str.replace(/'/g, "''")}'`;
  for (const province of provinces) {
    for (const name of schoolsByProvince[province]) {
      sqlValues.push(`(${esc(name)}, ${esc(province)})`);
    }
  }

  const sql = `-- ====================================================================
-- YUHQUIZ MIGRATION: 20261215_vn_provinces_schools_strict.sql
-- 1. Cho phép cùng tên trường ở các tỉnh khác nhau qua unique index (province, normalized_key).
-- 2. Seed toàn bộ ${totalSchools} trường thuộc 34 tỉnh/thành mới (NQ 202/2025/QH15) + ${OTHER_GROUP}.
-- 3. Chuẩn hóa dữ liệu cũ (td2 / Tam Đảo 2 -> THPT Tam Đảo II thuộc Tỉnh Phú Thọ; FPT -> Đại học FPT),
--    gỡ trường rác (kjxkhx, thpt) và xóa toàn bộ bản ghi trường chưa xác thực.
-- 4. Khóa cứng sync_school_ref() & resolve_or_create_school() chỉ nhận trường có sẵn.
-- ====================================================================

-- 1. CẬP NHẬT CHỈ MỤC & HÀM CHUẨN HÓA -----------------------------------
ALTER TABLE public.schools DROP CONSTRAINT IF EXISTS schools_normalized_key_key;
DROP INDEX IF EXISTS idx_schools_norm_trgm;
CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_province_norm
  ON public.schools (coalesce(province, ''), normalized_key);

DO $$
DECLARE
  v_trgm_schema text;
BEGIN
  SELECT n.nspname INTO v_trgm_schema
  FROM pg_opclass oc
  JOIN pg_namespace n ON n.oid = oc.opcnamespace
  WHERE oc.opcname = 'gin_trgm_ops'
  LIMIT 1;

  IF v_trgm_schema IS NOT NULL THEN
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_schools_norm_trgm ON public.schools USING gin (normalized_key %I.gin_trgm_ops)',
      v_trgm_schema
    );
  END IF;
END $$;

-- 2. SEED DANH MỤC 34 TỈNH/THÀNH MỚI + TRƯỜNG THPT TOÀN QUỐC ----------------
WITH seed(name, province) AS (
  VALUES
  ${sqlValues.join(',\n  ')}
)
INSERT INTO public.schools (name, normalized_key, province, is_verified)
SELECT s.name, public.normalize_school_key(s.name), s.province, true
FROM seed s
WHERE public.normalize_school_key(s.name) IS NOT NULL
ON CONFLICT (coalesce(province, ''), normalized_key) DO UPDATE
  SET name = EXCLUDED.name,
      province = EXCLUDED.province,
      is_verified = true;

ALTER TABLE public.profiles ALTER COLUMN school DROP NOT NULL;
ALTER TABLE public.classrooms ALTER COLUMN school DROP NOT NULL;

-- 3. CHUẨN HÓA & HỢP NHẤT DỮ LIỆU CŨ (profiles, classrooms, exams, submissions)
DO $$
DECLARE
  v_td2_id uuid;
  v_td1_id uuid;
  v_tduong_id uuid;
  v_fpt_id uuid;
  v_ntmk_id uuid;
  v_nk_ltt_id uuid;
  v_cva_hn_id uuid;
BEGIN
  SELECT id INTO v_td2_id FROM public.schools WHERE province = 'Tỉnh Phú Thọ' AND normalized_key = public.normalize_school_key('THPT Tam Đảo II') LIMIT 1;
  SELECT id INTO v_td1_id FROM public.schools WHERE province = 'Tỉnh Phú Thọ' AND normalized_key = public.normalize_school_key('THPT Tam Đảo') LIMIT 1;
  SELECT id INTO v_tduong_id FROM public.schools WHERE province = 'Tỉnh Phú Thọ' AND normalized_key = public.normalize_school_key('THPT Tam Dương') LIMIT 1;
  SELECT id INTO v_fpt_id FROM public.schools WHERE province = ${esc(OTHER_GROUP)} AND normalized_key = public.normalize_school_key('Đại học FPT') LIMIT 1;
  SELECT id INTO v_ntmk_id FROM public.schools WHERE province = 'Thành phố Hồ Chí Minh' AND normalized_key = public.normalize_school_key('THPT Nguyễn Thị Minh Khai') LIMIT 1;
  SELECT id INTO v_nk_ltt_id FROM public.schools WHERE province = 'Thành phố Hồ Chí Minh' AND normalized_key = public.normalize_school_key('THPT Nguyễn Khuyến - Lê Thánh Tông') LIMIT 1;
  SELECT id INTO v_cva_hn_id FROM public.schools WHERE province = 'Thành phố Hà Nội' AND normalized_key = public.normalize_school_key('THPT Chu Văn An') LIMIT 1;

  -- Tạm tắt trigger để cập nhật hàng loạt không bị vướng validate cũ
  ALTER TABLE public.profiles DISABLE TRIGGER trg_profiles_sync_school;
  ALTER TABLE public.classrooms DISABLE TRIGGER trg_classrooms_sync_school;

  -- Map alias cụ thể cho profiles
  UPDATE public.profiles SET school_id = v_td2_id, school = 'THPT Tam Đảo II'
  WHERE v_td2_id IS NOT NULL AND public.normalize_school_key(school) IN ('td2', 'tam dao 2', 'thpt tam dao 2', 'thpt tam dao ii', 'tam dao ii');

  UPDATE public.profiles SET school_id = v_td1_id, school = 'THPT Tam Đảo'
  WHERE v_td1_id IS NOT NULL AND public.normalize_school_key(school) IN ('thpt tam dao', 'tam dao');

  UPDATE public.profiles SET school_id = v_tduong_id, school = 'THPT Tam Dương'
  WHERE v_tduong_id IS NOT NULL AND public.normalize_school_key(school) IN ('thpt tam duong', 'tam duong');

  UPDATE public.profiles SET school_id = v_fpt_id, school = 'Đại học FPT'
  WHERE v_fpt_id IS NOT NULL AND public.normalize_school_key(school) IN ('fpt', 'fptu', 'fpt university', 'dai hoc fpt');

  UPDATE public.profiles SET school_id = v_ntmk_id, school = 'THPT Nguyễn Thị Minh Khai'
  WHERE v_ntmk_id IS NOT NULL AND public.normalize_school_key(school) IN ('nguyen thi minh khai', 'thpt nguyen thi minh khai');

  UPDATE public.profiles SET school_id = v_nk_ltt_id, school = 'THPT Nguyễn Khuyến - Lê Thánh Tông'
  WHERE v_nk_ltt_id IS NOT NULL AND public.normalize_school_key(school) IN ('nguyen khuyen le thanh tong', 'thpt nguyen khuyen le thanh tong');

  -- Khớp tự động các trường hợp tên đúng chuẩn trong danh mục đã xác thực
  UPDATE public.profiles p
  SET school_id = s.id, school = s.name
  FROM public.schools s
  WHERE s.is_verified = true
    AND (p.school_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.schools sv WHERE sv.id = p.school_id AND sv.is_verified = true))
    AND public.normalize_school_key(p.school) = s.normalized_key;

  -- Gỡ trường rác (vd: kjxkhx, thpt) về NULL để người dùng chọn lại
  UPDATE public.profiles p
  SET school_id = NULL, school = NULL
  WHERE p.school IS NOT NULL
    AND (p.school_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = p.school_id AND s.is_verified = true));

  -- Đồng bộ tương tự cho classrooms
  UPDATE public.classrooms SET school_id = v_td2_id, school = 'THPT Tam Đảo II'
  WHERE v_td2_id IS NOT NULL AND public.normalize_school_key(school) IN ('td2', 'tam dao 2', 'thpt tam dao 2', 'thpt tam dao ii', 'tam dao ii');

  UPDATE public.classrooms SET school_id = v_fpt_id, school = 'Đại học FPT'
  WHERE v_fpt_id IS NOT NULL AND public.normalize_school_key(school) IN ('fpt', 'fptu', 'fpt university', 'dai hoc fpt');

  UPDATE public.classrooms c
  SET school_id = s.id, school = s.name
  FROM public.schools s
  WHERE s.is_verified = true
    AND (c.school_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.schools sv WHERE sv.id = c.school_id AND sv.is_verified = true))
    AND public.normalize_school_key(c.school) = s.normalized_key;

  UPDATE public.classrooms c
  SET school_id = NULL, school = NULL
  WHERE c.school IS NOT NULL
    AND (c.school_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = c.school_id AND s.is_verified = true));

  -- Đồng bộ exams.school_id nếu trỏ vào bản ghi trùng cũ
  UPDATE public.exams e
  SET school_id = v_td2_id
  FROM public.schools old_s
  WHERE e.school_id = old_s.id AND old_s.is_verified = false
    AND old_s.normalized_key IN ('td2', 'tam dao 2', 'thpt tam dao 2', 'thpt tam dao ii')
    AND v_td2_id IS NOT NULL;

  UPDATE public.exams e
  SET school_id = v_fpt_id
  FROM public.schools old_s
  WHERE e.school_id = old_s.id AND old_s.is_verified = false
    AND old_s.normalized_key IN ('fpt', 'fptu', 'fpt university', 'dai hoc fpt')
    AND v_fpt_id IS NOT NULL;

  UPDATE public.exams e
  SET school_id = NULL
  FROM public.schools old_s
  WHERE e.school_id = old_s.id AND old_s.is_verified = false;

  -- Đồng bộ submissions.school hiển thị
  UPDATE public.submissions SET school = 'THPT Tam Đảo II'
  WHERE public.normalize_school_key(school) IN ('td2', 'tam dao 2', 'thpt tam dao 2', 'thpt tam dao ii', 'tam dao ii');

  UPDATE public.submissions SET school = 'Đại học FPT'
  WHERE public.normalize_school_key(school) IN ('fpt', 'fptu', 'fpt university', 'dai hoc fpt');

  -- Xóa toàn bộ dòng trường học chưa xác thực (rác / trùng lặp cũ)
  DELETE FROM public.schools WHERE is_verified = false;

  ALTER TABLE public.profiles ENABLE TRIGGER trg_profiles_sync_school;
  ALTER TABLE public.classrooms ENABLE TRIGGER trg_classrooms_sync_school;
END $$;

-- 4. KHÓA CHẶT RPC & TRIGGER (CHỈ CHO CHỌN TRƯỜNG CÓ SẴN) ----------------
DROP FUNCTION IF EXISTS public.list_schools(text);
DROP FUNCTION IF EXISTS public.list_schools(text, text);
CREATE OR REPLACE FUNCTION public.list_schools(p_query text DEFAULT '', p_province text DEFAULT NULL)
RETURNS TABLE (id uuid, name text, short_name text, province text, is_verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.name, s.short_name, s.province, s.is_verified
  FROM public.schools s
  WHERE s.is_verified = true
    AND (nullif(trim(coalesce(p_province, '')), '') IS NULL OR s.province = trim(p_province))
    AND (
      coalesce(trim(p_query), '') = ''
      OR s.normalized_key LIKE '%' || coalesce(public.normalize_school_key(p_query), '') || '%'
    )
  ORDER BY s.name ASC
  LIMIT 500;
$$;

REVOKE ALL ON FUNCTION public.list_schools(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_schools(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.canonical_school_lookup_key(p_name text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE public.normalize_school_key(p_name)
    WHEN 'td2' THEN public.normalize_school_key('THPT Tam Đảo II')
    WHEN 'tam dao 2' THEN public.normalize_school_key('THPT Tam Đảo II')
    WHEN 'tam dao ii' THEN public.normalize_school_key('THPT Tam Đảo II')
    WHEN 'thpt tam dao 2' THEN public.normalize_school_key('THPT Tam Đảo II')
    WHEN 'thpt tam dao ii' THEN public.normalize_school_key('THPT Tam Đảo II')
    WHEN 'fpt' THEN public.normalize_school_key('Đại học FPT')
    WHEN 'fptu' THEN public.normalize_school_key('Đại học FPT')
    WHEN 'fpt university' THEN public.normalize_school_key('Đại học FPT')
    ELSE public.normalize_school_key(p_name)
  END;
$$;

DROP FUNCTION IF EXISTS public.resolve_or_create_school(text);
DROP FUNCTION IF EXISTS public.resolve_or_create_school(text, text);
CREATE OR REPLACE FUNCTION public.resolve_or_create_school(p_name text, p_province text DEFAULT NULL)
RETURNS public.schools
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clean text := trim(regexp_replace(coalesce(p_name, ''), '\\s+', ' ', 'g'));
  v_key text := public.canonical_school_lookup_key(v_clean);
  v_prov text := nullif(trim(coalesce(p_province, '')), '');
  v_row public.schools;
BEGIN
  IF v_key IS NULL OR char_length(v_clean) < 2 THEN
    RAISE EXCEPTION 'Vui lòng chọn trường học hợp lệ trong danh sách';
  END IF;

  IF v_prov IS NOT NULL THEN
    SELECT * INTO v_row
    FROM public.schools
    WHERE is_verified = true AND province = v_prov AND normalized_key = v_key
    LIMIT 1;
    IF FOUND THEN RETURN v_row; END IF;
  END IF;

  SELECT * INTO v_row
  FROM public.schools
  WHERE is_verified = true AND normalized_key = v_key
  ORDER BY (v_prov IS NULL OR province = v_prov) DESC, name ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trường học không nằm trong danh mục chuẩn. Vui lòng chọn Tỉnh/Thành và Trường từ danh sách có sẵn.';
  END IF;

  RETURN v_row;
END $$;

REVOKE ALL ON FUNCTION public.resolve_or_create_school(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_school(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.sync_school_ref()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school public.schools;
  v_key text;
  v_id_changed boolean := (TG_OP = 'INSERT') OR (NEW.school_id IS DISTINCT FROM OLD.school_id);
  v_name_changed boolean := (TG_OP = 'INSERT') OR (NEW.school IS DISTINCT FROM OLD.school);
BEGIN
  IF NEW.school_id IS NOT NULL AND (v_id_changed OR NOT v_name_changed) THEN
    SELECT * INTO v_school FROM public.schools WHERE id = NEW.school_id AND is_verified = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Trường học được chọn không tồn tại trong danh mục chuẩn';
    END IF;
    NEW.school := v_school.name;
  ELSIF v_name_changed AND nullif(trim(coalesce(NEW.school, '')), '') IS NOT NULL THEN
    v_key := public.canonical_school_lookup_key(NEW.school);
    SELECT * INTO v_school
    FROM public.schools
    WHERE is_verified = true AND normalized_key = v_key
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Chỉ được chọn trường học có sẵn trong danh mục chuẩn theo Tỉnh/Thành';
    END IF;
    NEW.school_id := v_school.id;
    NEW.school := v_school.name;
  ELSE
    NEW.school_id := NULL;
    NEW.school := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_school_id uuid := NULL;
  v_school text := NULLIF(trim(COALESCE(m->>'school', '')), '');
  v_prov text := NULLIF(trim(COALESCE(m->>'province', '')), '');
BEGIN
  IF COALESCE(m->>'school_id', '') ~ '^[0-9a-fA-F-]{36}$' THEN
    SELECT id, name INTO v_school_id, v_school
    FROM public.schools
    WHERE id = (m->>'school_id')::uuid AND is_verified = true;
  ELSIF v_school IS NOT NULL THEN
    SELECT id, name INTO v_school_id, v_school
    FROM public.schools
    WHERE is_verified = true
      AND normalized_key = public.normalize_school_key(v_school)
      AND (v_prov IS NULL OR province = v_prov)
    LIMIT 1;
  END IF;

  IF m ? 'phone' AND COALESCE(m->>'phone','') <> '' THEN
    INSERT INTO public.profiles (id, email, role, full_name, phone, school, school_id, dob, user_code)
    VALUES (NEW.id, NEW.email,
            CASE WHEN m->>'role' = 'teacher' THEN 'teacher' ELSE 'student' END,
            COALESCE(NULLIF(m->>'full_name',''), 'Người Dùng'),
            m->>'phone', v_school, v_school_id,
            NULLIF(m->>'dob','')::date, m->>'user_code')
    ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

-- 5. CẬP NHẬT public_exams & LEADERBOARD KÈM CỘT province -------------------
DROP VIEW IF EXISTS public.public_exams;
CREATE VIEW public.public_exams AS
  SELECT e.id, e.short_id, e.author_id, e.created_by, e.title, e.subject, e.grade, e.duration_minutes,
         e.pdf_r2_url, e.pdf_url, e.status, e.allow_multiple_attempts, e.grading_config, e.config,
         e.teacher_name, e.start_at, e.end_at, e.is_private, e.is_active, e.created_at, e.updated_at,
         e.visibility, e.school_id,
         coalesce(sc.name, author_sc.name, author_p.school) AS school_name,
         coalesce(sc.province, author_sc.province) AS school_province
  FROM public.exams e
  LEFT JOIN public.schools sc ON sc.id = e.school_id
  LEFT JOIN public.profiles author_p ON author_p.id = coalesce(e.author_id, e.created_by)
  LEFT JOIN public.schools author_sc ON author_sc.id = author_p.school_id
  WHERE e.is_active = true
    AND public.can_access_exam(e.id);

REVOKE ALL ON public.public_exams FROM anon, public;
GRANT SELECT ON public.public_exams TO authenticated;

DROP FUNCTION IF EXISTS public.get_student_leaderboard(int);
CREATE OR REPLACE FUNCTION public.get_student_leaderboard(p_limit int DEFAULT 50)
RETURNS TABLE (full_name text, school text, province text, exams_completed int, avg_score numeric, rank_score numeric, rank_tier text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.full_name, coalesce(sc.name, p.school) AS school, sc.province, s.exams_completed, s.avg_score, s.rank_score, s.rank_tier
  FROM public.student_stats s
  JOIN public.profiles p ON p.id = s.student_id
  LEFT JOIN public.schools sc ON sc.id = p.school_id
  WHERE s.exams_completed > 0 AND s.season_tag = public.academic_year_tag()
  ORDER BY s.rank_score DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 200);
$$;

DROP FUNCTION IF EXISTS public.get_teacher_leaderboard(int);
CREATE OR REPLACE FUNCTION public.get_teacher_leaderboard(p_limit int DEFAULT 50)
RETURNS TABLE (full_name text, school text, province text, exams_count int, rank_tier text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.full_name, coalesce(sc.name, p.school) AS school, sc.province, t.exams_count, t.rank_tier
  FROM public.teacher_stats t
  JOIN public.profiles p ON p.id = t.teacher_id
  LEFT JOIN public.schools sc ON sc.id = p.school_id
  WHERE t.exams_count > 0 AND t.season_tag = public.academic_year_tag()
  ORDER BY t.exams_count DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 200);
$$;

REVOKE ALL ON FUNCTION public.get_student_leaderboard(int), public.get_teacher_leaderboard(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_leaderboard(int), public.get_teacher_leaderboard(int) TO authenticated;
`;

  const sqlPath = path.join(ROOT, 'supabase', 'migrations', '20261215_vn_provinces_schools_strict.sql');
  fs.writeFileSync(sqlPath, sql, 'utf8');
  console.log(`Wrote ${sqlPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
