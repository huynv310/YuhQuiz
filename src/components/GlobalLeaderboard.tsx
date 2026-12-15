import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Loader2, GraduationCap, Users, Timer, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { RankIcon, rankColor } from './RankBadge';
import { useSeasonCountdown } from '../hooks/useSeasonCountdown';
import { SchoolCombobox } from './SchoolCombobox';
import { canonicalSchoolName, findProvinceForSchool, normalizeSchoolKey } from '../lib/schools';
import { Badge, Button, Card, Tabs } from './ui';

interface TeacherRow {
  full_name: string;
  school: string | null;
  province?: string | null;
  exams_count: number;
  rank_tier: string;
}

interface StudentRow {
  full_name: string;
  school: string | null;
  province?: string | null;
  exams_completed: number;
  avg_score: number;
  rank_score: number;
  rank_tier: string;
}

interface GlobalLeaderboardProps {
  defaultRole: 'teacher' | 'student';
  bare?: boolean;
}

const PAGE_SIZE = 30;

const PositionBadge: React.FC<{ pos: number }> = ({ pos }) => {
  const tone =
    pos === 1
      ? 'warning'
      : pos === 2
        ? 'neutral'
        : pos === 3
          ? 'primary'
          : 'neutral';
  return (
    <Badge
      tone={tone}
      className={`font-mono tabular-nums font-bold min-w-[32px] justify-center ${
        pos > 3 ? 'bg-transparent border-transparent text-mutedForeground' : ''
      }`}
    >
      #{pos}
    </Badge>
  );
};

export const GlobalLeaderboard: React.FC<GlobalLeaderboardProps> = ({ defaultRole, bare = false }) => {
  const [tab, setTab] = useState<'teacher' | 'student'>(defaultRole);
  const [teachers, setTeachers] = useState<TeacherRow[] | null>(null);
  const [students, setStudents] = useState<StudentRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [provinceFilter, setProvinceFilter] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [inferredProvs, setInferredProvs] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const { label: countdownLabel, resetDate } = useSeasonCountdown();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (tab === 'teacher' && teachers !== null) return;
      if (tab === 'student' && students !== null) return;
      setLoading(true);
      if (tab === 'teacher') {
        const { data } = await supabase.rpc('get_teacher_leaderboard', { p_limit: 200 });
        if (alive) setTeachers(data || []);
      } else {
        const { data } = await supabase.rpc('get_student_leaderboard', { p_limit: 200 });
        if (alive) setStudents(data || []);
      }
      if (alive) setLoading(false);
    };
    load();
    return () => {
      alive = false;
    };
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const switchTab = (t: 'teacher' | 'student') => {
    setTab(t);
    setPage(0);
  };

  useEffect(() => {
    const raw = tab === 'teacher' ? teachers : students;
    if (!raw || !provinceFilter) return;
    let alive = true;
    const missing = raw.filter((r) => !r.province && r.school).map((r) => canonicalSchoolName(r.school));
    const unique = Array.from(new Set(missing)).filter((s) => s && !(s in inferredProvs));
    if (unique.length === 0) return;
    Promise.all(unique.map(async (s) => [s, await findProvinceForSchool(s)] as const)).then((pairs) => {
      if (!alive) return;
      setInferredProvs((prev) => ({ ...prev, ...Object.fromEntries(pairs) }));
    });
    return () => {
      alive = false;
    };
  }, [tab, teachers, students, provinceFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredRows = useMemo(() => {
    const raw = tab === 'teacher' ? teachers : students;
    if (!raw) return null;
    const key = normalizeSchoolKey(schoolFilter);
    return raw.filter((r) => {
      const canon = canonicalSchoolName(r.school);
      if (provinceFilter) {
        const rowProv = r.province || inferredProvs[canon] || '';
        if (rowProv !== provinceFilter) return false;
      }
      if (!key) return true;
      return normalizeSchoolKey(canon) === key || normalizeSchoolKey(canon).includes(key);
    });
  }, [tab, teachers, students, provinceFilter, schoolFilter, inferredProvs]);

  const totalPages = filteredRows ? Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE)) : 1;
  const pageRows = filteredRows
    ? filteredRows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
    : null;
  const pageStart = page * PAGE_SIZE;

  return (
    <div className={bare ? '' : 'max-w-5xl mx-auto w-full px-4 md:px-8'}>
      <div className={bare ? '' : 'py-6'}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" aria-hidden="true" />
            <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
              Bảng xếp hạng toàn hệ thống
            </h2>
          </div>
          <Badge tone="neutral" className="bg-surface tabular-nums py-1 px-3">
            <Timer className="w-3.5 h-3.5 text-mutedForeground/80" aria-hidden="true" />
            <span>Mùa mới sau:</span>
            <span className="text-primary font-mono font-semibold">{countdownLabel}</span>
          </Badge>
        </div>

        <p className="text-xs sm:text-sm text-mutedForeground mb-4">
          {tab === 'teacher'
            ? 'Xếp theo số đề thi chính thức đã đóng góp và có học sinh nộp bài trong năm học hiện tại.'
            : 'Xếp theo điểm ưu tiên số lượng đề đã làm trong năm học hiện tại.'}
        </p>

        {/* Controls: Segmented Tab + Strict 2-Step Province/School Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <Tabs
            value={tab}
            onChange={(v) => switchTab(v)}
            ariaLabel="Chọn bảng xếp hạng"
            items={[
              { id: 'teacher', label: 'Giáo viên', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
              { id: 'student', label: 'Học sinh', icon: <Users className="w-4 h-4 shrink-0" /> },
            ]}
          />

          <SchoolCombobox
            pill
            size="sm"
            province={provinceFilter}
            onProvinceChange={(prov) => {
              setProvinceFilter(prov);
              setSchoolFilter('');
              setPage(0);
            }}
            value={schoolFilter}
            onChange={(name) => {
              setSchoolFilter(name);
              setPage(0);
            }}
            allowAllOption
            allLabel="Mọi trường trong tỉnh"
            ariaLabel="Lọc bảng xếp hạng theo trường"
            className="w-full lg:w-[440px]"
          />
        </div>

        <Card padding="none" className="overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-mutedForeground text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải bảng xếp hạng...</span>
            </div>
          ) : !pageRows || pageRows.length === 0 ? (
            <p className="p-10 text-center text-mutedForeground text-sm">
              {tab === 'teacher'
                ? 'Chưa có giáo viên nào phù hợp điều kiện lọc.'
                : 'Chưa có học sinh nào phù hợp điều kiện lọc.'}
            </p>
          ) : (
            <>
              {/* Mobile Stacked Card View (< 768px) — zero horizontal overflow */}
              <div className="md:hidden divide-y divide-border/70">
                {tab === 'teacher'
                  ? (pageRows as TeacherRow[]).map((t, i) => (
                      <div key={i} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PositionBadge pos={pageStart + i + 1} />
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-foreground truncate">
                              {t.full_name || '—'}
                            </div>
                            <div className="text-xs text-mutedForeground truncate">
                              {canonicalSchoolName(t.school) || '—'} ·{' '}
                              <span style={{ color: rankColor(t.rank_tier) }} className="font-medium">
                                {t.rank_tier}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums font-bold text-sm text-primary">
                            {t.exams_count}
                          </div>
                          <div className="text-[11px] text-mutedForeground/80">đề</div>
                        </div>
                      </div>
                    ))
                  : (pageRows as StudentRow[]).map((s, i) => (
                      <div key={i} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PositionBadge pos={pageStart + i + 1} />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-foreground truncate">
                                {s.full_name || '—'}
                              </div>
                              <div className="text-xs text-mutedForeground truncate">
                                {canonicalSchoolName(s.school) || '—'}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums font-bold text-sm text-primary">
                              {Number(s.rank_score).toFixed(2)}
                            </div>
                            <div className="text-[11px] text-mutedForeground/80">điểm XH</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-mutedForeground pl-9 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <RankIcon tier={s.rank_tier} size={18} />
                            <span style={{ color: rankColor(s.rank_tier) }} className="font-medium">
                              {s.rank_tier}
                            </span>
                          </span>
                          <span>
                            {s.exams_completed} đề · TB {Number(s.avg_score).toFixed(1)}
                          </span>
                        </div>
                      </div>
                    ))}
              </div>

              {/* Desktop Table View (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                {tab === 'teacher' ? (
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-xs font-medium text-mutedForeground border-b border-border bg-surfaceMuted/60">
                        <th className="px-4 py-3 w-20">Hạng</th>
                        <th className="px-4 py-3">Danh hiệu</th>
                        <th className="px-4 py-3">Họ tên</th>
                        <th className="px-4 py-3">Trường công tác</th>
                        <th className="px-4 py-3 text-right">Số đề đóng góp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {(pageRows as TeacherRow[]).map((t, i) => (
                        <tr key={i} className="hover:bg-surfaceMuted transition-colors">
                          <td className="px-4 py-3">
                            <PositionBadge pos={pageStart + i + 1} />
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <RankIcon tier={t.rank_tier} size={24} />
                              <span className="font-semibold text-xs whitespace-nowrap" style={{ color: rankColor(t.rank_tier) }}>
                                {t.rank_tier}
                              </span>
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-sm text-foreground">
                            {t.full_name || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-mutedForeground">
                            {canonicalSchoolName(t.school) || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-primary">
                            {t.exams_count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-xs font-medium text-mutedForeground border-b border-border bg-surfaceMuted/60">
                        <th className="px-4 py-3 w-20">Hạng</th>
                        <th className="px-4 py-3">Danh hiệu</th>
                        <th className="px-4 py-3">Họ tên</th>
                        <th className="px-4 py-3">Trường học</th>
                        <th className="px-4 py-3 text-right">Số đề đã làm</th>
                        <th className="px-4 py-3 text-right">Điểm TB</th>
                        <th className="px-4 py-3 text-right">Điểm xếp hạng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {(pageRows as StudentRow[]).map((s, i) => (
                        <tr key={i} className="hover:bg-surfaceMuted transition-colors">
                          <td className="px-4 py-3">
                            <PositionBadge pos={pageStart + i + 1} />
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <RankIcon tier={s.rank_tier} size={24} />
                              <span className="font-semibold text-xs whitespace-nowrap" style={{ color: rankColor(s.rank_tier) }}>
                                {s.rank_tier}
                              </span>
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-sm text-foreground">
                            {s.full_name || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-mutedForeground">
                            {canonicalSchoolName(s.school) || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-mutedForeground">
                            {s.exams_completed}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-mutedForeground">
                            {Number(s.avg_score).toFixed(1)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-primary">
                            {Number(s.rank_score).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </Card>

        {filteredRows && filteredRows.length > PAGE_SIZE && (
          <div className="flex items-center justify-between mt-3 text-xs text-mutedForeground tabular-nums">
            <span>
              Hiển thị {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredRows.length)} / {filteredRows.length}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Trước
              </Button>
              <span className="px-2 font-mono font-semibold text-mutedForeground">
                {page + 1}/{totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
