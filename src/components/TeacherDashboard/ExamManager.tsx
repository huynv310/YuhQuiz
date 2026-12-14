import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExamSearchBar, ExamIdChips, SubjectGroups, filterExams } from '../SubjectGroups';
import { 
  Plus, Users, Clock, Search, RefreshCw, Eye, CheckCircle2, XCircle, 
  Timer, Zap, Brain, Trash2, FileSpreadsheet, Trophy, RotateCcw, StopCircle, Share2, Copy, X, AlertTriangle, CheckCircle, BarChart3, Code
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { triggerStorageCleanup } from '../../lib/storageCleanup';
import { toCachedPdfUrl } from '../../lib/pdfUrl';
import { Exam, Submission } from '../../types/exam';
import { CreateExamModal } from '../CreateExamModal';
import { ScoreDistributionChart } from '../ScoreDistributionChart';
import { ItemAnalysisTable } from '../ItemAnalysisTable';
import { QrImage } from '../QrImage';
import { RescueImportModal } from './RescueImportModal';
import { LeaderboardModal } from '../LeaderboardModal';
import { exportGradebookToExcel } from '../../utils/excelExporter';
import { SUBJECT_PRESETS } from '../../constants/subjectPresets';
import { canonicalSchoolName } from '../../lib/schools';
import { examLink } from '../../lib/examId';
import { Badge, Button, Card, ConfirmDialog, Dialog, Tabs, useToast } from '../ui';

interface TeacherDashboardProps {
  currentUser?: any;
  profile?: any;
  selectedSchoolContext?: string;
  onLogout?: () => void;
  onBackToHome: () => void;
  onPreviewExam: (examId: string) => void;
  onSwitchToStudentView?: () => void;
}

export const ExamManager: React.FC<TeacherDashboardProps> = ({
  currentUser,
  profile,
  selectedSchoolContext = 'all',
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegradingAll, setIsRegradingAll] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [examQuery, setExamQuery] = useState('');
  const [examGrade, setExamGrade] = useState<number | 'all'>('all');
  const [examSubject, setExamSubject] = useState('all');
  
  // Modals & Confirm states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [examToEdit, setExamToEdit] = useState<Exam | null>(null);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isRescueOpen, setIsRescueOpen] = useState(false);
  const [inspectSubmission, setInspectSubmission] = useState<Submission | null>(null);
  const [inspectTab, setInspectTab] = useState<'visual' | 'raw'>('visual');
  const [inspectPane, setInspectPane] = useState<'exam' | 'answers'>('answers');
  const [examToPreview, setExamToPreview] = useState<Exam | null>(null);
  const [examToShare, setExamToShare] = useState<Exam | null>(null);

  const [confirmRegradeAllOpen, setConfirmRegradeAllOpen] = useState(false);
  const [forceSubmitTarget, setForceSubmitTarget] = useState<Submission | null>(null);
  const [deleteExamTarget, setDeleteExamTarget] = useState<{ id: string; title: string } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Lọc theo lớp học
  const [classFilter, setClassFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'table' | 'distribution' | 'item_analysis'>('table');

  // Mobile navigation
  const [mobileView, setMobileView] = useState<'exams' | 'submissions'>('exams');

  const loadExams = async () => {
    setIsLoading(true);
    const { data: examRows } = await supabase
      .from('exams')
      .select('*')
      .order('created_at', { ascending: false });

    // Đáp án nằm ở bảng riêng exam_answer_keys (chỉ tác giả đọc được) → gộp lại theo shape cũ
    let data = examRows;
    if (examRows && examRows.length > 0) {
      const { data: keyRows } = await supabase
        .from('exam_answer_keys')
        .select('exam_id, part_1_keys, part_2_keys, part_3_keys')
        .in('exam_id', examRows.map((e: any) => e.id));
      const keyMap = new Map<string, any>((keyRows || []).map((k: any) => [k.exam_id, k]));
      data = examRows.map((e: any) => {
        const k = keyMap.get(e.id);
        return {
          ...e,
          answer_keys: {
            part_1: k?.part_1_keys || {},
            part_2: k?.part_2_keys || {},
            part_3: k?.part_3_keys || {},
          },
        };
      });
    }

    if (data) {
      setExams(data);
      if (!selectedExam && data.length > 0) {
        setSelectedExam(data[0]);
      } else if (selectedExam) {
        const stillExists = data.find(e => e.id === selectedExam.id);
        setSelectedExam(stillExists || (data.length > 0 ? data[0] : null));
      }
    } else {
      setExams([]);
      setSelectedExam(null);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadExams();
  }, []);

  const fetchSubmissions = async () => {
    if (!selectedExam) {
      setSubmissions([]);
      return;
    }
    const { data } = await supabase
      .from('submissions')
      .select('*')
      .eq('exam_id', selectedExam.id)
      .order('score', { ascending: false, nullsFirst: false });

    if (data) setSubmissions(data);
  };

  useEffect(() => {
    fetchSubmissions();
    
    // YuhQuiz v2 Blueprint: Tuyệt đối không dùng Supabase Realtime (WebSocket) 
    // để tránh quá tải (200 connect limit). Thay bằng Hậu Kiểm.
  }, [selectedExam]);

  // TÍNH NĂNG 1: CHẤM LẠI BÀI CỦA 1 HỌC SINH CỤ THỂ
  const handleRegradeSingle = async (sub: Submission) => {
    if (!selectedExam) return;
    try {
      const { data, error } = await supabase.rpc('teacher_regrade', { p_exam_id: selectedExam.id, p_submission_id: sub.id });
      if (error) throw error;
      toast.success(`Đã chấm lại cho ${sub.student_name}: ${data?.score} điểm`);
      fetchSubmissions();
    } catch (err: any) {
      toast.error('Lỗi chấm lại bài: ' + err.message);
    }
  };

  // TÍNH NĂNG 2: CHẤM LẠI TOÀN BỘ HỌC SINH
  const handleRegradeAll = () => {
    if (!selectedExam || submissions.length === 0) {
      toast.info('Chưa có bài thi nào để chấm lại.');
      return;
    }
    setConfirmRegradeAllOpen(true);
  };

  const confirmRegradeAll = async () => {
    if (!selectedExam) return;
    setIsRegradingAll(true);
    try {
      const { data, error } = await supabase.rpc('teacher_regrade', { p_exam_id: selectedExam.id });
      if (error) throw error;
      toast.success(`Đã chấm lại thành công cho ${data?.count ?? 0} thí sinh.`);
      setConfirmRegradeAllOpen(false);
      fetchSubmissions();
    } catch (err: any) {
      toast.error('Lỗi khi chấm lại toàn bộ: ' + err.message);
    } finally {
      setIsRegradingAll(false);
    }
  };

  // TÍNH NĂNG 3: BUỘC NỘP BÀI VÀ CHẤM ĐIỂM NGAY
  const confirmForceSubmit = async () => {
    if (!selectedExam || !forceSubmitTarget) return;
    setConfirmBusy(true);
    try {
      const { data, error } = await supabase.rpc('teacher_regrade', {
        p_exam_id: selectedExam.id,
        p_submission_id: forceSubmitTarget.id,
        p_force_submit: true,
      });
      if (error) throw error;
      toast.success(`Đã thu bài của ${forceSubmitTarget.student_name}: ${data?.score} điểm.`);
      setForceSubmitTarget(null);
      fetchSubmissions();
    } catch (err: any) {
      toast.error('Lỗi khi thu bài: ' + err.message);
    } finally {
      setConfirmBusy(false);
    }
  };

  const confirmDeleteExam = async () => {
    if (!deleteExamTarget) return;
    setConfirmBusy(true);
    try {
      const { error } = await supabase.from('exams').delete().eq('id', deleteExamTarget.id);
      if (error) throw error;
      triggerStorageCleanup();
      toast.success(`Đã xóa kỳ thi "${deleteExamTarget.title}".`);
      if (selectedExam?.id === deleteExamTarget.id) {
        setSelectedExam(null);
        setSubmissions([]);
      }
      setDeleteExamTarget(null);
      loadExams();
    } catch (err: any) {
      toast.error('Không thể xóa kỳ thi: ' + err.message);
    } finally {
      setConfirmBusy(false);
    }
  };

  const filteredSubs = submissions.filter(s => {
    const matchSearch = 
      s.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.class_name.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchClass = classFilter === 'all' || s.class_name.toLowerCase() === classFilter.toLowerCase();

    return matchSearch && matchClass;
  });

  const uniqueClasses = Array.from(new Set(submissions.map(s => s.class_name).filter(Boolean)));

  const formatSeconds = (sec: number | undefined) => {
    if (sec === undefined || sec === null) return '--:--';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getSpeedEvaluation = (sec: number | undefined) => {
    if (sec === undefined || sec === null) {
      return { label: 'Chưa có dữ liệu', color: 'text-mutedForeground/80 bg-surfaceMuted/60 border-border/70', icon: null };
    }
    if (sec < 6) {
      return { 
        label: 'Nghi vấn khoanh bừa (< 6s)', 
        color: 'text-amber-800 dark:text-amber-300 bg-amber-500/12 border-amber-500/35', 
        icon: <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" /> 
      };
    }
    if (sec < 30) {
      return { 
        label: 'Tốc độ nhanh', 
        color: 'text-primary bg-primary-light border-accent/35', 
        icon: <Clock className="w-3 h-3 text-primary" /> 
      };
    }
    if (sec < 120) {
      return { 
        label: 'Bình thường', 
        color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30', 
        icon: <CheckCircle className="w-3 h-3 text-emerald-500" /> 
      };
    }
    return { 
      label: 'Suy nghĩ kỹ (> 2p)', 
      color: 'text-primary bg-primary-light border-accent/30', 
      icon: <Brain className="w-3 h-3 text-purple-500" /> 
    };
  };

  const getSubmissionAnalytics = (sub: Submission) => {
    const timestamps = (sub.answers as any)?.timestamps || {};
    let totalQuestionsAnswered = 0;
    let fastAnswersCount = 0;

    Object.values(timestamps.part_1 || {}).forEach((t: any) => {
      totalQuestionsAnswered++;
      if (typeof t === 'number' && t < 6) fastAnswersCount++;
    });
    Object.values(timestamps.part_3 || {}).forEach((t: any) => {
      totalQuestionsAnswered++;
      if (typeof t === 'number' && t < 6) fastAnswersCount++;
    });

    const isRushing = totalQuestionsAnswered > 0 && (fastAnswersCount / totalQuestionsAnswered) > 0.35;
    return { totalQuestionsAnswered, fastAnswersCount, isRushing };
  };

  const cleanStr = (s: any) => String(s || '').trim().replace(/\s+/g, '').replace(',', '.').replace(/^\+/, '');

  const filteredTeacherExams = filterExams(exams as any[], examQuery, examGrade, examSubject, selectedSchoolContext) as Exam[];

  return (
    <div className="flex-1 bg-transparent text-foreground font-sans antialiased pb-12 min-h-screen">
      
      {/* 1. TOP ACTIONS BAR */}
      <header className="glass-bar px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20">
        <h2 className="font-heading font-bold text-lg text-foreground">Kho đề thi</h2>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/teacher/classes')}
            leftIcon={<Users className="w-4 h-4 text-mutedForeground" />}
          >
            Quản lý lớp
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setExamToEdit(null);
              setIsCreateModalOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Tạo đề mới
          </Button>
        </div>
      </header>

      {/* 2. THANH CHUYỂN TAB MOBILE */}
      <div className="md:hidden glass-bar px-4 py-2 flex justify-center sticky top-[57px] z-10">
        <Tabs
          value={mobileView}
          onChange={(v) => setMobileView(v)}
          ariaLabel="Chuyển danh sách đề và bảng điểm"
          items={[
            { id: 'exams', label: 'Kỳ thi', count: filteredTeacherExams.length },
            { id: 'submissions', label: 'Bảng điểm', count: submissions.length },
          ]}
        />
      </div>

      {/* 3. NỘI DUNG CHÍNH */}
      <div className="max-w-7xl mx-auto p-4 md:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6">
          
          {/* CỘT TRÁI: DANH SÁCH KỲ THI */}
          <div className={`col-span-1 md:col-span-4 space-y-3 ${mobileView === 'exams' ? 'block' : 'hidden md:block'}`}>
            <div className="flex items-center justify-between pb-1">
              <span className="font-semibold text-xs text-mutedForeground tabular-nums">
                Kỳ thi của bạn ({filteredTeacherExams.length})
              </span>
              <button onClick={loadExams} className="p-1.5 hover:bg-surfaceMuted rounded-lg text-mutedForeground" aria-label="Làm mới danh sách" title="Làm mới">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <ExamSearchBar
              query={examQuery}
              onQuery={setExamQuery}
              grade={examGrade}
              onGrade={setExamGrade}
              subject={examSubject}
              onSubject={setExamSubject}
              hasActiveFilters={Boolean(examQuery || examGrade !== 'all' || examSubject !== 'all')}
              onResetFilters={() => { setExamQuery(''); setExamGrade('all'); setExamSubject('all'); }}
            />

            <div className="max-h-[75vh] overflow-y-auto pr-1">
              <SubjectGroups
                items={filteredTeacherExams}
                empty="Chưa có đề nào phù hợp."
                onReset={examQuery || examGrade !== 'all' || examSubject !== 'all' ? () => { setExamQuery(''); setExamGrade('all'); setExamSubject('all'); } : undefined}
                renderItem={(exam) => {
                const isSelected = selectedExam?.id === exam.id;
                const preset = SUBJECT_PRESETS[exam.subject];
                const badgeClass = preset?.badge || 'bg-surfaceMuted text-mutedForeground border-border';
                const scopeLabel = (exam as any).visibility === 'school'
                  ? `Trường${canonicalSchoolName((exam as any).school_name) ? `: ${canonicalSchoolName((exam as any).school_name)}` : ''}`
                  : exam.is_private
                    ? 'Lớp riêng'
                    : 'Công khai';

                return (
                  <div
                    key={exam.id}
                    onClick={() => {
                      setSelectedExam(exam);
                      if (window.innerWidth < 768) setMobileView('submissions');
                    }}
                    className={`p-4 rounded-[27px] border transition-colors cursor-pointer relative bg-[var(--yq-surface-glass)] backdrop-blur-md shadow-card ${
                      isSelected 
                        ? 'border-primary ring-2 ring-primary/15' 
                        : 'border-border hover:border-accent/60'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${badgeClass}`}>
                          {exam.subject}
                        </span>
                        <ExamIdChips exam={exam as any} />
                        <Badge tone="neutral">{scopeLabel}</Badge>
                      </div>
                      <span className="text-xs text-mutedForeground font-mono tabular-nums whitespace-nowrap shrink-0">{exam.duration_minutes} phút</span>
                    </div>

                    <h3 className="font-heading font-bold text-sm text-foreground mt-2.5 pr-4 leading-snug">{exam.title}</h3>
                    <p className="text-[11px] text-mutedForeground mt-1">Người tạo: {exam.teacher_name || 'Giáo viên'}</p>
                    
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-border/70 text-xs text-mutedForeground">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExamToPreview(exam);
                          }}
                          className="text-primary font-semibold hover:underline flex items-center gap-1"
                          title="Xem trước đề thi"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem đề</span>
                        </button>
                        
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExamToShare(exam);
                          }}
                          className="text-primary font-semibold hover:underline flex items-center gap-1"
                          title="Chia sẻ đường dẫn & QR"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Chia sẻ</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExamToEdit(exam);
                            setIsCreateModalOpen(true);
                          }}
                          className="text-mutedForeground font-semibold hover:text-primary"
                          title="Sửa kỳ thi này"
                        >
                          Sửa
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteExamTarget({ id: exam.id, title: exam.title });
                        }}
                        className="text-mutedForeground/80 hover:text-rose-600 p-1 rounded-full hover:bg-rose-500/15 transition-colors flex items-center gap-1"
                        title="Xóa kỳ thi này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                );
              }} />
            </div>
          </div>

          {/* CỘT PHẢI: BẢNG GIÁM SÁT & PHÂN TÍCH */}
          <Card className={`col-span-1 md:col-span-8 flex flex-col min-h-[550px] ${
            mobileView === 'submissions' ? 'block' : 'hidden md:block'
          }`}>
            {selectedExam ? (
              <>
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center pb-4 border-b border-border/70 gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-base md:text-lg font-bold text-foreground leading-snug">{selectedExam.title}</h2>
                      <Badge tone="primary">{selectedExam.subject}</Badge>
                    </div>
                    <p className="text-xs text-mutedForeground mt-0.5 tabular-nums">
                      Tổng số bài thi: <b className="text-foreground">{submissions.length}</b>
                    </p>
                  </div>

                  {/* CÁC NÚT TÍNH NĂNG ĐỒNG BỘ */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={handleRegradeAll}
                      loading={isRegradingAll}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      {isRegradingAll ? 'Đang chấm...' : 'Chấm lại tất cả'}
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsRescueOpen(true)}
                      className="!text-rose-700 dark:!text-rose-300 !border-rose-500/35 hover:!bg-rose-500/15"
                    >
                      Nhập file cứu hộ
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (!exportGradebookToExcel(selectedExam.title, filteredSubs, classFilter)) {
                          toast.info('Chưa có dữ liệu bài nộp để xuất bảng điểm.');
                        }
                      }}
                      leftIcon={<FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                    >
                      Xuất Excel
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsLeaderboardOpen(true)}
                      leftIcon={<Trophy className="w-3.5 h-3.5 text-amber-500" />}
                    >
                      Vinh danh
                    </Button>
                  </div>
                </div>

                {/* THANH TAB: DANH SÁCH / PHỔ ĐIỂM / ITEM ANALYSIS */}
                <div className="flex items-center justify-between pt-3.5 pb-2.5 flex-wrap gap-2 text-xs">
                  <Tabs
                    value={activeTab}
                    onChange={(v) => setActiveTab(v)}
                    ariaLabel="Chế độ xem kết quả"
                    items={[
                      { id: 'table', label: 'Bài nộp', count: filteredSubs.length },
                      { id: 'distribution', label: 'Phổ điểm' },
                      { id: 'item_analysis', label: 'Phân tích câu (Pᵢ)' },
                    ]}
                  />

                  <div className="flex items-center gap-2">
                    {uniqueClasses.length > 0 && (
                      <select
                        aria-label="Lọc theo lớp"
                        value={classFilter}
                        onChange={(e) => setClassFilter(e.target.value)}
                        className="field-pill !w-auto !py-1.5 !text-xs font-medium"
                      >
                        <option value="all">Tất cả các lớp</option>
                        {uniqueClasses.map(cls => (
                          <option key={cls} value={cls}>Lớp {cls}</option>
                        ))}
                      </select>
                    )}

                    <div className="relative w-40 sm:w-48">
                      <Search className="w-3.5 h-3.5 text-mutedForeground/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Tìm học sinh..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="field-pill !pl-8 !py-1.5 !text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex-1 overflow-y-auto">
                  {activeTab === 'distribution' ? (
                    <ScoreDistributionChart submissions={filteredSubs} />
                  ) : activeTab === 'item_analysis' ? (
                    <ItemAnalysisTable exam={selectedExam} submissions={filteredSubs} />
                  ) : (
                    <>
                      {filteredSubs.length === 0 ? (
                        <div className="h-48 flex flex-col items-center justify-center text-mutedForeground/80 space-y-2">
                          <Users className="w-7 h-7 text-mutedForeground/60" />
                          <p className="text-xs">Chưa có bài nộp nào phù hợp với bộ lọc</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto border border-border rounded-2xl">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-surfaceMuted/60 text-mutedForeground font-semibold">
                                <th className="py-3 px-3">Thí sinh</th>
                                <th className="py-3 px-3">Lớp</th>
                                <th className="py-3 px-3">Trạng thái</th>
                                <th className="py-3 px-3">Rời tab</th>
                                <th className="py-3 px-3 text-right">Điểm</th>
                                <th className="py-3 px-3 text-center">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                              {filteredSubs.map((sub) => {
                                const analytics = getSubmissionAnalytics(sub);
                                const isSubSubmitted = sub.status === 'submitted';

                                return (
                                  <tr key={sub.id} className="hover:bg-surfaceMuted transition-colors">
                                    <td className="py-3 px-3">
                                      <span className="font-semibold text-foreground block">{sub.student_name}</span>
                                      {analytics.isRushing && (
                                        <Badge tone="warning" className="mt-1 !text-[10px]">
                                          <Zap className="w-2.5 h-2.5" />
                                          <span>Nghi vấn ({analytics.fastAnswersCount} câu &lt; 6s)</span>
                                        </Badge>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 font-medium text-mutedForeground">{sub.class_name}</td>
                                    <td className="py-3 px-3">
                                      {isSubSubmitted ? (
                                        <Badge tone="success">
                                          <CheckCircle className="w-3 h-3" /> Đã nộp
                                        </Badge>
                                      ) : (
                                        <Badge tone="warning">
                                          <Clock className="w-3 h-3" /> Đang làm
                                        </Badge>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 tabular-nums">
                                      {sub.cheat_count > 0 ? (
                                        <Badge tone="danger">
                                          <AlertTriangle className="w-3 h-3" /> {sub.cheat_count} lần ({sub.total_away_seconds}s)
                                        </Badge>
                                      ) : (
                                        <span className="text-mutedForeground/80">0 lần</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-sm text-primary">
                                      {sub.score !== null ? `${sub.score}đ` : '--'}
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <div className="flex items-center justify-center gap-1.5">
                                        <Button
                                          variant="secondary"
                                          size="sm"
                                          onClick={() => setInspectSubmission(sub)}
                                          leftIcon={<Eye className="w-3.5 h-3.5 text-primary" />}
                                        >
                                          Soát bài
                                        </Button>

                                        <button
                                          type="button"
                                          onClick={() => handleRegradeSingle(sub)}
                                          aria-label={`Chấm lại bài của ${sub.student_name}`}
                                          className="p-1.5 hover:bg-primary-light text-primary rounded-full transition-colors"
                                          title="Chấm lại bài của học sinh này"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                        </button>

                                        {!isSubSubmitted && (
                                          <button
                                            type="button"
                                            onClick={() => setForceSubmitTarget(sub)}
                                            aria-label={`Thu bài của ${sub.student_name}`}
                                            className="p-1.5 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 rounded-full transition-colors"
                                            title="Buộc nộp bài và khóa thi ngay"
                                          >
                                            <StopCircle className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-mutedForeground/80 text-sm">
                Vui lòng chọn kỳ thi để bắt đầu theo dõi.
              </div>
            )}
          </Card>

        </div>
      </div>

      {isCreateModalOpen && (
        <CreateExamModal
          currentUser={currentUser}
          profile={profile}
          examToEdit={examToEdit}
          onClose={() => {
            setIsCreateModalOpen(false);
            setExamToEdit(null);
          }}
          onSuccess={() => {
            setIsCreateModalOpen(false);
            setExamToEdit(null);
            loadExams();
          }}
        />
      )}

      <ConfirmDialog
        open={confirmRegradeAllOpen}
        onClose={() => setConfirmRegradeAllOpen(false)}
        onConfirm={confirmRegradeAll}
        loading={isRegradingAll}
        title="Chấm lại toàn bộ bài thi"
        confirmText="Chấm lại tất cả"
        description={
          selectedExam
            ? `Hệ thống sẽ chấm lại toàn bộ ${submissions.length} bài thi của đề "${selectedExam.title}" theo đáp án và thang điểm hiện tại.`
            : ''
        }
      />

      <ConfirmDialog
        open={Boolean(forceSubmitTarget)}
        onClose={() => setForceSubmitTarget(null)}
        onConfirm={confirmForceSubmit}
        tone="danger"
        loading={confirmBusy}
        title="Buộc nộp bài ngay"
        confirmText="Thu bài ngay"
        description={
          forceSubmitTarget
            ? `Thu bài và chấm điểm ngay cho thí sinh "${forceSubmitTarget.student_name}"? Thí sinh sẽ bị dừng bài làm hiện tại.`
            : ''
        }
      />

      <ConfirmDialog
        open={Boolean(deleteExamTarget)}
        onClose={() => setDeleteExamTarget(null)}
        onConfirm={confirmDeleteExam}
        tone="danger"
        loading={confirmBusy}
        title="Xóa kỳ thi vĩnh viễn"
        confirmText="Xóa kỳ thi"
        description={
          deleteExamTarget
            ? `Xóa kỳ thi "${deleteExamTarget.title}"? Toàn bộ kết quả và bài nộp của học sinh sẽ bị xóa vĩnh viễn.`
            : ''
        }
      />

      {isRescueOpen && selectedExam && (
        <RescueImportModal exam={selectedExam} onClose={() => setIsRescueOpen(false)} onDone={fetchSubmissions} />
      )}

      {isLeaderboardOpen && selectedExam && (
        <LeaderboardModal
          exam={selectedExam}
          submissions={filteredSubs}
          onClose={() => setIsLeaderboardOpen(false)}
        />
      )}

      {/* MODAL SOI BÀI TRỰC QUAN v11 */}
      {inspectSubmission && selectedExam && (
        <div className="fixed inset-0 yq-overlay z-50 flex items-center justify-center p-4">
              <div className="yq-dialog-panel bg-surface border border-border rounded-[27px] w-[96vw] max-w-[1600px] h-[92vh] p-5 flex flex-col shadow-modal">
            
            <div className="flex justify-between items-start pb-4 border-b border-border/70">
              <div>
                <div className="flex items-center space-x-3">
                  <h3 className="font-heading font-extrabold text-xl text-foreground">{inspectSubmission.student_name}</h3>
                  <Badge tone="neutral">Lớp: {inspectSubmission.class_name}</Badge>
                </div>
                <p className="text-xs text-mutedForeground mt-1">
                  Kỳ thi: <span className="font-semibold text-mutedForeground">{selectedExam.title}</span> ({selectedExam.subject})
                </p>
              </div>

              <div className="flex items-center space-x-3">
                <div className="bg-primary-light border border-accent/35 px-4 py-1.5 rounded-2xl text-center">
                  <span className="text-[11px] font-semibold text-mutedForeground block">Tổng điểm</span>
                  <span className="text-xl font-extrabold text-primary font-mono tabular-nums">{inspectSubmission.score ?? '--'}</span>
                  <span className="text-xs text-mutedForeground"> / 10.0</span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectSubmission(null)}
                  aria-label="Đóng"
                  className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center text-mutedForeground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* CHIA ĐÔI: TRÁI = ĐỀ THI, PHẢI = BÀI LÀM CỦA HỌC SINH */}
            <div className="lg:hidden flex gap-2 mt-3">
              <Button variant={inspectPane === 'exam' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setInspectPane('exam')}>Đề thi</Button>
              <Button variant={inspectPane === 'answers' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setInspectPane('answers')}>Bài làm</Button>
            </div>
            <div className="flex-1 min-h-0 flex gap-4 mt-3">
              <section aria-label="Đề thi" className={`${inspectPane === 'exam' ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-w-0 rounded-2xl overflow-hidden border border-border bg-[#525659]`}>
                <div className="px-3.5 py-2 bg-surfaceMuted text-xs font-semibold text-mutedForeground border-b border-border">Đề thi · {selectedExam.title}</div>
                {(selectedExam as any).config?.question_images?.length ? (
                  <div className="flex-1 overflow-auto p-2 space-y-2">
                    {(selectedExam as any).config.question_images.map((url: string, i: number) => (
                      <div key={url + i} className="bg-surface rounded-lg p-2">
                        <p className="text-xs font-bold text-mutedForeground mb-1">Câu {i + 1}</p>
                        <img src={url} alt={`Câu ${i + 1}`} loading="lazy" className="w-full h-auto" />
                      </div>
                    ))}
                  </div>
                ) : selectedExam.pdf_url ? (
                  <iframe title="Đề thi PDF" className="flex-1 w-full border-0 bg-surface"
                          src={`https://docs.google.com/viewer?url=${encodeURIComponent(toCachedPdfUrl(selectedExam.pdf_url))}&embedded=true`} />
                ) : (
                  <div className="flex-1 grid place-items-center text-sm text-white/80 p-6 text-center">Đề này chưa có file PDF hoặc ảnh câu hỏi.</div>
                )}
              </section>

              <div className={`${inspectPane === 'answers' ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-w-0 min-h-0`}>
            {/* THANH ĐÁNH GIÁ NĂNG LỰC */}
            <div className="grid grid-cols-3 gap-3 my-4">
              <div className="bg-surfaceMuted/60 border border-border p-3 rounded-2xl flex items-center space-x-3">
                <div className="w-9 h-9 rounded-2xl bg-rose-500/12 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] text-mutedForeground block">Rời màn hình / Tab</span>
                  <span className="text-xs font-bold text-foreground tabular-nums">
                    {inspectSubmission.cheat_count} lần ({inspectSubmission.total_away_seconds} giây)
                  </span>
                </div>
              </div>

              {(() => {
                const analytics = getSubmissionAnalytics(inspectSubmission);
                return (
                  <div className="bg-surfaceMuted/60 border border-border p-3 rounded-2xl flex items-center space-x-3 col-span-2">
                    <div className="w-9 h-9 rounded-2xl bg-amber-500/12 flex items-center justify-center text-amber-600 dark:text-amber-400">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[11px] text-mutedForeground block">Đánh giá độ tin cậy thời gian</span>
                      <span className="text-xs font-bold text-foreground">
                        {analytics.isRushing ? (
                          <span className="text-amber-700 dark:text-amber-300 font-semibold">Nghi vấn chọn nhanh ({analytics.fastAnswersCount} câu dưới 6s)</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Tốc độ bình thường, có tư duy suy nghĩ</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex border-b border-border/70 pb-2 space-x-4 text-xs font-bold">
              <button
                onClick={() => setInspectTab('visual')}
                className={`pb-2 border-b-2 flex items-center space-x-1.5 transition-all ${
                  inspectTab === 'visual' ? 'border-primary text-primary' : 'border-transparent text-mutedForeground/80 hover:text-foreground'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Đối soát từng câu (Đúng / Sai & Thời gian)</span>
              </button>
              <button
                onClick={() => setInspectTab('raw')}
                className={`pb-2 border-b-2 flex items-center space-x-1.5 transition-all ${
                  inspectTab === 'raw' ? 'border-primary text-primary' : 'border-transparent text-mutedForeground/80 hover:text-foreground'
                }`}
              >
                <Code className="w-4 h-4" />
                <span>Xem Dữ liệu thô (JSON)</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-6 text-xs pr-1">
              {inspectTab === 'raw' ? (
                <div className="space-y-4">
                  <div>
                    <p className="font-bold text-mutedForeground mb-2">Đáp án học sinh gửi lên:</p>
                    <pre className="bg-[#092F35] text-[#4CC8BB] border border-border p-4 rounded-2xl overflow-x-auto text-[11px] font-mono">
                      {JSON.stringify(inspectSubmission.answers, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <p className="font-bold text-mutedForeground mb-2">Chi tiết điểm từ server (score_details):</p>
                    <pre className="bg-[#092F35] text-[#F6AD29] border border-border p-4 rounded-2xl overflow-x-auto text-[11px] font-mono">
                      {JSON.stringify(inspectSubmission.score_details, null, 2)}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* PHẦN I */}
                  {Object.keys(selectedExam.answer_keys?.part_1 || {}).length > 0 && (
                    <div className="bg-surfaceMuted/60 p-4 rounded-2xl border border-border">
                      <h4 className="font-bold text-sm text-foreground mb-3">PHẦN I: Trắc nghiệm 4 lựa chọn</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {Object.keys(selectedExam.answer_keys.part_1).map((qStr) => {
                          const qIdx = Number(qStr);
                          const studentAns = (inspectSubmission.answers as any)?.part_1?.[qIdx];
                          const key = (selectedExam.answer_keys as any)?.part_1?.[qIdx];
                          const isCorrect = (inspectSubmission.score_details as any)?.part_1?.[qIdx]?.is_correct ?? (studentAns && key && studentAns.toUpperCase() === key.toUpperCase());
                          const timeSec = (inspectSubmission.answers as any)?.timestamps?.part_1?.[qIdx];
                          const speed = getSpeedEvaluation(timeSec);

                          return (
                            <div key={qIdx} className="glass-panel p-3 rounded-xl flex items-center justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center space-x-2">
                                  <span className="font-bold text-foreground">Câu {qIdx}:</span>
                                  {studentAns ? (
                                    <span className={`px-2 py-0.5 rounded font-extrabold text-xs flex items-center space-x-1 ${
                                      isCorrect ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35' : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/35'
                                    }`}>
                                      <span>Chọn {studentAns}</span>
                                      {isCorrect ? <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 inline" /> : <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400 inline" />}
                                    </span>
                                  ) : (
                                    <span className="text-mutedForeground/80 italic">Bỏ trắng</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-mutedForeground">
                                  Đáp án đúng: <span className="font-bold text-foreground">{key || '--'}</span>
                                </div>
                              </div>

                              <div className="text-right space-y-1">
                                <div className="text-[11px] font-mono text-mutedForeground flex items-center justify-end space-x-1">
                                  <Timer className="w-3 h-3 text-mutedForeground/80" />
                                  <span>{formatSeconds(timeSec)}</span>
                                </div>
                                <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[9px] font-bold border ${speed.color}`}>
                                  {speed.icon}
                                  <span>{speed.label}</span>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* PHẦN II */}
                  {Object.keys(selectedExam.answer_keys?.part_2 || {}).length > 0 && (
                    <div className="bg-surfaceMuted/60 p-4 rounded-2xl border border-border">
                      <h4 className="font-bold text-sm text-foreground mb-3">PHẦN II: Trắc nghiệm Đúng / Sai</h4>
                      <div className="grid grid-cols-1 gap-4">
                        {Object.keys(selectedExam.answer_keys.part_2).map((qStr) => {
                          const qIdx = Number(qStr);
                          const studentGroup = (inspectSubmission.answers as any)?.part_2?.[qIdx] || {};
                          const keyGroup = (selectedExam.answer_keys as any)?.part_2?.[qIdx] || {};
                          const qScore = (inspectSubmission.score_details as any)?.part_2?.[qIdx]?.score || 0;
                          const correctCount = (inspectSubmission.score_details as any)?.part_2?.[qIdx]?.correct_count || 0;

                          return (
                            <div key={qIdx} className="glass-panel p-4 rounded-2xl">
                              <div className="flex justify-between items-center mb-3 pb-2 border-b border-border/70">
                                <span className="font-bold text-sm text-foreground">Câu {qIdx}</span>
                                <span className="text-xs font-bold text-primary">
                                  Đạt: {qScore}đ ({correctCount}/4 ý đúng)
                                </span>
                              </div>

                              <div className="space-y-2">
                                {['a', 'b', 'c', 'd'].map((sub) => {
                                  const val = studentGroup[sub];
                                  const key = keyGroup[sub];
                                  const isCorrect = (inspectSubmission.score_details as any)?.part_2?.[qIdx]?.details?.[sub] ?? (val !== undefined && Boolean(val) === Boolean(key));
                                  const timeSec = (inspectSubmission.answers as any)?.timestamps?.part_2?.[qIdx]?.[sub];

                                  return (
                                    <div key={sub} className="bg-surfaceMuted/60 p-2.5 rounded-xl border border-border/70 flex items-center justify-between">
                                      <div className="flex items-center space-x-2">
                                        <span className="font-bold text-xs text-mutedForeground">Ý {sub})</span>
                                        {isCorrect ? (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                        )}
                                        <span className="text-xs">
                                          HS: <b className={val === true ? 'text-emerald-700 dark:text-emerald-300' : val === false ? 'text-rose-700 dark:text-rose-300' : 'text-mutedForeground/80'}>
                                            {val === true ? 'Đúng' : val === false ? 'Sai' : '--'}
                                          </b>
                                        </span>
                                      </div>

                                      <div className="flex items-center space-x-3 text-right">
                                        <span className="text-[11px] text-mutedForeground">
                                          ĐS: <b className="text-primary">{key === true ? 'Đúng' : key === false ? 'Sai' : '--'}</b>
                                        </span>
                                        {timeSec && (
                                          <span className="text-[10px] font-mono text-mutedForeground/80 bg-surface px-1.5 py-0.5 rounded border">
                                            ⏱️ {formatSeconds(timeSec)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* PHẦN III */}
                  {Object.keys(selectedExam.answer_keys?.part_3 || {}).length > 0 && (
                    <div className="bg-surfaceMuted/60 p-4 rounded-2xl border border-border">
                      <h4 className="font-bold text-sm text-foreground mb-3">PHẦN III: Trắc nghiệm trả lời ngắn</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {Object.keys(selectedExam.answer_keys.part_3).map((qStr) => {
                          const qIdx = Number(qStr);
                          const studentAns = (inspectSubmission.answers as any)?.part_3?.[qIdx];
                          const key = (selectedExam.answer_keys as any)?.part_3?.[qIdx];
                          
                          const isCorrect = (inspectSubmission.score_details as any)?.part_3?.[qIdx]?.is_correct ?? (
                            cleanStr(studentAns) !== '' && (cleanStr(studentAns) === cleanStr(key) || Number(cleanStr(studentAns)) === Number(cleanStr(key)))
                          );
                          const timeSec = (inspectSubmission.answers as any)?.timestamps?.part_3?.[qIdx];
                          const speed = getSpeedEvaluation(timeSec);

                          return (
                            <div key={qIdx} className="glass-panel p-3 rounded-xl flex items-center justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center space-x-2">
                                  <span className="font-bold text-foreground">Câu {qIdx}:</span>
                                  <span className={`px-2 py-0.5 rounded font-mono font-bold text-xs flex items-center space-x-1 ${
                                    isCorrect ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35' : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/35'
                                  }`}>
                                    <span>{studentAns || 'Bỏ trắng'}</span>
                                    {isCorrect ? <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 inline" /> : <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400 inline" />}
                                  </span>
                                </div>
                                <div className="text-[11px] text-mutedForeground">
                                  Đáp số đúng: <span className="font-bold font-mono text-primary">{key || '--'}</span>
                                </div>
                              </div>

                              <div className="text-right space-y-1">
                                <div className="text-[11px] font-mono text-mutedForeground flex items-center justify-end space-x-1">
                                  <Timer className="w-3 h-3 text-mutedForeground/80" />
                                  <span>{formatSeconds(timeSec)}</span>
                                </div>
                                <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[9px] font-bold border ${speed.color}`}>
                                  {speed.icon}
                                  <span>{speed.label}</span>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>
              </div>
            </div>

          </div>
        </div>
      )}
      
      {/* EXAM PREVIEW MODAL */}
      {examToPreview && (
        <div className="fixed inset-0 z-50 yq-overlay flex items-center justify-center p-4">
          <div className="yq-dialog-panel bg-surface border border-border w-full max-w-5xl h-[90vh] rounded-[27px] shadow-modal flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-border/70 flex items-center justify-between bg-surface">
              <div>
                <h3 className="font-heading font-bold text-lg text-foreground leading-tight">Xem trước đề: {examToPreview.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setExamToPreview(null)}
                aria-label="Đóng xem trước đề"
                className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center text-mutedForeground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1 flex overflow-hidden bg-[#525659] relative">
              {examToPreview.pdf_url ? (
                <object
                  data={`${toCachedPdfUrl(examToPreview.pdf_url)}#view=FitH&toolbar=0`}
                  type="application/pdf"
                  className="w-full h-full"
                >
                  <div className="flex flex-col items-center justify-center h-full text-white">
                    <p>Trình duyệt không hỗ trợ xem PDF trực tiếp.</p>
                    <a href={toCachedPdfUrl(examToPreview.pdf_url)} target="_blank" rel="noreferrer" className="mt-4 px-4 py-2 bg-primary text-primary-ink rounded-full font-bold">
                      Tải PDF xuống
                    </a>
                  </div>
                </object>
              ) : (examToPreview as any).config?.question_images?.length ? (
                <div className="flex-1 overflow-auto p-4 space-y-3 bg-[#525659]">
                  {(examToPreview as any).config.question_images.map((url: string, i: number) => (
                    <div key={url + i} className="bg-surface rounded-xl p-3 shadow-md max-w-3xl mx-auto">
                      <p className="text-xs font-bold text-mutedForeground mb-1.5">Câu {i + 1}</p>
                      <img src={url} alt={`Câu ${i + 1}`} loading="lazy" className="w-full h-auto rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-white">
                  Không tìm thấy tệp PDF hoặc ảnh câu hỏi của kỳ thi này.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SHARE MODAL */}
      <Dialog
        open={Boolean(examToShare)}
        onClose={() => setExamToShare(null)}
        size="md"
        title="Chia sẻ kỳ thi"
        subtitle={examToShare ? `Mời học sinh làm bài "${examToShare.title}"` : undefined}
        icon={<Share2 className="w-5 h-5" />}
        footer={
          <Button variant="secondary" onClick={() => setExamToShare(null)} className="w-full">
            Đóng
          </Button>
        }
      >
        {examToShare && (
          <div className="text-center space-y-5">
            {(examToShare as any).short_id && (
              <p className="text-xs text-mutedForeground">
                Mã đề:{' '}
                <b className="font-mono text-lg tracking-widest text-foreground select-all">
                  {(examToShare as any).short_id}
                </b>
              </p>
            )}

            <div className="flex justify-center">
              <div className="p-3 bg-surface rounded-2xl border border-border">
                <QrImage text={examLink(examToShare as any)} className="w-40 h-40 object-contain" />
              </div>
            </div>

            <div className="bg-surfaceMuted/60 p-3 rounded-2xl flex items-center justify-between border border-border gap-2">
              <span className="text-xs font-mono text-mutedForeground truncate select-all">
                {examLink(examToShare as any)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(examLink(examToShare as any));
                  toast.success('Đã sao chép đường dẫn kỳ thi.');
                }}
                aria-label="Sao chép đường dẫn"
                leftIcon={<Copy className="w-3.5 h-3.5 text-primary" />}
              >
                Sao chép
              </Button>
            </div>
          </div>
        )}
      </Dialog>

    </div>
  );
};
