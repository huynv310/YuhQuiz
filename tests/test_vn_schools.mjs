import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: [
    new URL('../src/constants/vnProvinces.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  ],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const provMod = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const { VN_PROVINCES_2025, OTHER_SCHOOL_GROUP, PROVINCE_SELECT_OPTIONS, mapLegacyProvinceTo2025 } = provMod;

assert.equal(VN_PROVINCES_2025.length, 34, 'Phải có đúng 34 tỉnh/thành mới theo NQ 202/2025/QH15');
assert.equal(PROVINCE_SELECT_OPTIONS.length, 35, '34 tỉnh/thành + 1 nhóm Khối ĐH/Khác');
assert.equal(mapLegacyProvinceTo2025('Vĩnh Phúc'), 'Tỉnh Phú Thọ', 'Vĩnh Phúc sáp nhập về Tỉnh Phú Thọ');
assert.equal(mapLegacyProvinceTo2025('Bình Dương'), 'Thành phố Hồ Chí Minh');
assert.equal(mapLegacyProvinceTo2025('Hải Dương'), 'Thành phố Hải Phòng');
assert.equal(mapLegacyProvinceTo2025('Thừa Thiên Huế'), 'Thành phố Huế');

const catalog = JSON.parse(
  fs.readFileSync(new URL('../src/data/vnSchools.json', import.meta.url), 'utf8')
);
assert.equal(catalog.provinces.length, 35, 'vnSchools.json đủ 35 nhóm');
for (const prov of VN_PROVINCES_2025) {
  const list = catalog.schoolsByProvince[prov] || [];
  assert.ok(list.length >= 10, `${prov} phải có ít nhất 10 trường THPT (có ${list.length})`);
}

const phuTho = catalog.schoolsByProvince['Tỉnh Phú Thọ'];
assert.ok(phuTho.includes('THPT Tam Đảo II'), 'Tỉnh Phú Thọ phải có THPT Tam Đảo II');
assert.ok(phuTho.includes('THPT Tam Đảo'), 'Tỉnh Phú Thọ phải có THPT Tam Đảo');
assert.ok(phuTho.includes('THPT Tam Dương'), 'Tỉnh Phú Thọ phải có THPT Tam Dương');
assert.ok(!phuTho.includes('THPT Tam Đảo 2'), 'Không được dùng tên chưa chuẩn THPT Tam Đảo 2');
assert.ok(!phuTho.includes('td2'), 'Không được chứa viết tắt rác td2');

const otherList = catalog.schoolsByProvince[OTHER_SCHOOL_GROUP] || [];
assert.ok(otherList.includes('Đại học FPT'), 'Nhóm Khác có Đại học FPT');

// Kiểm tra sạch dữ liệu toàn quốc (không còn Khu vực, ngày/năm, (Hệ GDTX), bán công, lỗi chính tả)
for (const prov of catalog.provinces) {
  for (const name of catalog.schoolsByProvince[prov] || []) {
    assert.ok(!/Khu\s+vực|\bKV\s*\d|\b2NT\b/i.test(name), `Không được chứa dòng Khu vực: ${prov} :: ${name}`);
    assert.ok(!/\([^)]*(?:từ|đến|trước|tính\s+đến|năm\s+20|\b20\d{2}\b)[^)]*\)/i.test(name), `Không được dính ngày/năm: ${prov} :: ${name}`);
    assert.ok(!/\(\s*(?:Hệ\s+)?GDTX\s*\)|\bTHPT\s+bán\s+công\b/i.test(name), `Không được chứa GDTX/bán công trùng: ${prov} :: ${name}`);
    assert.ok(!/TrườngTHPT|\bThPT(?=\s|$)|Khỉêm|số\s+\d+[A-ZÀ-Ỹ]|Châu á|Bội châu/u.test(name), `Không được còn lỗi chính tả: ${prov} :: ${name}`);
  }
}

// Kiểm tra helper tìm kiếm không ép auto-match & hỗ trợ 2 <-> II trong ThemedSelect
const selectBundle = await build({
  entryPoints: [
    new URL('../src/components/ui/ThemedSelect.tsx', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  ],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  plugins: [
    {
      name: 'stub-react-deps',
      setup(b) {
        b.onResolve({ filter: /^(react|react-dom|react\/jsx-runtime|lucide-react)$/ }, (args) => ({
          path: args.path,
          namespace: 'stub',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: 'const noop = () => null; export default {}; export const useState = noop, useRef = noop, useEffect = noop, useLayoutEffect = noop, useMemo = noop, useId = noop, createPortal = noop, Check = noop, ChevronDown = noop, Search = noop, X = noop, jsx = noop, jsxs = noop, Fragment = noop;',
          loader: 'js',
        }));
      },
    },
  ],
});
const selectMod = await import('data:text/javascript;base64,' + Buffer.from(selectBundle.outputFiles[0].text).toString('base64'));
assert.equal(selectMod.matchesThemedSelectQuery('THPT Tam Đảo II', 'tam dao 2'), true);
assert.equal(selectMod.matchesThemedSelectQuery('THPT Tam Đảo II', 'tam dao'), true);
assert.equal(selectMod.matchesThemedSelectQuery('THPT Tam Đảo', 'tam dao'), true);
assert.equal(selectMod.matchesThemedSelectQuery('THPT Tam Đảo', 'thpt tam dao 2'), false);
assert.equal(selectMod.matchesThemedSelectQuery('THPT số 2 Phù Cát', 'so ii'), true);

// Kiểm tra hàm canonicalSchoolName phía client
const schoolsBundle = await build({
  entryPoints: [
    new URL('../src/lib/schools.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  ],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  plugins: [
    {
      name: 'stub-supabase',
      setup(b) {
        b.onResolve({ filter: /\/supabase$/ }, () => ({ path: 'stub-supabase', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: 'export const supabase = { rpc: async () => ({ data: null, error: null }) };',
          loader: 'js',
        }));
      },
    },
  ],
});
const schMod = await import('data:text/javascript;base64,' + Buffer.from(schoolsBundle.outputFiles[0].text).toString('base64'));
assert.equal(schMod.canonicalSchoolName('td2'), 'THPT Tam Đảo II');
assert.equal(schMod.canonicalSchoolName('THPT Tam Đảo 2'), 'THPT Tam Đảo II');
assert.equal(schMod.canonicalSchoolName('Tam Đảo 2'), 'THPT Tam Đảo II');
assert.equal(schMod.canonicalSchoolName('FPT University'), 'Đại học FPT');

console.log('✓ test_vn_schools: đủ 34 tỉnh/thành, chuẩn hóa THPT Tam Đảo II -> Tỉnh Phú Thọ OK');
