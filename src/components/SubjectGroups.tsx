import React from 'react';
import { Search, Hash, RotateCcw } from 'lucide-react';
import { SUBJECT_PRESETS, GRADES } from '../constants/subjectPresets';
import { canonicalSchoolName, normalizeSchoolKey } from '../lib/schools';
import { ThemedSelect } from './ui/ThemedSelect';

export interface ExamLike {
  id: string;
  title: string;
  subject: string;
  grade?: number | null;
  short_id?: string | null;
  teacher_name?: string | null;
  school_name?: string | null;
  school_id?: string | null;
  start_at?: string | null;
  end_at?: string | null;
}

/** Tìm theo tên, mã đề hoặc tên giáo viên (không phân biệt dấu); lọc theo khối, môn, trường. */
export function filterExams<T extends ExamLike>(
  items: T[],
  query: string,
  grade: number | 'all',
  subject: string = 'all',
  schoolFilter: string = 'all'
): T[] {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase();
  const q = fold(query.trim());
  const schKey = schoolFilter && schoolFilter !== 'all' ? normalizeSchoolKey(schoolFilter) : '';

  return items.filter((e) => {
    if (grade !== 'all' && e.grade !== grade) return false;
    if (subject !== 'all' && e.subject !== subject) return false;
    if (schKey) {
      const itemSchKey = normalizeSchoolKey(canonicalSchoolName(e.school_name));
      if (e.school_id !== schoolFilter && itemSchKey !== schKey && !itemSchKey.includes(schKey)) {
        return false;
      }
    }
    if (!q) return true;
    return (
      fold(e.title).includes(q) ||
      fold(e.teacher_name || '').includes(q) ||
      fold(canonicalSchoolName(e.school_name)).includes(q) ||
      (e.short_id || '').toLowerCase().includes(q) ||
      e.id.toLowerCase() === q
    );
  });
}

export const ExamSearchBar: React.FC<{
  query: string;
  onQuery: (v: string) => void;
  grade: number | 'all';
  onGrade: (v: number | 'all') => void;
  subject: string;
  onSubject: (v: string) => void;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  extraControls?: React.ReactNode;
}> = ({
  query,
  onQuery,
  grade,
  onGrade,
  subject,
  onSubject,
  hasActiveFilters = false,
  onResetFilters,
  extraControls,
}) => (
  <div className="flex flex-wrap items-center gap-2">
    <label className="relative flex-1 min-w-[200px]">
      <span className="sr-only">Tìm theo tên đề, mã đề hoặc giáo viên</span>
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-mutedForeground pointer-events-none" />
      <input
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Tìm tên hoặc mã đề..."
        className="field-pill pl-9"
      />
    </label>
    {extraControls}
    <ThemedSelect
      pill
      size="sm"
      ariaLabel="Lọc theo môn"
      value={subject}
      onChange={(v) => onSubject(v)}
      options={[
        { value: 'all', label: 'Mọi môn' },
        ...Object.keys(SUBJECT_PRESETS).map((s) => ({ value: s, label: s })),
      ]}
      containerClassName="w-auto min-w-[128px]"
    />
    <ThemedSelect
      pill
      size="sm"
      ariaLabel="Lọc theo khối"
      value={String(grade)}
      onChange={(v) => onGrade(v === 'all' ? 'all' : Number(v))}
      options={[
        { value: 'all', label: 'Mọi khối' },
        ...GRADES.map((g) => ({ value: String(g), label: `Khối ${g}` })),
      ]}
      containerClassName="w-auto min-w-[118px]"
    />
    {hasActiveFilters && onResetFilters && (
      <button
        type="button"
        onClick={onResetFilters}
        className="btn btn-secondary !px-3 !py-2 text-xs"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Đặt lại</span>
      </button>
    )}
  </div>
);

/** Chip mã đề + khối, dùng chung cho mọi thẻ đề. */
export const ExamIdChips: React.FC<{ exam: { short_id?: string | null; grade?: number | null } }> = ({
  exam,
}) => (
  <>
    {exam.grade ? <span className="chip chip-muted">Khối {exam.grade}</span> : null}
    {exam.short_id ? (
      <span className="chip chip-muted font-mono tabular-nums">
        <Hash className="w-3 h-3" />
        {exam.short_id}
      </span>
    ) : null}
  </>
);

/** Nhóm đề theo môn (giữ lại cho ExamManager). */
export function SubjectGroups<T extends ExamLike>({
  items,
  renderItem,
  empty = 'Không có đề phù hợp.',
  onReset,
}: {
  items: T[];
  renderItem: (item: T) => React.ReactNode;
  empty?: string;
  onReset?: () => void;
}) {
  if (items.length === 0) {
    return (
      <div className="bg-[var(--yq-surface-glass)] backdrop-blur-md rounded-[27px] border border-dashed border-border p-6 text-center space-y-3">
        <p className="text-sm text-mutedForeground">{empty}</p>
        {onReset && (
          <button type="button" onClick={onReset} className="btn btn-secondary !text-xs">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Xóa bộ lọc</span>
          </button>
        )}
      </div>
    );
  }
  const order = Object.keys(SUBJECT_PRESETS);
  const groups = new Map<string, T[]>();
  items.forEach((e) => groups.set(e.subject, [...(groups.get(e.subject) || []), e]));
  const subjects = Array.from(groups.keys()).sort((a, b) => {
    const ia = order.indexOf(a),
      ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, 'vi');
  });
  return (
    <div className="space-y-5">
      {subjects.map((sub) => (
        <section key={sub} aria-labelledby={`subj-${sub}`} className="space-y-2.5">
          <h3 id={`subj-${sub}`} className="flex items-center gap-2 text-xs font-semibold text-mutedForeground">
            <span
              className="w-2 h-2 rounded-full"
              style={{ background: SUBJECT_PRESETS[sub]?.color || '#64748B' }}
            />
            <span>{sub}</span>
            <span className="text-mutedForeground/80 font-mono tabular-nums">({groups.get(sub)!.length})</span>
          </h3>
          <div className="space-y-2.5">
            {groups.get(sub)!.map((it) => (
              <React.Fragment key={it.id}>{renderItem(it)}</React.Fragment>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
