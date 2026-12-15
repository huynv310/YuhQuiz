import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  Trophy,
  ArrowRight,
  Plus,
  Eye,
  Download,
  RotateCcw,
  KeyRound,
  Lock,
  Globe,
  Building2,
  QrCode,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Exam } from '../../types/exam';
import { JoinClassModal } from '../JoinClassModal';
import { LeaderboardModal } from '../LeaderboardModal';
import { QrScannerModal } from '../QrScannerModal';
import { SchoolCombobox } from '../SchoolCombobox';
import { SchoolContextOption } from '../AppShell';
import { SUBJECT_PRESETS } from '../../constants/subjectPresets';
import { RescuePanel } from './RescuePanel';
import { downloadRescue } from '../../lib/rescue';
import { ExamSearchBar, filterExams } from '../SubjectGroups';
import { RankBadge } from '../RankBadge';
import { useMyRank } from '../../hooks/useMyRank';
import { canonicalSchoolName, findProvinceForSchool, normalizeSchoolKey } from '../../lib/schools';
import { Badge, Button, Card, Tabs } from '../ui';
import { ThemedSelect } from '../ui/ThemedSelect';

interface ExamListProps {
  currentUser: any;
  profile?: any;
  section?: 'exams' | 'classes' | 'history';
  selectedSchoolContext?: string;
  schoolOptions?: SchoolContextOption[];
  onReviewExam?: (examId: string, studentName: string, className: string, school: string, submissionId?: string) => void;
  onStartExam: (examId: string, studentName: string, className: string, school: string) => void;
  onLogout: () => void;
  onSwitchToTeacher?: () => void;
}

type ExamScopeTab = 'todo' | 'public';
type AttemptFilter = 'all' | 'todo' | 'done';

const PAGE_SIZE = 12;

type TimeState = 'ongoing' | 'upcoming' | 'always' | 'ended';

function getExamTimeState(ex: any, nowMs: number): {
  state: TimeState;
  label: string;
  tone: string;
  sortRank: number;
  urgencyMs: number;
} {
  const startMs = ex.start_at ? new Date(ex.start_at).getTime() : null;
  const endMs = ex.end_at ? new Date(ex.end_at).getTime() : null;

  if (endMs && nowMs > endMs) {
    return {
      state: 'ended',
      label: 'Đã đóng',
      tone: 'bg-surfaceMuted text-mutedForeground border-border',
      sortRank: 3,
      urgencyMs: Number.MAX_SAFE_INTEGER,
    };
  }
  if (startMs && nowMs < startMs) {
    const startDate = new Date(startMs);
    const timeStr = startDate.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
    return {
      state: 'upcoming',
      label: `Mở ${timeStr}`,
      tone: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
      sortRank: 2,
      urgencyMs: startMs - nowMs,
    };
  }
  if (endMs) {
    const diffMin = Math.max(1, Math.round((endMs - nowMs) / 60000));
    const remainLabel =
      diffMin < 60
        ? `Đang mở · Còn ${diffMin} phút`
        : diffMin < 24 * 60
          ? `Đang mở · Còn ${Math.floor(diffMin / 60)} giờ`
          : `Đang mở · Còn ${Math.floor(diffMin / (24 * 60))} ngày`;
    return {
      state: 'ongoing',
      label: remainLabel,
      tone:
        diffMin <= 180
          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
      sortRank: 0,
      urgencyMs: endMs - nowMs,
    };
  }
  return {
    state: 'always',
    label: 'Mở tự do',
    tone: 'bg-primary-light text-primary border-accent/35',
    sortRank: 1,
    urgencyMs: Number.MAX_SAFE_INTEGER - 1,
  };
}

function getQuestionCount(ex: any): number {
  const secs = ex?.config?.sections;
  if (!Array.isArray(secs)) return 0;
  return secs.reduce((sum: number, s: any) => sum + (Number(s?.question_count) || 0), 0);
}

export const ExamList: React.FC<ExamListProps> = ({
  currentUser,
  profile,
  section = 'exams',
  selectedSchoolContext = 'all',
  onStartExam,
  onReviewExam,
}) => {
  const navigate = useNavigate();
  const [exams, setExams] = useState<any[]>([]);
  const [joinedClasses, setJoinedClasses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [scopeTab, setScopeTab] = useState<ExamScopeTab>('todo');
  const [selectedClassTab, setSelectedClassTab] = useState<string>('all');
  const [examQuery, setExamQuery] = useState('');
  const [examGrade, setExamGrade] = useState<number | 'all'>('all');
  const [examSubject, setExamSubject] = useState('all');
  const [publicProvinceFilter, setPublicProvinceFilter] = useState('');
  const [publicSchoolFilter, setPublicSchoolFilter] = useState('');
  const [inferredExamProvs, setInferredExamProvs] = useState<Record<string, string>>({});
  const [attemptFilter, setAttemptFilter] = useState<AttemptFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Quick join by 6-char code
  const [quickCode, setQuickCode] = useState('');
  const [isQrOpen, setIsQrOpen] = useState(false);

  // Modals
  const [isJoinClassOpen, setIsJoinClassOpen] = useState(false);
  const [selectedLeaderboardExam, setSelectedLeaderboardExam] = useState<Exam | null>(null);
  const [exportErrors, setExportErrors] = useState<Record<string, string>>({});
  const { rank } = useMyRank(currentUser?.id, 'student');

  const loadStudentData = async () => {
    if (!currentUser?.id) return;
    setIsLoading(true);
    try {
      const { data: mems } = await supabase
        .from('class_memberships')
        .select('*')
        .eq('student_id', currentUser.id);

      let classes: any[] = [];
      const classIds = (mems || []).map((m: any) => m.class_id).filter(Boolean);
      if (classIds.length > 0) {
        const { data: classList } = await supabase
          .from('classrooms')
          .select('*')
          .in('id', classIds);
        classes = classList || [];
      }
      setJoinedClasses(classes);

      const classMap = new Map<string, any>();
      classes.forEach((c) => classMap.set(c.id, c));

      const { data: pubExams } = await supabase
        .from('public_exams')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      let assignedExams: any[] = [];
      if (classIds.length > 0) {
        const { data: assigns } = await supabase
          .from('exam_assignments')
          .select('exam_id, class_id, start_at, end_at')
          .in('class_id', classIds);

        if (assigns && assigns.length > 0) {
          const assignedExamIds = Array.from(new Set(assigns.map((a: any) => a.exam_id)));
          const { data: assignedExList } = await supabase
            .from('public_exams')
            .select('*')
            .in('id', assignedExamIds);

          if (assignedExList) {
            assignedExams = assignedExList.map((ex: any) => {
              const myAssigns = assigns.filter((a: any) => a.exam_id === ex.id);
              const assignedCls = myAssigns.map((a: any) => classMap.get(a.class_id)).filter(Boolean);
              const classNames = assignedCls.map((c: any) => c.name || 'Lớp học');
              const cIds = myAssigns.map((a: any) => a.class_id);
              const classSchool = canonicalSchoolName(assignedCls[0]?.school);
              const classSchoolId = assignedCls[0]?.school_id || null;
              return {
                ...ex,
                isAssigned: true,
                assignedClassIds: cIds,
                assignedClassNames: classNames,
                school_name: canonicalSchoolName(ex.school_name) || classSchool || null,
                school_id: ex.school_id || classSchoolId,
              };
            });
          }
        }
      }

      const examMap = new Map<string, any>();
      (pubExams || []).forEach((e) => {
        const isSchool = e.visibility === 'school';
        if (!e.is_private) {
          examMap.set(e.id, {
            ...e,
            isAssigned: false,
            isSchoolScoped: isSchool,
            school_name: canonicalSchoolName(e.school_name) || null,
          });
        }
      });
      assignedExams.forEach((e) => examMap.set(e.id, { ...e, isAssigned: true }));
      setExams(Array.from(examMap.values()));

      const { data: subs } = await supabase
        .from('submissions')
        .select('*')
        .eq('student_id', currentUser.id)
        .order('submitted_at', { ascending: false });

      if (subs) setSubmissions(subs);
    } catch (err) {
      console.warn('Lỗi nạp dữ liệu học sinh:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStudentData();
  }, [currentUser]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [scopeTab, selectedClassTab, examQuery, examGrade, examSubject, publicProvinceFilter, publicSchoolFilter, attemptFilter, selectedSchoolContext]);

  const handleReviewOne = (ex: any, sub: any) => {
    const sName = profile?.full_name || currentUser?.full_name || currentUser?.email?.split('@')[0] || 'Học sinh';
    const cName = ex.assignedClassNames?.[0] || joinedClasses[0]?.name || '12A';
    const school = canonicalSchoolName(profile?.school) || 'THPT';
    onReviewExam?.(ex.id, sub?.student_name || sName, sub?.class_name || cName, school, sub?.id);
  };

  const handleLaunchExam = (ex: any) => {
    const sName = profile?.full_name || currentUser?.full_name || currentUser?.email?.split('@')[0] || 'Học sinh';
    const cName = ex.assignedClassNames?.[0] || joinedClasses[0]?.name || '12A';
    const school = canonicalSchoolName(profile?.school) || 'THPT';
    onStartExam(ex.id, sName, cName, school);
  };

  const handleQuickExamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickCode.trim();
    if (!raw) return;
    const match = raw.match(/examId=([A-Za-z0-9-]+)|\/exam\/([A-Za-z0-9-]+)\/prep/i);
    const code = (match?.[1] || match?.[2] || raw).trim().toUpperCase();
    onStartExam(code, '', '', '');
  };

  const matchesSchoolContext = (itemSchoolId?: string | null, itemSchoolName?: string | null) => {
    if (!selectedSchoolContext || selectedSchoolContext === 'all') return true;
    if (itemSchoolId && itemSchoolId === selectedSchoolContext) return true;
    const normItem = normalizeSchoolKey(canonicalSchoolName(itemSchoolName));
    const normCtx = normalizeSchoolKey(selectedSchoolContext);
    return Boolean(normItem && normCtx && normItem === normCtx);
  };

  const contextClasses = useMemo(
    () => joinedClasses.filter((c) => matchesSchoolContext(c.school_id, c.school)),
    [joinedClasses, selectedSchoolContext]
  );

  const submittedMap = useMemo(() => {
    const map = new Map<string, any>();
    submissions.forEach((s) => {
      if (s.status === 'submitted' && !map.has(s.exam_id)) {
        map.set(s.exam_id, s);
      }
    });
    return map;
  }, [submissions]);

  const todoExams = useMemo(() => {
    const nowMs = Date.now();
    return exams
      .filter((e) => {
        if (!(e.isAssigned || e.isSchoolScoped)) return false;
        if (!matchesSchoolContext(e.school_id, e.school_name)) return false;
        if (selectedClassTab !== 'all' && !e.assignedClassIds?.includes(selectedClassTab)) return false;
        return true;
      })
      .sort((a, b) => {
        const aDone = submittedMap.has(a.id) ? 1 : 0;
        const bDone = submittedMap.has(b.id) ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        const ta = getExamTimeState(a, nowMs);
        const tb = getExamTimeState(b, nowMs);
        if (ta.sortRank !== tb.sortRank) return ta.sortRank - tb.sortRank;
        return ta.urgencyMs - tb.urgencyMs;
      });
  }, [exams, selectedSchoolContext, selectedClassTab, submittedMap]);

  const publicPoolExams = useMemo(() => {
    return exams.filter((e) => !e.isAssigned && !e.isSchoolScoped && !e.is_private);
  }, [exams]);

  useEffect(() => {
    if (scopeTab !== 'public' || !publicProvinceFilter) return;
    let alive = true;
    const missing = publicPoolExams
      .filter((e) => !e.school_province && e.school_name)
      .map((e) => canonicalSchoolName(e.school_name));
    const unique = Array.from(new Set(missing)).filter((s) => s && !(s in inferredExamProvs));
    if (unique.length === 0) return;
    Promise.all(unique.map(async (s) => [s, await findProvinceForSchool(s)] as const)).then((pairs) => {
      if (!alive) return;
      setInferredExamProvs((prev) => ({ ...prev, ...Object.fromEntries(pairs) }));
    });
    return () => {
      alive = false;
    };
  }, [scopeTab, publicProvinceFilter, publicPoolExams]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nếu chưa có bài lớp/trường giao và có đề công khai, tự mở tab phù hợp hoặc giữ tab rõ ràng
  useEffect(() => {
    if (!isLoading && todoExams.length === 0 && publicPoolExams.length > 0 && selectedClassTab === 'all') {
      setScopeTab('public');
    }
  }, [isLoading, todoExams.length, publicPoolExams.length, selectedClassTab]);

  const activePool = scopeTab === 'todo' ? todoExams : publicPoolExams;

  const subjectCounts = useMemo(() => {
    const base = filterExams(
      activePool,
      examQuery,
      examGrade,
      'all',
      scopeTab === 'public' ? publicSchoolFilter || 'all' : 'all'
    ).filter((ex) => {
      if (scopeTab === 'public' && publicProvinceFilter) {
        const prov = ex.school_province || inferredExamProvs[canonicalSchoolName(ex.school_name)] || '';
        if (prov !== publicProvinceFilter) return false;
      }
      if (attemptFilter === 'todo') return !submittedMap.has(ex.id);
      if (attemptFilter === 'done') return submittedMap.has(ex.id);
      return true;
    });
    const map = new Map<string, number>();
    base.forEach((e) => map.set(e.subject, (map.get(e.subject) || 0) + 1));
    const order = Object.keys(SUBJECT_PRESETS);
    return Array.from(map.entries()).sort(([a], [b]) => {
      const ia = order.indexOf(a),
        ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, 'vi');
    });
  }, [activePool, examQuery, examGrade, scopeTab, publicProvinceFilter, publicSchoolFilter, inferredExamProvs, attemptFilter, submittedMap]);

  const filteredExams = useMemo(() => {
    return filterExams(
      activePool,
      examQuery,
      examGrade,
      examSubject,
      scopeTab === 'public' ? publicSchoolFilter || 'all' : 'all'
    ).filter((ex) => {
      if (scopeTab === 'public' && publicProvinceFilter) {
        const prov = ex.school_province || inferredExamProvs[canonicalSchoolName(ex.school_name)] || '';
        if (prov !== publicProvinceFilter) return false;
      }
      if (attemptFilter === 'todo') return !submittedMap.has(ex.id);
      if (attemptFilter === 'done') return submittedMap.has(ex.id);
      return true;
    });
  }, [activePool, examQuery, examGrade, examSubject, scopeTab, publicProvinceFilter, publicSchoolFilter, inferredExamProvs, attemptFilter, submittedMap]);

  const visibleExams = filteredExams.slice(0, visibleCount);
  const hasMore = filteredExams.length > visibleCount;

  const hasActiveFilters = Boolean(
    examQuery.trim() ||
      examGrade !== 'all' ||
      examSubject !== 'all' ||
      publicProvinceFilter.trim() ||
      publicSchoolFilter.trim() ||
      attemptFilter !== 'all'
  );

  const resetFilters = () => {
    setExamQuery('');
    setExamGrade('all');
    setExamSubject('all');
    setPublicProvinceFilter('');
    setPublicSchoolFilter('');
    setAttemptFilter('all');
  };

  const selectedClassObj = joinedClasses.find((c) => c.id === selectedClassTab);
  const selectedClassName = selectedClassObj ? selectedClassObj.name : null;

  const classSubs = submissions.filter((s) => {
    if (selectedClassTab === 'all') return true;
    return s.class_name?.toLowerCase() === selectedClassName?.toLowerCase();
  });
  const completedSubs = classSubs.filter((s) => s.status === 'submitted' && s.score !== null);
  const classAvgScore =
    completedSubs.length > 0
      ? (completedSubs.reduce((a, b) => a + (b.score || 0), 0) / completedSubs.length).toFixed(1)
      : '--';

  const displayFullName =
    profile?.full_name || currentUser?.full_name || currentUser?.email?.split('@')[0] || 'Học sinh';
  const displayInitial = displayFullName.trim().charAt(0).toUpperCase() || 'H';
  const displaySchool = canonicalSchoolName(profile?.school) || 'Chưa chọn trường';
  const isStudentAccount = profile?.role !== 'teacher';

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-5 md:py-6 space-y-5">
      {/* 1. COMPACT STUDENT HEADER BANNER (2 chỉ số + 1 nút vào lớp, không blob gradient) */}
      <Card padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full bg-primary text-primary-ink font-heading font-bold text-lg flex items-center justify-center shrink-0">
            {displayInitial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading font-bold text-lg sm:text-xl text-foreground truncate">
                {displayFullName}
              </h1>
              <Badge tone="neutral">Học sinh</Badge>
              {rank && rank.role === 'student' && (
                <RankBadge tier={rank.rank_tier} size={22} className="!gap-1 text-xs" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mutedForeground mt-1">
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-mutedForeground/80" />
                <span>{displaySchool}</span>
              </span>
              {isStudentAccount && profile?.user_code && (
                <>
                  <span>·</span>
                  <span className="font-mono tabular-nums text-mutedForeground">{profile.user_code}</span>
                </>
              )}
              {rank?.role === 'student' && rank?.position && (
                <>
                  <span>·</span>
                  <span className="tabular-nums">
                    Hạng <strong className="text-mutedForeground">#{rank.position}</strong>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-2 flex-1 sm:flex-none">
            <div className="bg-surfaceMuted/60 border border-border rounded-2xl px-3.5 py-2 text-center">
              <span className="text-[11px] font-medium text-mutedForeground block">
                {selectedClassName ? `Điểm TB ${selectedClassName}` : 'Điểm TB tích lũy'}
              </span>
              <span className="text-lg font-bold text-foreground font-mono tabular-nums">
                {classAvgScore}
              </span>
            </div>
            <div className="bg-surfaceMuted/60 border border-border rounded-2xl px-3.5 py-2 text-center">
              <span className="text-[11px] font-medium text-mutedForeground block">Bài đã nộp</span>
              <span className="text-lg font-bold text-foreground font-mono tabular-nums">
                {completedSubs.length}
              </span>
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={() => setIsJoinClassOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
            className="w-full sm:w-auto shrink-0"
          >
            Vào lớp mới
          </Button>
        </div>
      </Card>

      {/* 2. TOP SECTION SWITCHER + QUICK EXAM CODE ENTRY (Khi ở /student/exams) */}
      {section === 'exams' && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Intent Tabs */}
            <Tabs
              ariaLabel="Phân loại kỳ thi"
              value={scopeTab}
              onChange={(v) => setScopeTab(v as ExamScopeTab)}
              className="self-start max-w-full overflow-x-auto"
              items={[
                { id: 'todo', label: 'Cần làm', count: todoExams.length },
                { id: 'public', label: 'Kho đề công khai', count: publicPoolExams.length },
              ]}
            />

            {/* Quick Exam Code Bar */}
            <form onSubmit={handleQuickExamSubmit} className="flex items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-64">
                <KeyRound className="w-4 h-4 text-mutedForeground/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value)}
                  placeholder="Nhập mã đề..."
                  aria-label="Nhập mã đề thi nhanh"
                  className="field-pill pl-10 font-mono text-xs sm:text-sm"
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => setIsQrOpen(true)}
                aria-label="Quét mã QR đề thi"
                title="Quét mã QR"
                className="!px-3"
              >
                <QrCode className="w-4 h-4" />
              </Button>
              <Button
                type="submit"
                disabled={!quickCode.trim()}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="shrink-0"
              >
                Vào thi
              </Button>
            </form>
          </div>

          {/* Class Pills inside 'Cần làm' */}
          {scopeTab === 'todo' && contextClasses.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              <span className="font-medium text-mutedForeground shrink-0">Lớp của tôi:</span>
              <button
                type="button"
                onClick={() => setSelectedClassTab('all')}
                className={`px-3.5 py-1.5 rounded-full font-medium whitespace-nowrap border transition-colors ${
                  selectedClassTab === 'all'
                    ? 'bg-primary text-primary-ink border-primary'
                    : 'bg-surface text-mutedForeground border-border hover:bg-surfaceMuted'
                }`}
              >
                Tất cả lớp
              </button>
              {contextClasses.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassTab(cls.id)}
                  className={`px-3.5 py-1.5 rounded-full font-medium whitespace-nowrap border transition-colors ${
                    selectedClassTab === cls.id
                      ? 'bg-primary text-primary-ink border-primary'
                      : 'bg-surface text-mutedForeground border-border hover:bg-surfaceMuted'
                  }`}
                >
                  {cls.name} · {cls.subject}
                </button>
              ))}
            </div>
          )}

          {/* Faceted Filter Bar + Subject Quick Chips */}
          <Card padding="md" className="space-y-3">
            <ExamSearchBar
              query={examQuery}
              onQuery={setExamQuery}
              grade={examGrade}
              onGrade={setExamGrade}
              subject={examSubject}
              onSubject={setExamSubject}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={resetFilters}
              extraControls={
                <>
                  {scopeTab === 'public' && (
                    <SchoolCombobox
                      pill
                      size="sm"
                      province={publicProvinceFilter}
                      onProvinceChange={(prov) => {
                        setPublicProvinceFilter(prov);
                        setPublicSchoolFilter('');
                      }}
                      value={publicSchoolFilter}
                      onChange={(name) => setPublicSchoolFilter(name)}
                      allowAllOption
                      allLabel="Mọi trường trong tỉnh"
                      ariaLabel="Lọc theo trường"
                      className="w-full lg:w-[390px]"
                    />
                  )}
                  <ThemedSelect
                    pill
                    size="sm"
                    ariaLabel="Lọc theo trạng thái làm bài"
                    value={attemptFilter}
                    onChange={(v) => setAttemptFilter(v as AttemptFilter)}
                    options={[
                      { value: 'all', label: 'Mọi trạng thái' },
                      { value: 'todo', label: 'Chưa làm' },
                      { value: 'done', label: 'Đã nộp' },
                    ]}
                    containerClassName="w-auto min-w-[138px]"
                  />
                </>
              }
            />

            {/* Subject Quick Chips */}
            {subjectCounts.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-1 pr-4">
                <button
                  type="button"
                  onClick={() => setExamSubject('all')}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
                    examSubject === 'all'
                      ? 'bg-primary-light text-primary border-accent/35 font-semibold'
                      : 'bg-surfaceMuted/60 text-mutedForeground border-border hover:bg-surfaceMuted'
                  }`}
                >
                  Tất cả ({subjectCounts.reduce((sum, [, c]) => sum + c, 0)})
                </button>
                {subjectCounts.map(([sub, cnt]) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setExamSubject(examSubject === sub ? 'all' : sub)}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors flex items-center gap-1.5 ${
                      examSubject === sub
                        ? 'bg-primary-light text-primary border-accent/35 font-semibold'
                        : 'bg-surfaceMuted/60 text-mutedForeground border-border hover:bg-surfaceMuted'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: SUBJECT_PRESETS[sub]?.color || '#64748B' }}
                    />
                    <span>{sub}</span>
                    <span className="font-mono tabular-nums text-mutedForeground/80">{cnt}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Exam Cards Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-surface rounded-3xl border border-border shadow-card p-5 h-44 animate-pulse" />
              ))}
            </div>
          ) : visibleExams.length === 0 ? (
            <div className="bg-surface rounded-3xl border border-dashed border-border p-8 text-center space-y-3">
              {scopeTab === 'todo' && todoExams.length === 0 && !hasActiveFilters ? (
                <>
                  <Users className="w-9 h-9 text-mutedForeground/60 mx-auto" />
                  <h3 className="font-heading font-bold text-base text-foreground">
                    Chưa có bài thi riêng từ Lớp hoặc Trường
                  </h3>
                  <p className="text-sm text-mutedForeground max-w-md mx-auto">
                    Tham gia lớp bằng mã của giáo viên để nhận bài kiểm tra, hoặc luyện tập với {publicPoolExams.length} đề công khai.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsJoinClassOpen(true)}
                      className="btn btn-primary"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Vào lớp bằng mã</span>
                    </button>
                    {publicPoolExams.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setScopeTab('public')}
                        className="btn btn-secondary"
                      >
                        <span>Xem Kho đề Công khai</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-mutedForeground">
                    Không tìm thấy kỳ thi nào khớp bộ lọc hiện tại.
                  </p>
                  {hasActiveFilters && (
                    <button type="button" onClick={resetFilters} className="btn btn-secondary">
                      <RotateCcw className="w-4 h-4" />
                      <span>Đặt lại bộ lọc</span>
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {visibleExams.map((ex) => {
                  const subRecord = submittedMap.get(ex.id);
                  const timeInfo = getExamTimeState(ex, Date.now());
                  const qCount = getQuestionCount(ex);
                  const schoolLabel = canonicalSchoolName(ex.school_name);
                  const originText = ex.is_private
                    ? `Lớp ${ex.assignedClassNames?.join(', ') || 'riêng'}${schoolLabel ? ` · ${schoolLabel}` : ''}`
                    : ex.visibility === 'school'
                      ? `Nội bộ ${schoolLabel || 'Trường'}`
                      : schoolLabel || 'Công khai';

                  return (
                    <article
                      key={ex.id}
                      className="bg-surface rounded-3xl border border-border shadow-card hover:border-accent/60 transition-colors p-4 sm:p-5 flex flex-col justify-between gap-4"
                    >
                      {/* Tier 1: Status & Origin */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border ${timeInfo.tone}`}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{timeInfo.label}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-mutedForeground bg-surfaceMuted border border-border px-2.5 py-1 rounded-full max-w-[230px] truncate">
                            {ex.is_private ? (
                              <Lock className="w-3 h-3 shrink-0 text-mutedForeground" />
                            ) : ex.visibility === 'school' ? (
                              <Building2 className="w-3 h-3 shrink-0 text-mutedForeground" />
                            ) : (
                              <Globe className="w-3 h-3 shrink-0 text-mutedForeground" />
                            )}
                            <span className="truncate">{originText}</span>
                          </span>
                        </div>

                        {/* Tier 2: Title & Tabular Metadata */}
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug line-clamp-2">
                          {ex.title}
                        </h3>

                        <p className="text-xs text-mutedForeground flex flex-wrap items-center gap-x-1.5 gap-y-1 tabular-nums">
                          <span className="font-semibold text-mutedForeground">{ex.subject}</span>
                          {ex.grade && (
                            <>
                              <span>·</span>
                              <span>Khối {ex.grade}</span>
                            </>
                          )}
                          {qCount > 0 && (
                            <>
                              <span>·</span>
                              <span>{qCount} câu</span>
                            </>
                          )}
                          <span>·</span>
                          <span>{ex.duration_minutes} phút</span>
                          <span>·</span>
                          <span className="truncate max-w-[160px]">
                            GV: {ex.teacher_name || 'Giáo viên'}
                          </span>
                          {ex.short_id && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-mutedForeground">#{ex.short_id}</span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Tier 3: Personal Status & Primary CTA */}
                      <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedLeaderboardExam(ex)}
                            className="text-xs text-mutedForeground hover:text-primary font-medium inline-flex items-center gap-1"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-500" />
                            <span>Top 20%</span>
                          </button>

                          {subRecord ? (
                            <Badge tone="success">Đã nộp: {subRecord.score}đ</Badge>
                          ) : (
                            <span className="text-xs text-mutedForeground/80">Chưa làm</span>
                          )}
                        </div>

                        {subRecord ? (
                          <div className="flex items-center gap-1.5">
                            {onReviewExam && (
                              <button
                                type="button"
                                onClick={() => handleReviewOne(ex, subRecord)}
                                className="btn btn-secondary !px-3 !py-1.5 !text-xs"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem lại</span>
                              </button>
                            )}
                            {ex.allow_multiple_attempts === false ? (
                              <span className="text-xs text-mutedForeground/80 px-2">Chỉ làm 1 lần</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleLaunchExam(ex)}
                                className="btn btn-primary !px-3 !py-1.5 !text-xs"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Làm lại</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLaunchExam(ex)}
                            disabled={timeInfo.state === 'ended'}
                            className="btn btn-primary !px-4 !py-1.5 !text-xs disabled:opacity-40"
                          >
                            <span>{timeInfo.state === 'ended' ? 'Đã hết hạn' : 'Làm bài thi'}</span>
                            {timeInfo.state !== 'ended' && <ArrowRight className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {hasMore && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="btn btn-secondary"
                  >
                    Xem thêm ({filteredExams.length - visibleCount} đề còn lại)
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* SECTION: LỚP HỌC CỦA TÔI (/student/classes) */}
      {section === 'classes' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-foreground">
                Lớp học của tôi ({contextClasses.length})
              </h2>
              <p className="text-xs text-mutedForeground">
                Chọn một lớp để xem bài kiểm tra và bảng điểm riêng của lớp đó.
              </p>
            </div>
            {contextClasses.length > 0 && (
              <button
                type="button"
                onClick={() => setIsJoinClassOpen(true)}
                className="btn btn-primary !text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Nhập mã vào lớp</span>
              </button>
            )}
          </div>

          {contextClasses.length === 0 ? (
            <div className="bg-surface p-8 rounded-3xl border border-dashed border-border text-center space-y-3">
              <Users className="w-10 h-10 text-mutedForeground/60 mx-auto" />
              <p className="text-sm font-semibold text-foreground">Bạn chưa tham gia lớp học nào</p>
              <p className="text-xs text-mutedForeground max-w-sm mx-auto">
                Nhận mã lớp 6 ký tự từ giáo viên hoặc quét mã QR để vào lớp và làm bài giao riêng.
              </p>
              <Button onClick={() => setIsJoinClassOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
                Nhập mã tham gia lớp
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {contextClasses.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => {
                    setSelectedClassTab(cls.id);
                    setScopeTab('todo');
                    navigate('/student/exams');
                  }}
                  className="text-left bg-surface p-5 rounded-3xl border border-border shadow-card hover:border-primary transition-colors space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-heading font-bold text-base text-foreground truncate">
                      {cls.name}
                    </span>
                    <Badge tone="primary">{cls.subject}</Badge>
                  </div>
                  <p className="text-xs text-mutedForeground truncate">
                    {canonicalSchoolName(cls.school) || 'Trường THPT'}
                  </p>
                  <div className="pt-2.5 border-t border-border/70 flex items-center justify-between text-xs">
                    <span className="font-mono text-mutedForeground">
                      Mã lớp: <strong className="text-foreground">{cls.class_code}</strong>
                    </span>
                    <span className="text-primary font-semibold inline-flex items-center gap-1">
                      <span>Xem đề</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION: LỊCH SỬ & TIẾN ĐỘ (/student/history) */}
      {section === 'history' && (
        <section className="space-y-5">
          <RescuePanel
            currentUser={{ ...currentUser, school: profile?.school }}
            submittedTokens={new Set(submissions.filter((s) => s.status === 'submitted').map((s) => s.session_token))}
            examTitleOf={(id) => exams.find((e) => e.id === id)?.title}
            onSubmitted={loadStudentData}
          />
          <Card padding="md">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
              <h2 className="font-heading font-bold text-base text-foreground">
                {selectedClassName ? `Lịch sử bài làm lớp ${selectedClassName}` : 'Toàn bộ lịch sử làm bài'}
              </h2>
              <Badge tone="success">Đã hoàn thành: {completedSubs.length} bài</Badge>
            </div>

            {completedSubs.length === 0 ? (
              <p className="text-sm text-mutedForeground text-center py-8">
                {selectedClassName
                  ? `Bạn chưa có bài nộp nào thuộc lớp ${selectedClassName}.`
                  : 'Bạn chưa nộp bài thi nào.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {completedSubs.map((sub) => {
                  const title = exams.find((e) => e.id === sub.exam_id)?.title || sub.student_name;
                  return (
                    <div
                      key={sub.id}
                      className="bg-surfaceMuted/60 p-3.5 rounded-2xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-sm text-foreground block truncate">{title}</span>
                        <span className="text-mutedForeground tabular-nums">
                          Lớp: <strong className="text-mutedForeground">{sub.class_name}</strong> · Nộp lúc{' '}
                          {new Date(sub.submitted_at || sub.started_at).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <span className="text-sm font-bold text-primary font-mono tabular-nums">
                          {sub.score !== null ? `${sub.score}đ` : '--'}
                        </span>
                        {onReviewExam && (
                          <button
                            type="button"
                            onClick={() =>
                              onReviewExam(
                                sub.exam_id,
                                sub.student_name,
                                sub.class_name || '',
                                canonicalSchoolName(profile?.school) || 'THPT',
                                sub.id
                              )
                            }
                            className="btn btn-secondary !py-1 !px-2.5 !text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Xem lại</span>
                          </button>
                        )}
                        {sub.answers && sub.session_token && (
                          <button
                            type="button"
                            onClick={async () => {
                              setExportErrors((m) => ({ ...m, [sub.id]: '' }));
                              try {
                                await downloadRescue({
                                  examId: sub.exam_id,
                                  examTitle: exams.find((e) => e.id === sub.exam_id)?.title,
                                  studentName: sub.student_name,
                                  className: sub.class_name || '',
                                  sessionToken: sub.session_token,
                                  answers: sub.answers,
                                  cheatCount: sub.cheat_count || 0,
                                  totalAwaySecs: sub.total_away_seconds || 0,
                                  timestamp: Date.now(),
                                });
                              } catch (e: any) {
                                setExportErrors((m) => ({
                                  ...m,
                                  [sub.id]: e?.message || 'Không xuất được file — hãy thử lại.',
                                }));
                              }
                            }}
                            className="btn btn-secondary !py-1 !px-2.5 !text-xs"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Xuất .yuhquiz</span>
                          </button>
                        )}
                        {exportErrors[sub.id] && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400">{exportErrors[sub.id]}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>
      )}

      {/* MODALS */}
      {isJoinClassOpen && (
        <JoinClassModal
          currentUser={currentUser}
          onClose={() => setIsJoinClassOpen(false)}
          onSuccess={() => {
            setIsJoinClassOpen(false);
            loadStudentData();
          }}
        />
      )}

      {isQrOpen && (
        <QrScannerModal
          onClose={() => setIsQrOpen(false)}
          onDetect={(code) => {
            setIsQrOpen(false);
            setQuickCode(code);
            onStartExam(code, '', '', '');
          }}
        />
      )}

      {selectedLeaderboardExam && (
        <LeaderboardModal
          exam={selectedLeaderboardExam}
          submissions={[]}
          onClose={() => setSelectedLeaderboardExam(null)}
        />
      )}
    </div>
  );
};
