import { Exam, Submission } from '../types/exam';

export type AttemptMode = 'first' | 'best';

export interface Part1Stat {
  q: number;
  correct: number;
  rate: number;
  di: number | null;
  choices: { A: number; B: number; C: number; D: number; blank: number };
}

export interface Part2Stat {
  q: number;
  rate: number;
  avgCorrectItems: number;
  fullRate: number;
  di: number | null;
  subRates: { a: number; b: number; c: number; d: number };
}

export interface Part3Stat {
  q: number;
  correct: number;
  rate: number;
  di: number | null;
  blankCount: number;
  topWrongAnswer: { value: string; count: number } | null;
}

export interface ItemAnalysisResult {
  totalSubmittedRows: number;
  totalStudents: number;
  hasMultipleAttempts: boolean;
  canComputeDi: boolean;
  diUnavailableReason: string | null;
  p1Stats: Part1Stat[];
  p2Stats: Part2Stat[];
  p3Stats: Part3Stat[];
  hardQuestions: string[];
  negativeDiQuestions: string[];
}

const PART2_PROGRESSIVE_RATIO: Record<number, number> = {
  0: 0,
  1: 0.1,
  2: 0.25,
  3: 0.5,
  4: 1.0,
};

function normStr(s: unknown): string {
  return String(s ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.')
    .replace(/^\+/, '')
    .toLowerCase();
}

function getStudentKey(sub: Submission): string {
  if (sub.student_id) return `id:${sub.student_id}`;
  const name = String(sub.student_name || '').trim().toLowerCase();
  const cls = String(sub.class_name || '').trim().toLowerCase();
  return `anon:${name}|${cls}`;
}

function getSubmittedTimeMs(sub: Submission): number {
  const iso = sub.submitted_at || sub.started_at || (sub as any).created_at;
  if (iso) {
    const ms = new Date(iso).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return Number((sub as any).attempt_number || 1);
}

/** Khử trùng lặp theo từng học sinh (mỗi học sinh 1 bài đại diện để không làm méo Pᵢ / Dᵢ). */
export function selectRepresentativeSubmissions(
  submissions: Submission[],
  attemptMode: AttemptMode = 'first'
): { selected: Submission[]; hasMultipleAttempts: boolean; totalSubmittedRows: number } {
  const submitted = submissions.filter((s) => s.status === 'submitted');
  const groups = new Map<string, Submission[]>();

  for (const sub of submitted) {
    const key = getStudentKey(sub);
    const arr = groups.get(key);
    if (arr) arr.push(sub);
    else groups.set(key, [sub]);
  }

  const selected: Submission[] = [];
  for (const arr of groups.values()) {
    if (arr.length === 1) {
      selected.push(arr[0]);
      continue;
    }
    const sorted = [...arr].sort((a, b) => {
      if (attemptMode === 'best') {
        const diff = (b.score ?? 0) - (a.score ?? 0);
        if (Math.abs(diff) > 1e-6) return diff;
      }
      return getSubmittedTimeMs(a) - getSubmittedTimeMs(b);
    });
    selected.push(sorted[0]);
  }

  return {
    selected,
    hasMultipleAttempts: submitted.length > selected.length,
    totalSubmittedRows: submitted.length,
  };
}

/**
 * Tính hệ số phân biệt Dᵢ theo quy tắc Kelley 27% trên/dưới, bất biến với thứ tự mảng
 * (chia đều trọng số cho các bài đồng điểm đúng tại ranh giới cắt).
 */
export function computeTieAwareDi(
  entries: { score: number; itemValue: number }[]
): number | null {
  const n = entries.length;
  if (n < 4) return null;

  let minScore = Infinity;
  let maxScore = -Infinity;
  for (const e of entries) {
    if (e.score < minScore) minScore = e.score;
    if (e.score > maxScore) maxScore = e.score;
  }
  if (maxScore - minScore <= 1e-9) return null;

  const k = Math.max(1, Math.min(Math.floor(n / 2), Math.round(n * 0.27)));

  // Upper group mean (top k slots)
  const desc = [...entries].sort((a, b) => b.score - a.score);
  const highCutoff = desc[k - 1].score;
  let upperStrictSum = 0;
  let upperStrictCount = 0;
  let upperTieSum = 0;
  let upperTieCount = 0;
  for (const e of desc) {
    if (e.score > highCutoff) {
      upperStrictSum += e.itemValue;
      upperStrictCount++;
    } else if (e.score === highCutoff) {
      upperTieSum += e.itemValue;
      upperTieCount++;
    }
  }
  const upperRem = k - upperStrictCount;
  const upperSum = upperStrictSum + (upperTieCount > 0 ? (upperTieSum / upperTieCount) * upperRem : 0);
  const upperMean = upperSum / k;

  // Lower group mean (bottom k slots)
  const asc = [...entries].sort((a, b) => a.score - b.score);
  const lowCutoff = asc[k - 1].score;
  let lowerStrictSum = 0;
  let lowerStrictCount = 0;
  let lowerTieSum = 0;
  let lowerTieCount = 0;
  for (const e of asc) {
    if (e.score < lowCutoff) {
      lowerStrictSum += e.itemValue;
      lowerStrictCount++;
    } else if (e.score === lowCutoff) {
      lowerTieSum += e.itemValue;
      lowerTieCount++;
    }
  }
  const lowerRem = k - lowerStrictCount;
  const lowerSum = lowerStrictSum + (lowerTieCount > 0 ? (lowerTieSum / lowerTieCount) * lowerRem : 0);
  const lowerMean = lowerSum / k;

  return parseFloat((upperMean - lowerMean).toFixed(2));
}

function getSectionQuestionCount(exam: Exam, id: 'part_1' | 'part_2' | 'part_3', idx: number): number {
  const secs = exam.config?.sections;
  if (!Array.isArray(secs)) return 0;
  const byId = secs.find((s) => s.id === id);
  if (byId && byId.question_count !== undefined) return Number(byId.question_count) || 0;
  return Number(secs[idx]?.question_count) || 0;
}

function isPart1Correct(sub: Submission, exam: Exam, q: number): { correct: boolean; choice: string } {
  const rawAns = String(
    (sub.answers as any)?.part_1?.[q] ??
      (sub as any)?.student_answers?.part_1?.[q] ??
      sub.score_details?.part_1?.[q]?.student_ans ??
      ''
  )
    .trim()
    .toUpperCase();
  const choice = ['A', 'B', 'C', 'D'].includes(rawAns) ? rawAns : '';
  const detail = sub.score_details?.part_1?.[q];
  if (detail && typeof detail.is_correct === 'boolean') {
    return { correct: detail.is_correct, choice };
  }
  const key = String(exam.answer_keys?.part_1?.[q] ?? '').trim().toUpperCase();
  return { correct: Boolean(choice && key && choice === key), choice };
}

function getPart2Info(
  sub: Submission,
  exam: Exam,
  q: number
): { correctCount: number; subCorrect: { a: boolean; b: boolean; c: boolean; d: boolean } } {
  const detail = sub.score_details?.part_2?.[q];
  const ansObj = ((sub.answers as any)?.part_2?.[q] ?? (sub as any)?.student_answers?.part_2?.[q] ?? {}) as Record<string, any>;
  const keyObj = (exam.answer_keys?.part_2?.[q] ?? {}) as Record<string, any>;

  const subCorrect = { a: false, b: false, c: false, d: false };
  let fallbackCount = 0;

  for (const k of ['a', 'b', 'c', 'd'] as const) {
    if (detail?.details && typeof detail.details[k] === 'boolean') {
      subCorrect[k] = detail.details[k];
    } else if (ansObj[k] !== undefined && keyObj[k] !== undefined) {
      const aNorm = String(ansObj[k]).trim().toLowerCase();
      const kNorm = String(keyObj[k]).trim().toLowerCase();
      subCorrect[k] = aNorm !== '' && aNorm === kNorm;
    }
    if (subCorrect[k]) fallbackCount++;
  }

  const correctCount =
    typeof detail?.correct_count === 'number' ? detail.correct_count : fallbackCount;

  return { correctCount, subCorrect };
}

function getPart3Info(sub: Submission, exam: Exam, q: number): { correct: boolean; raw: string } {
  const raw = String(
    (sub.answers as any)?.part_3?.[q] ??
      (sub as any)?.student_answers?.part_3?.[q] ??
      sub.score_details?.part_3?.[q]?.student_ans ??
      ''
  ).trim();
  const detail = sub.score_details?.part_3?.[q];
  if (detail && typeof detail.is_correct === 'boolean') {
    return { correct: detail.is_correct, raw };
  }
  const keyRaw = String(exam.answer_keys?.part_3?.[q] ?? '').trim();
  const ca = normStr(raw);
  const ck = normStr(keyRaw);
  const isNumMatch =
    ca !== '' &&
    ck !== '' &&
    (/^-?\d*\.?\d+$/.test(ca) && /^-?\d*\.?\d+$/.test(ck)
      ? Math.abs(Number(ca) - Number(ck)) < 1e-6
      : ca === ck);
  return { correct: isNumMatch, raw };
}

export function computeItemAnalysis(
  exam: Exam,
  submissions: Submission[],
  options?: { attemptMode?: AttemptMode }
): ItemAnalysisResult {
  const attemptMode = options?.attemptMode ?? 'first';
  const { selected, hasMultipleAttempts, totalSubmittedRows } = selectRepresentativeSubmissions(
    submissions,
    attemptMode
  );
  const n = selected.length;

  const p1Stats: Part1Stat[] = [];
  const p2Stats: Part2Stat[] = [];
  const p3Stats: Part3Stat[] = [];

  if (n === 0) {
    return {
      totalSubmittedRows,
      totalStudents: 0,
      hasMultipleAttempts,
      canComputeDi: false,
      diUnavailableReason: null,
      p1Stats,
      p2Stats,
      p3Stats,
      hardQuestions: [],
      negativeDiQuestions: [],
    };
  }

  let minScore = Infinity;
  let maxScore = -Infinity;
  for (const s of selected) {
    const sc = s.score ?? 0;
    if (sc < minScore) minScore = sc;
    if (sc > maxScore) maxScore = sc;
  }

  let diUnavailableReason: string | null = null;
  if (n < 4) {
    diUnavailableReason = `Cần tối thiểu 4 học sinh nộp bài để tính độ phân biệt Dᵢ (hiện có ${n}).`;
  } else if (maxScore - minScore <= 1e-9) {
    diUnavailableReason = 'Các bài nộp đang có cùng mức điểm nên chưa tính được độ phân biệt Dᵢ.';
  }
  const canComputeDi = diUnavailableReason === null;

  const p1Count = getSectionQuestionCount(exam, 'part_1', 0);
  const p2Count = getSectionQuestionCount(exam, 'part_2', 1);
  const p3Count = getSectionQuestionCount(exam, 'part_3', 2);

  // Phần I
  for (let q = 1; q <= p1Count; q++) {
    let correct = 0;
    const choices = { A: 0, B: 0, C: 0, D: 0, blank: 0 };
    const entries: { score: number; itemValue: number }[] = [];

    for (const sub of selected) {
      const info = isPart1Correct(sub, exam, q);
      if (info.correct) correct++;
      if (info.choice === 'A' || info.choice === 'B' || info.choice === 'C' || info.choice === 'D') {
        choices[info.choice]++;
      } else {
        choices.blank++;
      }
      entries.push({ score: sub.score ?? 0, itemValue: info.correct ? 1 : 0 });
    }

    p1Stats.push({
      q,
      correct,
      rate: Math.round((correct / n) * 100),
      di: computeTieAwareDi(entries),
      choices,
    });
  }

  // Phần II (tỷ lệ điểm lũy tiến + chi tiết a/b/c/d + Dᵢ)
  for (let q = 1; q <= p2Count; q++) {
    let fullCorrect = 0;
    let totalItems = 0;
    let totalRatio = 0;
    const subSum = { a: 0, b: 0, c: 0, d: 0 };
    const entries: { score: number; itemValue: number }[] = [];

    for (const sub of selected) {
      const { correctCount, subCorrect } = getPart2Info(sub, exam, q);
      totalItems += correctCount;
      if (correctCount === 4) fullCorrect++;
      const ratio = PART2_PROGRESSIVE_RATIO[correctCount] ?? 0;
      totalRatio += ratio;
      if (subCorrect.a) subSum.a++;
      if (subCorrect.b) subSum.b++;
      if (subCorrect.c) subSum.c++;
      if (subCorrect.d) subSum.d++;
      entries.push({ score: sub.score ?? 0, itemValue: ratio });
    }

    p2Stats.push({
      q,
      rate: Math.round((totalRatio / n) * 100),
      avgCorrectItems: parseFloat((totalItems / n).toFixed(1)),
      fullRate: Math.round((fullCorrect / n) * 100),
      di: computeTieAwareDi(entries),
      subRates: {
        a: Math.round((subSum.a / n) * 100),
        b: Math.round((subSum.b / n) * 100),
        c: Math.round((subSum.c / n) * 100),
        d: Math.round((subSum.d / n) * 100),
      },
    });
  }

  // Phần III
  for (let q = 1; q <= p3Count; q++) {
    let correct = 0;
    let blankCount = 0;
    const wrongFreq = new Map<string, number>();
    const entries: { score: number; itemValue: number }[] = [];

    for (const sub of selected) {
      const info = getPart3Info(sub, exam, q);
      if (info.correct) {
        correct++;
      } else if (!info.raw) {
        blankCount++;
      } else {
        wrongFreq.set(info.raw, (wrongFreq.get(info.raw) || 0) + 1);
      }
      entries.push({ score: sub.score ?? 0, itemValue: info.correct ? 1 : 0 });
    }

    let topWrongAnswer: { value: string; count: number } | null = null;
    for (const [value, count] of wrongFreq.entries()) {
      if (count >= 2 && (!topWrongAnswer || count > topWrongAnswer.count)) {
        topWrongAnswer = { value, count };
      }
    }

    p3Stats.push({
      q,
      correct,
      rate: Math.round((correct / n) * 100),
      di: computeTieAwareDi(entries),
      blankCount,
      topWrongAnswer,
    });
  }

  // Ngưỡng đồng nhất Pᵢ < 25% và Dᵢ < 0 cho cả 3 phần
  const hardQuestions: string[] = [];
  p1Stats.filter((s) => s.rate < 25).forEach((s) => hardQuestions.push(`Câu ${s.q} (Phần I - Pᵢ ${s.rate}%)`));
  p2Stats.filter((s) => s.rate < 25).forEach((s) => hardQuestions.push(`Câu ${s.q} (Phần II - Pᵢ ${s.rate}%)`));
  p3Stats.filter((s) => s.rate < 25).forEach((s) => hardQuestions.push(`Câu ${s.q} (Phần III - Pᵢ ${s.rate}%)`));

  const negativeDiQuestions: string[] = [];
  p1Stats.filter((s) => s.di !== null && s.di < 0).forEach((s) => negativeDiQuestions.push(`Câu ${s.q} Phần I (Dᵢ = ${s.di})`));
  p2Stats.filter((s) => s.di !== null && s.di < 0).forEach((s) => negativeDiQuestions.push(`Câu ${s.q} Phần II (Dᵢ = ${s.di})`));
  p3Stats.filter((s) => s.di !== null && s.di < 0).forEach((s) => negativeDiQuestions.push(`Câu ${s.q} Phần III (Dᵢ = ${s.di})`));

  return {
    totalSubmittedRows,
    totalStudents: n,
    hasMultipleAttempts,
    canComputeDi,
    diUnavailableReason,
    p1Stats,
    p2Stats,
    p3Stats,
    hardQuestions,
    negativeDiQuestions,
  };
}
