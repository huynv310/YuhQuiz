// Kiểm thử handler /api/storage/cleanup với Supabase giả
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
process.env.SUPABASE_URL = 'https://x.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key';
process.env.CLEANUP_CRON_SECRET = 'cron-secret-test';

const out = await build({
  entryPoints: [path.join(here, '../api/storage/cleanup.ts')],
  bundle: true,
  format: 'esm',
  write: false,
  platform: 'node',
  alias: { '@supabase/supabase-js': path.join(here, 'fake_supabase.mjs') },
});
const cleanupHandler = (await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))).default;

function call({ method = 'POST', headers = {}, queue = [], removeErrors = {} } = {}) {
  globalThis.__sb = { calls: [], queue: [...queue], removeErrors, acks: [] };
  const res = {
    code: 200,
    headers: {},
    body: undefined,
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    getHeader(k) { return this.headers[k.toLowerCase()]; },
    end() {},
  };
  const req = {
    method,
    headers: {
      host: 'app.example.com',
      'x-forwarded-proto': 'https',
      'x-requested-with': 'yuhquiz',
      origin: 'https://app.example.com',
      ...headers,
    },
  };
  return cleanupHandler(req, res).then(() => ({ res, sb: globalThis.__sb }));
}

// 1. Method & Auth guards
assert.equal((await call({ method: 'GET' })).res.code, 405);
assert.equal((await call({ headers: { origin: 'https://evil.com' } })).res.code, 403);
assert.equal((await call({ headers: { 'x-requested-with': '' } })).res.code, 403);
assert.equal((await call({ headers: { origin: '', 'x-requested-with': '', 'x-cleanup-secret': 'wrong' } })).res.code, 403);

// 2. Empty queue
{
  const { res, sb } = await call({ queue: [] });
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { removed: 0, failed: 0 });
  assert.equal(sb.calls.filter(c => c[0] === 'storage.remove').length, 0);
}

// 3. Browser cleanup across both buckets
{
  const queue = [
    { id: 1, bucket_id: 'question-images', object_path: 'u1/a.webp' },
    { id: 2, bucket_id: 'exam-pdfs', object_path: 'exams/abc.pdf' },
    { id: 3, bucket_id: 'question-images', object_path: 'u1/sol/b.pdf' },
  ];
  const { res, sb } = await call({ queue });
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { removed: 3, failed: 0 });
  const rmCalls = sb.calls.filter(c => c[0] === 'storage.remove');
  assert.equal(rmCalls.length, 2);
  assert.deepEqual(rmCalls[0], ['storage.remove', 'question-images', ['u1/a.webp', 'u1/sol/b.pdf']]);
  assert.deepEqual(rmCalls[1], ['storage.remove', 'exam-pdfs', ['exams/abc.pdf']]);
  assert.equal(sb.queue.length, 0);
}

// 4. Cron cleanup with x-cleanup-secret (no origin / x-requested-with) + partial bucket error
{
  const queue = [
    { id: 10, bucket_id: 'question-images', object_path: 'u1/ok.webp' },
    { id: 11, bucket_id: 'exam-pdfs', object_path: 'exams/fail.pdf' },
  ];
  const { res, sb } = await call({
    headers: { origin: '', 'x-requested-with': '', 'x-cleanup-secret': 'cron-secret-test' },
    queue,
    removeErrors: { 'exam-pdfs': 'S3 timeout' },
  });
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { removed: 1, failed: 1 });
  assert.deepEqual(sb.acks[0], {
    p_done_ids: [10],
    p_failed: [{ id: 11, error: 'S3 timeout' }],
  });
}

// 5. Missing SUPABASE_SERVICE_ROLE_KEY returns 503
{
  const saved = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const { res } = await call({ queue: [] });
  process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
  assert.equal(res.code, 503);
}

console.log('✓ test_storage_cleanup: tất cả case đạt');
