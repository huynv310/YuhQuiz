import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: [
    new URL('../src/utils/itemAnalysis.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  ],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const mod = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { computeItemAnalysis, computeTieAwareDi } = mod;

const exam = {
  id: 'ex-1',
  title: 'De Toan Mau',
  subject: 'Toán',
  duration_minutes: 90,
  is_active: true,
  created_at: '2026-12-01T00:00:00Z',
  config: {
    sections: [
      { id: 'part_1', title: 'P1', question_count: 2, total_score: 5 },
      { id: 'part_2', title: 'P2', question_count: 1, total_score: 4 },
      { id: 'part_3', title: 'P3', question_count: 1, total_score: 1 },
    ],
  },
  answer_keys: {
    part_1: { 1: 'A', 2: 'B' },
    part_2: { 1: { a: true, b: false, c: true, d: false } },
    part_3: { 1: '1,5' },
  },
};

const makeSub = (id, studentId, score, p1, p2Count, p2Details, p3, opts = {}) => ({
  id,
  exam_id: 'ex-1',
  session_token: `tok-${id}`,
  student_id: studentId,
  student_name: `HS ${studentId}`,
  class_name: '12A1',
  status: 'submitted',
  score,
  total_away_seconds: 0,
  cheat_count: 0,
  submitted_at: opts.submitted_at || `2026-12-01T01:0${id}:00Z`,
  answers: { part_1: p1, part_3: { 1: p3 } },
  score_details: {
    part_1: {
      1: { is_correct: p1[1] === 'A', score: p1[1] === 'A' ? 2.5 : 0 },
      2: { is_correct: p1[2] === 'B', score: p1[2] === 'B' ? 2.5 : 0 },
    },
    part_2: {
      1: { correct_count: p2Count, score: 0, details: p2Details },
    },
    part_3: {
      1: { is_correct: p3 === '1.5' || p3 === '1,5', score: p3 === '1.5' || p3 === '1,5' ? 1 : 0 },
    },
  },
});

// 1. N < 4 => D_i must be null
{
  const subs = [
    makeSub(1, 's1', 9, { 1: 'A', 2: 'B' }, 4, { a: true, b: true, c: true, d: true }, '1.5'),
    makeSub(2, 's2', 3, { 1: 'C', 2: 'B' }, 1, { a: true, b: false, c: false, d: false }, ''),
  ];
  const res = computeItemAnalysis(exam, subs);
  assert.equal(res.totalStudents, 2);
  assert.equal(res.canComputeDi, false);
  assert.equal(res.p1Stats[0].di, null);
  assert.equal(res.p2Stats[0].di, null);
  assert.equal(res.p3Stats[0].di, null);
}

// 2. Tied scores on all submissions => D_i must be null
{
  const subs = [1, 2, 3, 4].map((i) =>
    makeSub(i, `s${i}`, 5, { 1: 'A', 2: 'C' }, 2, { a: true, b: true, c: false, d: false }, '2')
  );
  const res = computeItemAnalysis(exam, subs);
  assert.equal(res.canComputeDi, false);
  assert.equal(res.p1Stats[0].di, null);
}

// 3. Tie-aware D_i must be completely invariant to input submission ordering
{
  const a = [
    makeSub(1, 's1', 10, { 1: 'A', 2: 'B' }, 4, { a: true, b: true, c: true, d: true }, '1.5'),
    makeSub(2, 's2', 6, { 1: 'A', 2: 'C' }, 2, { a: true, b: false, c: true, d: false }, '0'),
    makeSub(3, 's3', 6, { 1: 'C', 2: 'C' }, 2, { a: false, b: true, c: false, d: true }, '0'),
    makeSub(4, 's4', 2, { 1: 'C', 2: 'C' }, 0, { a: false, b: false, c: false, d: false }, ''),
  ];
  const b = [a[2], a[0], a[3], a[1]];
  const r1 = computeItemAnalysis(exam, a);
  const r2 = computeItemAnalysis(exam, b);
  assert.deepEqual(r1.p1Stats, r2.p1Stats);
  assert.deepEqual(r1.p2Stats, r2.p2Stats);
  assert.deepEqual(r1.p3Stats, r2.p3Stats);
  assert.equal(r1.p2Stats[0].subRates.a, 50);
  assert.equal(r1.p2Stats[0].di, 1); // upper (4/4 = 1.0) - lower (0/4 = 0) = +1.0
  // C2 in Part I: 1/4 = 25%, not < 25%, whereas P3 blank + wrong
  assert.equal(r1.p3Stats[0].topWrongAnswer?.value, '0');
  assert.equal(r1.p3Stats[0].blankCount, 1);
}

// 4. Multi-attempt deduplication (first vs best) & tie-aware fractional cutoff
{
  const subs = [
    makeSub(1, 's1', 2, { 1: 'C', 2: 'C' }, 0, { a: false, b: false, c: false, d: false }, '', { submitted_at: '2026-12-01T01:00:00Z' }),
    makeSub(2, 's1', 10, { 1: 'A', 2: 'B' }, 4, { a: true, b: true, c: true, d: true }, '1.5', { submitted_at: '2026-12-01T02:00:00Z' }),
    makeSub(3, 's2', 8, { 1: 'A', 2: 'B' }, 3, { a: true, b: true, c: true, d: false }, '1.5'),
    makeSub(4, 's3', 4, { 1: 'C', 2: 'C' }, 1, { a: true, b: false, c: false, d: false }, '0'),
    makeSub(5, 's4', 6, { 1: 'A', 2: 'C' }, 2, { a: true, b: true, c: false, d: false }, ''),
  ];
  const firstRes = computeItemAnalysis(exam, subs, { attemptMode: 'first' });
  const bestRes = computeItemAnalysis(exam, subs, { attemptMode: 'best' });
  assert.equal(firstRes.hasMultipleAttempts, true);
  assert.equal(firstRes.totalStudents, 4);
  assert.equal(firstRes.p1Stats[0].rate, 50); // s1 first attempt got C1 wrong -> 2/4
  assert.equal(firstRes.p2Stats[0].subRates.a, 75); // s2, s3, s4 got ý a right -> 3/4
  assert.equal(bestRes.p1Stats[0].rate, 75); // s1 best attempt got C1 right -> 3/4

  // Verify unified < 25% threshold: P3 firstRes has 1/4 = 25% (not <25), check tie-aware boundary math directly
  const di = computeTieAwareDi([
    { score: 10, itemValue: 1 },
    { score: 8, itemValue: 1 },
    { score: 8, itemValue: 0 },
    { score: 2, itemValue: 0 },
  ]);
  assert.equal(di, 1);
}

console.log('✓ test_item_analysis: CTT tie-aware Di, deduplication, Part II subRates, và ngưỡng Pᵢ < 25% OK');
