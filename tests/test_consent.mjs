import { build } from 'esbuild';
import assert from 'node:assert/strict';

// Mock minimal browser window & localStorage before importing consent module
const storageMap = new Map();
const dispatchedEvents = [];

globalThis.window = {
  localStorage: {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => {
      storageMap.set(k, String(v));
    },
    removeItem: (k) => {
      storageMap.delete(k);
    },
  },
  dispatchEvent: (ev) => {
    dispatchedEvents.push(ev.type);
    return true;
  },
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

const out = await build({
  entryPoints: ['src/lib/consent.ts'],
  bundle: true,
  format: 'esm',
  write: false,
});

const mod = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')
);

const {
  CONSENT_STORAGE_KEY,
  OPTIONAL_STORAGE_KEYS,
  buildConsentRecord,
  saveConsent,
  readConsent,
  hasEssentialConsent,
  hasOptionalConsent,
  isCoreDeclined,
  needsConsentPrompt,
  resetConsentMemoryForTest,
} = mod;

console.log('--- BẮT ĐẦU KIỂM THỬ CONSENT ENGINE ---');

// 1. Trạng thái mặc định unset
storageMap.clear();
resetConsentMemoryForTest();
{
  const rec = readConsent();
  assert.equal(rec.status, 'unset');
  assert.equal(needsConsentPrompt(rec), true);
  assert.equal(hasEssentialConsent(rec), false);
  assert.equal(hasOptionalConsent(rec), false);
  assert.equal(isCoreDeclined(rec), false);
  console.log('✓ Test 1 Passed: Default unset state');
}

// 2. Chọn "Chỉ dùng cookie bắt buộc" -> xóa optional storage, chặn optional, cho phép essential
storageMap.set('web_font_zoom', '110');
storageMap.set('yq_pdf_viewer', 'native');
{
  const saved = saveConsent(buildConsentRecord('essential_only'));
  assert.equal(saved.status, 'essential_only');
  assert.equal(hasEssentialConsent(saved), true);
  assert.equal(hasOptionalConsent(saved), false);
  assert.equal(isCoreDeclined(saved), false);
  assert.equal(needsConsentPrompt(saved), false);
  for (const k of OPTIONAL_STORAGE_KEYS) {
    assert.equal(storageMap.has(k), false, `Optional key ${k} must be purged`);
  }
  console.log('✓ Test 2 Passed: Essential-only purges optional keys and disables optional consent');
}

// 3. Chọn "Chấp nhận tất cả" -> bật cả essential & optional
{
  const saved = saveConsent(buildConsentRecord('all'));
  assert.equal(saved.status, 'all');
  assert.equal(hasEssentialConsent(saved), true);
  assert.equal(hasOptionalConsent(saved), true);
  assert.equal(isCoreDeclined(saved), false);
  console.log('✓ Test 3 Passed: Accept-all enables essential and optional');
}

// 4. Từ chối điều khoản & dữ liệu cốt lõi -> Guest/Read-only, tắt toàn bộ, xóa optional keys
storageMap.set('web_font_zoom', '105');
{
  const saved = saveConsent(buildConsentRecord('declined_core'));
  assert.equal(saved.status, 'declined_core');
  assert.equal(hasEssentialConsent(saved), false);
  assert.equal(hasOptionalConsent(saved), false);
  assert.equal(isCoreDeclined(saved), true);
  assert.equal(needsConsentPrompt(saved), false);
  assert.equal(storageMap.has('web_font_zoom'), false);
  console.log('✓ Test 4 Passed: Declined-core switches to Guest/Read-only without prompting again');
}

// 5. Đổi phiên bản policy -> yêu cầu xác nhận lại (needsConsentPrompt = true)
{
  const raw = JSON.parse(storageMap.get(CONSENT_STORAGE_KEY));
  raw.status = 'all';
  raw.essential = true;
  raw.optional = true;
  raw.coreTerms = true;
  raw.policyVersion = '2025.01.01-old';
  storageMap.set(CONSENT_STORAGE_KEY, JSON.stringify(raw));
  resetConsentMemoryForTest();
  const read = readConsent('2026.12.14-v1');
  assert.equal(read.status, 'unset');
  assert.equal(needsConsentPrompt(read, '2026.12.14-v1'), true);
  console.log('✓ Test 5 Passed: Outdated policyVersion invalidates old consent and re-prompts');
}
