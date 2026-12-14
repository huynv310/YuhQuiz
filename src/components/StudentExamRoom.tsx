import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Clock, AlertTriangle, Send, CheckCircle2, XCircle, 
  GripVertical, Award, User, RefreshCw, ArrowLeft, 
  FileText, CheckSquare, ChevronUp, ChevronDown, 
  ZoomIn, ZoomOut, Maximize2, Minimize2, Type, 
  ChevronLeft, ChevronRight, LayoutGrid, Check 
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useExamTimer } from '../hooks/useExamTimer';
import { useAntiCheat } from '../hooks/useAntiCheat';
import { useAutoSave } from '../hooks/useAutoSave';
import { logTelemetry, readTelemetry, clearTelemetry } from '../lib/telemetry';
import { hasOptionalConsent } from '../lib/consent';
import { Exam } from '../types/exam';
import { saveRescue, removeRescue, downloadRescue } from '../lib/rescue';
import { toCachedPdfUrl } from '../lib/pdfUrl';
import { SolutionView, hasSolution } from './SolutionView';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import { sanitizeShortAnswerInput } from '../utils/scoring';
import { Button, ConfirmDialog, Dialog, useToast } from './ui';

interface StudentExamRoomProps {
  examId: string;
  studentName: string;
  className: string;
  currentUser?: any;
  onExit: () => void;
  /** Có giá trị = chế độ chỉ xem lại bài đã nộp (không đếm giờ, không sửa, không nộp). */
  reviewSubmissionId?: string;
}

export const StudentExamRoom: React.FC<StudentExamRoomProps> = ({
  examId = '',
  studentName = '',
  className = '',
  currentUser,
  onExit,
  reviewSubmissionId,
}) => {
  const toast = useToast();
  const isReview = !!reviewSubmissionId;
  // 1. Quản lý chia đôi màn hình Desktop & Toàn màn hình PDF
  const [splitRatio, setSplitRatio] = useState<number>(55);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isPdfFullscreen, setIsPdfFullscreen] = useState<boolean>(false);


  // 2. Thu phóng file PDF độc lập (70% - 200%)
  const [pdfZoom, setPdfZoom] = useState<number>(1.0);

  // 3. Thu phóng cỡ chữ toàn trang web (85% - 120%) an toàn không vỡ layout
  const [fontZoom, setFontZoom] = useState<number>(() => {
    try {
      if (!hasOptionalConsent()) return 100;
      const saved = localStorage.getItem('web_font_zoom');
      if (saved) return parseInt(saved, 10);
    } catch (e) {}
    return 100;
  });

  // Áp dụng cỡ chữ trang web
  const handleFontZoom = (delta: number) => {
    setFontZoom((prev) => {
      const next = Math.max(85, Math.min(120, prev + delta));
      if (hasOptionalConsent()) {
        try {
          localStorage.setItem('web_font_zoom', next.toString());
        } catch {
          /* ignore */
        }
      }
      document.documentElement.style.fontSize = `${(next / 100) * 16}px`;
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.style.fontSize = `${(fontZoom / 100) * 16}px`;
    return () => {
      document.documentElement.style.fontSize = '16px';
    };
  }, [fontZoom]);

  // 4. Quản lý xem trên Mobile: Chế độ Thanh khoanh nhanh (Quick Dock) & Ngăn kéo ma trận câu hỏi
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);
  const [isMobileGridOpen, setIsMobileGridOpen] = useState<boolean>(false);
  const [activeMobileQuestion, setActiveMobileQuestion] = useState<number>(1);
  const [activePart2Sub, setActivePart2Sub] = useState<'a' | 'b' | 'c' | 'd'>('a');
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = useState<boolean>(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState<boolean>(false);
  const [activeDesktopQuestion, setActiveDesktopQuestion] = useState<number>(1);
    const [viewerMode, setViewerModeState] = useState<'canvas' | 'native'>(() => {
    try {
      if (!hasOptionalConsent()) return 'canvas';
      return localStorage.getItem('yq_pdf_viewer') === 'native' ? 'native' : 'canvas';
    } catch { return 'canvas'; }
  });
  const setViewerMode = (v: 'canvas' | 'native') => {
    setViewerModeState(v);
    if (hasOptionalConsent()) {
      try { localStorage.setItem('yq_pdf_viewer', v); } catch { /* ignore */ }
    }
  };

  // Khởi tạo token phiên thi an toàn tuyệt đối
  const [sessionToken] = useState<string>(() => {
    const cleanExamId = String(examId || '').trim();
    const cleanStudent = String(studentName || 'HocSinh').trim();
    const cleanClass = String(className || '12A').trim();
    const key = `session_${cleanExamId}_${cleanStudent}_${cleanClass}`;
    
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const newToken = crypto.randomUUID();
    localStorage.setItem(key, newToken);
    return newToken;
  });

  const [startTime] = useState<number>(() => {
    const key = `start_time_${examId}_${sessionToken}`;
    const existing = localStorage.getItem(key);
    if (existing) return parseInt(existing, 10);
    const now = Date.now();
    localStorage.setItem(key, now.toString());
    return now;
  });

  const [answers, setAnswers] = useState<any>(() => {
    const key = `draft_${examId}_${sessionToken}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            part_1: parsed.part_1 || {},
            part_2: parsed.part_2 || {},
            part_3: parsed.part_3 || {},
            timestamps: parsed.timestamps || { part_1: {}, part_2: {}, part_3: {} },
          };
        }
      } catch (e) {}
    }
    return { part_1: {}, part_2: {}, part_3: {}, timestamps: { part_1: {}, part_2: {}, part_3: {} } };
  });

  const [exam, setExam] = useState<Exam | null>(null);
  // Chênh lệch (ms) giữa giờ server và giờ máy học sinh, dùng để tính giờ làm bài
  // không phụ thuộc đồng hồ máy khách (chống chỉnh lùi giờ để có thêm thời gian)
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState<number>(0);
  const [clockSync, setClockSync] = useState<'pending' | 'synced' | 'failed'>('pending');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(isReview);
  const [result, setResult] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submitLockRef = useRef<boolean>(false); // khóa đồng bộ, tránh double-submit trong lúc chờ jitter

  // CẢNH BÁO VI PHẠM: chỉ đe dọa bằng thông báo, KHÔNG tự nộp bài — cảm biến rời tab/mất
  // tiêu điểm dễ báo sai (ví dụ do mất mạng, do thiết bị), tự nộp nhầm sẽ hại học sinh oan.
  const [cheatWarningMsg, setCheatWarningMsg] = useState<string>('');
  const cheatWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const violationCountRef = useRef<number>(0);

  // ANTI-CHEAT: HOÀN TOÀN TẮT KHI ĐÃ NỘP BÀI (!isSubmitted)
  const { cheatCount, totalAwaySecs } = useAntiCheat(!isSubmitted && !isReview, undefined, (reason, away) => {
    logTelemetry(examId, sessionToken, { type: 'violation', reason, away });

    violationCountRef.current += 1;
    const n = violationCountRef.current;
    const msg =
      n >= 10
        ? `Đã ghi nhận ${n} lần vi phạm! Vi phạm quá nhiều có thể khiến bài làm bị buộc nộp và báo cho giáo viên.`
        : n >= 6
        ? `Đã ghi nhận ${n} lần vi phạm. Tiếp tục vi phạm có thể khiến bài làm của bạn bị tự động nộp.`
        : n >= 3
        ? `Đã ghi nhận ${n} lần vi phạm (${reason}). Hãy tập trung làm bài.`
        : '';
    if (msg) {
      setCheatWarningMsg(msg);
      if (cheatWarningTimerRef.current) clearTimeout(cheatWarningTimerRef.current);
      cheatWarningTimerRef.current = setTimeout(() => setCheatWarningMsg(''), 6000);
    }
  });
  const serverStartedAt = useAutoSave(answers, examId, sessionToken, studentName, className, isSubmitted || isReview, currentUser?.id || null);
  useEffect(() => () => { if (cheatWarningTimerRef.current) clearTimeout(cheatWarningTimerRef.current); }, []);

  useEffect(() => {
    if (!examId) return;

    async function init() {
      // Lấy giờ server 1 lần để tính offset so với đồng hồ máy học sinh
      // Chốt 1 lần duy nhất: giờ server về sau 5s (mạng yếu) bị bỏ qua, để đồng hồ không bị treo
      // chờ mãi và offset không đổi giữa lúc đang đếm ngược.
      let settled = false;
      const settleClock = (offsetMs: number | null) => {
        if (settled) return;
        settled = true;
        if (offsetMs !== null && Number.isFinite(offsetMs)) {
          setServerTimeOffsetMs(offsetMs);
          setClockSync('synced');
        } else {
          setClockSync('failed');
        }
      };
      setTimeout(() => settleClock(null), 5000);
      supabase.rpc('server_now').then(
        ({ data: serverTime }) => settleClock(serverTime ? new Date(serverTime).getTime() - Date.now() : null),
        () => settleClock(null)
      );

      // Đề thi và bản nộp/nháp không phụ thuộc nhau → gọi song song thay vì tuần tự,
      // giảm 1 nhịp round-trip mỗi học sinh lúc mở đề (đáng kể khi cả lớp vào cùng lúc).
      let subQuery = supabase
        .from('submissions')
        .select('*')
        .eq('exam_id', examId);

      if (isReview && reviewSubmissionId !== 'latest') {
        subQuery = subQuery.eq('id', reviewSubmissionId);
      } else if (isReview && currentUser?.id) {
        subQuery = subQuery.eq('student_id', currentUser.id).eq('status', 'submitted');
      } else {
        subQuery = subQuery.eq('session_token', sessionToken);
      }

      const [{ data }, { data: subRows }] = await Promise.all([
        supabase.from('public_exams').select('*').eq('id', examId).maybeSingle(),
        subQuery.order('submitted_at', { ascending: false, nullsFirst: false }).limit(1),
      ]);

      if (data) {
        setExam(data);

        if (data.end_at && new Date() > new Date(data.end_at)) {
          toast.error('Kỳ thi này đã kết thúc thời hạn nộp bài.');
        }
      }

      const subData = subRows?.[0];

      if (subData) {
        if (subData.status === 'submitted') {
          setIsSubmitted(true);
          if (!isReview) setIsMobileSheetOpen(true);
          removeRescue(sessionToken);
          const { data: keys } = await supabase.rpc('get_answer_keys_after_submit', { p_exam_id: examId });
          setResult({
            score: subData.score,
            score_details: subData.score_details,
            answer_keys: keys,
          });
        }
        if (subData.answers) {
          setAnswers((prev: any) => ({
            ...prev,
            ...subData.answers,
            timestamps: subData.answers.timestamps || prev.timestamps,
          }));
        }
      }
    }
    init();
  }, [examId, sessionToken]);

  const [isJittering, setIsJittering] = useState<boolean>(false);
  const [networkError, setNetworkError] = useState<boolean>(false);
  const [retryStatus, setRetryStatus] = useState<string>('');

  const handleDownloadRescueFile = () => {
    const rec = { examId, examTitle: exam?.title, studentName, className, sessionToken, answers, cheatCount, totalAwaySecs, timestamp: Date.now() };
    saveRescue(rec);
    downloadRescue(rec);
    toast.success('Đã tải file cứu hộ và lưu bản dự phòng trong máy. Khi có mạng, vào Cổng học sinh → Lịch sử thi để nộp lại, hoặc gửi file này cho giáo viên.');
  };

  // Nộp tự động lúc hết giờ = lúc cả lớp cùng nộp, dễ gặp lỗi tạm thời (mạng, máy chủ bận) đúng
  // lúc học sinh không còn để ý màn hình → tự thử lại thay vì bắt bấm tay ngay từ lần lỗi đầu.
  const AUTO_SUBMIT_RETRY_DELAYS_MS = [3000, 8000, 20000];

  // HÀM NỘP BÀI TỔNG THỂ
  const handleFinalSubmit = async (isAutoSubmit = false): Promise<boolean> => {
    if (submitLockRef.current || isSubmitted) return false;
    submitLockRef.current = true;
    setIsSubmitting(true);

    // THUẬT TOÁN JITTER AN TOÀN: Tản nhẹ xung nhịp CPU/mạng client (tối đa 1.5s thay vì 45s để tránh treo)
    if (isAutoSubmit) {
      setIsJittering(true);
      const jitterDelay = Math.floor(Math.random() * 1500); // 0-1.5s: vừa đủ tản xung nhịp, không gây đứng hình
      await new Promise(resolve => setTimeout(resolve, jitterDelay));
      setIsJittering(false);
    }

    setNetworkError(false);

    const attemptSubmit = async () => {
      const studentId = currentUser?.id || null;
      const school = currentUser?.school || currentUser?.user_metadata?.school || 'THPT';
      const telemetry = await readTelemetry(examId, sessionToken);

      const { data, error } = await supabase.rpc('submit_and_grade_exam', {
        p_exam_id: examId,
        p_session_token: sessionToken,
        p_student_name: studentName,
        p_class_name: className,
        p_answers: answers,
        p_cheat_count: cheatCount,
        p_total_away_seconds: totalAwaySecs,
        p_student_id: studentId,
        p_school: school,
        p_telemetry: telemetry,
      });
      if (error) throw error;
      return data;
    };

    const maxAttempts = isAutoSubmit ? AUTO_SUBMIT_RETRY_DELAYS_MS.length + 1 : 1;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const data = await attemptSubmit();
        setRetryStatus('');
        clearTelemetry(examId, sessionToken);
        removeRescue(sessionToken);
        setResult(data);
        setIsSubmitted(true);
        setIsMobileSheetOpen(true);
        localStorage.removeItem('active_exam_session');
        submitLockRef.current = false;
        setIsSubmitting(false);
        return true;
      } catch (err: any) {
        console.error(`Lỗi khi nộp bài (lần ${attempt}/${maxAttempts}):`, err);
        if (attempt < maxAttempts) {
          setRetryStatus(`Máy chủ đang bận, tự thử lại (lần ${attempt + 1}/${maxAttempts})...`);
          await new Promise(resolve => setTimeout(resolve, AUTO_SUBMIT_RETRY_DELAYS_MS[attempt - 1]));
        }
      }
    }

    setRetryStatus('');
    saveRescue({ examId, examTitle: exam?.title, sessionToken, studentName, className, answers, cheatCount, totalAwaySecs });
    setNetworkError(true);
    submitLockRef.current = false;
    setIsSubmitting(false);
    return false;
  };

  // TỰ ĐỘNG NỘP BÀI KHI HẾT GIỜ
  const handleTimeOut = useCallback(async () => {
    if (!isSubmitted) {
      const success = await handleFinalSubmit(true);
      if (success) {
        toast.info('Đã hết thời gian làm bài. Hệ thống đã tự động nộp và chấm điểm bài làm của bạn.');
      }
    }
  }, [isSubmitted, answers, cheatCount, totalAwaySecs]);

  // Nút Quay lại của trình duyệt / vuốt back: trên điện thoại rất dễ bấm nhầm (vuốt mép màn hình,
  // bấm Back để đóng bảng) → giữ học sinh lại trong phòng thi và hỏi xác nhận như nút "Quay lại".
  const leaveRef = useRef<() => Promise<void>>(async () => {});
  leaveRef.current = async () => {
    if (!isSubmitted) history.pushState({ yqExam: true }, '');
    await handleBackClick();
  };
  useEffect(() => {
    if (isReview) return;
    history.pushState({ yqExam: true }, '');
    const onPop = () => { leaveRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isReview]);

  // TỰ ĐỘNG NỘP BÀI KHI BẤM NÚT QUAY LẠI
  const handleBackClick = async () => {
    if (isSubmitted) {
      onExit();
      return;
    }

    setIsExitConfirmOpen(true);
  };

  const duration = exam?.duration_minutes || 0;
  const timeLeft = useExamTimer(
    duration, `${examId}_${sessionToken}`, handleTimeOut, isSubmitted, serverTimeOffsetMs,
    clockSync,
    serverStartedAt ? Date.parse(serverStartedAt) : null
  );

  // KHÓA ĐÓNG TAB KHI ĐANG NỘP BÀI (Chống mất bài nếu học sinh vội tắt trình duyệt)
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSubmitting || isJittering) {
        e.preventDefault();
        e.returnValue = 'Bài thi đang được nộp và chấm điểm, vui lòng không tắt trang web!';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isSubmitting, isJittering]);

  // TỰ ĐỘNG LƯU NHÁP LÊN SERVER TRƯỚC KHI HẾT GIỜ (Khi còn <= 15s, tản tải bằng jitter 0-3s)
  const preTimeoutDraftSaved = useRef(false);
  useEffect(() => {
    if (isSubmitted || isReview || timeLeft > 15 || timeLeft <= 0 || preTimeoutDraftSaved.current) return;
    preTimeoutDraftSaved.current = true;
    const jitterMs = Math.floor(Math.random() * 3000);
    const timerId = setTimeout(async () => {
      try {
        await supabase.rpc('save_draft', {
          p_exam_id: examId,
          p_session_token: sessionToken,
          p_student_name: studentName,
          p_class_name: className,
          p_answers: answers,
        });
      } catch { /* noop */ }
    }, jitterMs);
    return () => clearTimeout(timerId);
  }, [timeLeft, isSubmitted, isReview, examId, sessionToken, studentName, className, answers]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const ratio = (e.clientX / window.innerWidth) * 100;
    if (ratio >= 25 && ratio <= 75) {
      setSplitRatio(ratio);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}
    setIsDragging(false);
  };

  useEffect(() => {
    const handleGlobalRelease = () => setIsDragging(false);
    window.addEventListener('mouseup', handleGlobalRelease);
    window.addEventListener('pointerup', handleGlobalRelease);
    return () => {
      window.removeEventListener('mouseup', handleGlobalRelease);
      window.removeEventListener('pointerup', handleGlobalRelease);
    };
  }, []);

  const updateAnswer = (part: string, qIdx: number, val: any, subKey?: string) => {
    if (isSubmitted) return;
    const elapsedSecs = Math.max(1, Math.floor((Date.now() - startTime) / 1000));

    setAnswers((prev: any) => {
      const nextPart = { ...(prev[part] || {}) };
      const nextTimestamps = { ...(prev.timestamps || {}) };
      const nextPartTs = { ...(nextTimestamps[part] || {}) };

      if (part === 'part_2' && subKey) {
        nextPart[qIdx] = { ...(nextPart[qIdx] || {}), [subKey]: val };
        nextPartTs[qIdx] = { ...(nextPartTs[qIdx] || {}), [subKey]: elapsedSecs };
      } else if (part === 'part_3') {
        nextPart[qIdx] = sanitizeShortAnswerInput(val);
        nextPartTs[qIdx] = elapsedSecs;
      } else {
        nextPart[qIdx] = val;
        nextPartTs[qIdx] = elapsedSecs;
      }

      nextTimestamps[part] = nextPartTs;

      const nextState = {
        ...prev,
        [part]: nextPart,
        timestamps: nextTimestamps,
      };

      localStorage.setItem(`draft_${examId}_${sessionToken}`, JSON.stringify(nextState));
      return nextState;
    });
  };

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!exam) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-surfaceMuted/60 space-y-3 font-sans">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-semibold text-mutedForeground">Đang chuẩn bị đề thi...</p>
      </div>
    );
  }

  const p1Count = exam?.config?.sections?.find(s => s.id === 'part_1')?.question_count ?? 0;
  const p2Count = exam?.config?.sections?.find(s => s.id === 'part_2')?.question_count ?? 0;
  const p3Count = exam?.config?.sections?.find(s => s.id === 'part_3')?.question_count ?? 0;
  const totalQuestions = p1Count + p2Count + p3Count;

  const countAnswered = () => {
    let count = 0;
    count += Object.keys(answers?.part_1 || {}).length;
    Object.values(answers?.part_2 || {}).forEach((g: any) => {
      if (g && typeof g === 'object' && Object.keys(g).length === 4) count++;
    });
    count += Object.values(answers?.part_3 || {}).filter(v => Boolean(v)).length;
    return count;
  };

  // Hàm chuyển đổi số thứ tự câu toàn bài (1 .. totalQuestions) sang phần tương ứng
  const getQuestionMeta = (qNum: number) => {
    if (qNum <= p1Count) {
      return { part: 'part_1', subIndex: qNum, partTitle: 'Phần I' };
    } else if (qNum <= p1Count + p2Count) {
      return { part: 'part_2', subIndex: qNum - p1Count, partTitle: 'Phần II' };
    } else {
      return { part: 'part_3', subIndex: qNum - p1Count - p2Count, partTitle: 'Phần III' };
    }
  };

  const currentQMeta = getQuestionMeta(activeMobileQuestion);
  const answeredCount = countAnswered();
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const questionItems = Array.from({ length: totalQuestions }, (_, idx) => {
    const globalIdx = idx + 1;
    const meta = getQuestionMeta(globalIdx);
    let status: 'answered' | 'partial' | 'unanswered' = 'unanswered';
    if (meta.part === 'part_1') {
      if (answers?.part_1?.[meta.subIndex]) status = 'answered';
    } else if (meta.part === 'part_2') {
      const subObj = answers?.part_2?.[meta.subIndex] || {};
      const cnt = Object.keys(subObj).length;
      if (cnt === 4) status = 'answered';
      else if (cnt > 0) status = 'partial';
    } else {
      if (String(answers?.part_3?.[meta.subIndex] || '').trim()) status = 'answered';
    }

    let reviewCorrect: boolean | null = null;
    if (isSubmitted && result?.score_details) {
      if (meta.part === 'part_1') reviewCorrect = Boolean(result.score_details?.part_1?.[meta.subIndex]?.is_correct);
      else if (meta.part === 'part_2') reviewCorrect = (result.score_details?.part_2?.[meta.subIndex]?.correct_count || 0) === 4;
      else reviewCorrect = Boolean(result.score_details?.part_3?.[meta.subIndex]?.is_correct);
    }

    return { globalIdx, ...meta, status, reviewCorrect };
  });

  const unansweredQuestions = questionItems.filter((item) => item.status !== 'answered');

  const jumpToQuestion = (item: { globalIdx: number; part: string; subIndex: number }) => {
    setActiveDesktopQuestion(item.globalIdx);
    setActiveMobileQuestion(item.globalIdx);
    const el = document.getElementById(`exam-q-${item.part}-${item.subIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-background text-foreground font-sans antialiased select-none overflow-hidden relative">
            
      {/* 1. TOP HEADER (ĐƯỢC TỐI ƯU RESPONSIVE CHỐNG CHÈN CHỮ VÀ VỠ BỐ CỤC TRÊN MOBILE) */}
      <header className="h-14 md:h-16 bg-surface border-b border-border px-2.5 md:px-6 flex items-center justify-between shadow-2xs z-30 flex-shrink-0">
        <div className="flex items-center space-x-2 md:space-x-3 overflow-hidden">
          <button 
            onClick={handleBackClick}
            aria-label="Quay lại"
            className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center transition-all flex-shrink-0"
            title="Quay lại (Tự động nộp bài)"
          >
            <ArrowLeft className="w-4 h-4 text-mutedForeground" />
          </button>
          
          <div className="flex items-center space-x-2 overflow-hidden">
            <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-primary flex items-center justify-center text-primary-ink font-extrabold text-[10px] md:text-[11px] shadow-sm flex-shrink-0">
              {exam?.subject ? exam.subject.slice(0, 2).toUpperCase() : 'EX'}
            </div>
            <div className="overflow-hidden">
              <h1 className="font-heading font-bold text-xs md:text-sm text-foreground truncate max-w-[110px] sm:max-w-[180px] md:max-w-xs leading-tight">
                {exam?.title}
              </h1>
              <div className="flex items-center space-x-1.5 text-[10px] md:text-[11px] text-mutedForeground truncate">
                <span className="font-semibold text-foreground truncate max-w-[80px] sm:max-w-none">{studentName}</span>
                <span>({className})</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 md:space-x-3 flex-shrink-0">
          {!isSubmitted && totalQuestions > 0 && (
            <div className="hidden lg:flex items-center gap-2 bg-surfaceMuted/60 border border-border px-3 py-1.5 rounded-full text-xs">
              <span className="font-semibold text-mutedForeground tabular-nums">
                Đã làm {answeredCount}/{totalQuestions}
              </span>
              <div className="w-16 h-1.5 bg-border rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
          )}

          {/* THANH TÙY CHỈNH CỠ CHỮ TRANG WEB TRÊN HEADER (ẨN TRÊN MÀN HÌNH QUÁ NHỎ ĐỂ CHỐNG VỠ BỐ CỤC) */}
          <div className="hidden sm:flex items-center space-x-1 bg-surfaceMuted p-1 rounded-full border border-border text-xs" title="Cỡ chữ trang web">
            <button
              type="button"
              onClick={() => handleFontZoom(-5)}
              disabled={fontZoom <= 85}
              className="w-6 h-6 rounded-full hover:bg-surface flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30 transition-all"
              title="Giảm cỡ chữ trang web"
            >
              A-
            </button>
            <span className="font-mono text-[11px] font-bold text-foreground min-w-[34px] text-center select-none">
              {fontZoom}%
            </span>
            <button
              type="button"
              onClick={() => handleFontZoom(5)}
              disabled={fontZoom >= 120}
              className="w-6 h-6 rounded-full hover:bg-surface flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30 transition-all"
              title="Tăng cỡ chữ trang web"
            >
              A+
            </button>
          </div>

          {/* CẢNH BÁO RỜI TAB (CHỈ BẬT KHI ĐANG THI, TẮT HOÀN TOÀN KHI ĐÃ NỘP BÀI) */}
          {!isSubmitted ? (
            cheatCount > 0 && (
              <div className="hidden md:flex items-center space-x-1 bg-amber-500/12 text-amber-800 dark:text-amber-300 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-amber-500/35">
                <AlertTriangle className="w-3 h-3 text-amber-500" />
                <span>Rời tab: {cheatCount}</span>
              </div>
            )
          ) : (
            <div className="hidden md:flex items-center space-x-1 bg-surfaceMuted text-mutedForeground px-2.5 py-1 rounded-full text-[11px] font-medium">
              <span>Rời tab khi thi: {cheatCount} lần</span>
            </div>
          )}

          {/* ĐỒNG HỒ ĐẾM NGƯỢC */}
          {!isSubmitted ? (
            <div className={`flex items-center space-x-1 px-2.5 md:px-3.5 py-1.5 rounded-full font-mono font-bold text-xs md:text-sm tabular-nums ${
              timeLeft < 300 
                ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/35 animate-pulse' 
                : 'bg-surfaceMuted text-foreground'
            }`}>
              <Clock className="w-3.5 h-3.5 text-mutedForeground" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 bg-surfaceMuted text-mutedForeground px-3 py-1.5 rounded-full font-semibold text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">Đã hoàn thành</span>
            </div>
          )}

          {/* NÚT NỘP BÀI / ĐIỂM SỐ */}
          {!isSubmitted ? (
            <Button
              size="sm"
              variant={networkError ? 'danger' : 'primary'}
              onClick={() => {
                if (networkError) handleFinalSubmit();
                else setIsSubmitConfirmOpen(true);
              }}
              loading={isSubmitting || isJittering}
              leftIcon={!(isSubmitting || isJittering) ? <Send className="w-3.5 h-3.5" /> : undefined}
              className="shrink-0"
            >
              {isJittering ? 'Chờ tải...' : retryStatus ? 'Đang thử lại...' : (networkError ? 'Thử lại' : 'Nộp bài')}
            </Button>
          ) : (
            <div className="flex items-center space-x-1 bg-primary-light text-primary border border-accent/35 px-3 py-1.5 rounded-full font-extrabold text-xs md:text-sm flex-shrink-0 tabular-nums">
              <Award className="w-3.5 h-3.5 text-primary" />
              <span>{result ? `${result.score}đ` : '...'}</span>
            </div>
          )}
        </div>
      </header>

      {/* NỘP TỰ ĐỘNG LỖI: ĐANG TỰ THỬ LẠI (chưa cần hành động của học sinh) */}
      {retryStatus && !isSubmitted && (
        <div className="bg-amber-500/12 border-b border-amber-500/35 px-4 py-2 flex items-center space-x-2 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-bold z-20">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>{retryStatus}</span>
        </div>
      )}

      {/* CẢNH BÁO VI PHẠM: chỉ đe dọa, không tự nộp bài (xem giải thích ở khai báo state) */}
      {cheatWarningMsg && !isSubmitted && (
        <div className={`border-b px-4 py-2 flex items-center space-x-2 text-xs sm:text-sm font-bold z-20 ${violationCountRef.current >= 10 ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-300' : 'bg-amber-500/12 border-amber-500/35 text-amber-700 dark:text-amber-300'}`}>
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{cheatWarningMsg}</span>
        </div>
      )}

      {/* HIỂN THỊ CẢNH BÁO MẤT MẠNG VÀ NÚT TẢI FILE CỨU HỘ */}
      {networkError && !isSubmitted && (
        <div className="bg-rose-500/12 border-b border-rose-500/35 px-4 py-2 flex flex-wrap items-center justify-between z-20">
          <div className="flex items-center space-x-2 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold">
            <AlertTriangle className="w-4 h-4" />
            <span>Mất kết nối! Không thể nộp bài lên máy chủ.</span>
          </div>
          <button
            onClick={handleDownloadRescueFile}
            className="mt-2 sm:mt-0 flex items-center space-x-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm"
          >
            <span>Tải File Cứu Hộ (.yuhquiz)</span>
          </button>
        </div>
      )}

      {/* 2. KHU VỰC TRUNG TÂM */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* KHUNG ĐỀ THI PDF CÓ THANH THU PHÓNG ĐỘC LẬP */}
        <div 
          style={{ width: window.innerWidth >= 768 ? (isPdfFullscreen ? '100%' : `${splitRatio}%`) : '100%' }} 
          className="h-full bg-[#525659] relative overflow-hidden flex flex-col flex-1 transition-all"
        >
          {/* SUB-HEADER KHUNG ĐỀ THI: CÔNG CỤ ZOOM VÀ ĐỔI VIEWER */}
          <div className="h-8 md:h-9 bg-surfaceMuted border-b border-border px-2 md:px-3 flex items-center justify-between text-[11px] text-mutedForeground z-10 flex-shrink-0">
            <span className="flex items-center space-x-1 font-semibold">
              <FileText className="w-3.5 h-3.5 text-mutedForeground" />
              <span className="hidden sm:inline">
                {viewerMode === 'canvas' ? 'Đề thi · Trình đọc Canvas' : 'Đề thi · Trình đọc gốc'}
              </span>
            </span>

            {/* BỘ NÚT THU PHÓNG FILE PDF ĐỘC LẬP (50% - 150%) */}
            <div className="flex items-center space-x-1 bg-surface px-2 py-0.5 rounded-lg border border-border shadow-2xs">
              <button
                type="button"
                onClick={() => setPdfZoom(prev => Math.max(0.5, parseFloat((prev - 0.1).toFixed(2))))}
                disabled={pdfZoom <= 0.5}
                className="w-5 h-5 rounded hover:bg-surfaceMuted flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30"
                title="Thu nhỏ đề thi"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPdfZoom(1.0)}
                className="font-mono text-[11px] font-bold text-primary-dark hover:underline px-1 min-w-[34px] text-center"
                title="Đặt lại cỡ đề về 100%"
              >
                {Math.round(pdfZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setPdfZoom(prev => Math.min(1.5, parseFloat((prev + 0.1).toFixed(2))))}
                disabled={pdfZoom >= 1.5}
                className="w-5 h-5 rounded hover:bg-surfaceMuted flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30"
                title="Phóng to đề thi"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsPdfFullscreen(!isPdfFullscreen)}
                className="w-5 h-5 rounded hover:bg-surfaceMuted flex items-center justify-center text-mutedForeground ml-1 hidden md:flex"
                title={isPdfFullscreen ? "Thu nhỏ lại chia đôi màn hình" : "Mở rộng đề toàn màn hình"}
              >
                {isPdfFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              onClick={() => setViewerMode(viewerMode === 'canvas' ? 'native' : 'canvas')}
              className="text-primary hover:underline font-semibold flex items-center space-x-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span className="hidden md:inline">
                {viewerMode === 'canvas' ? 'Dùng trình đọc gốc' : 'Dùng trình đọc Canvas'}
              </span>
            </button>
          </div>

          {/* VÙNG CHỨA ĐỀ THI: QUESTION IMAGES HOẶC PDF (CANVAS NỘI BỘ HOẶC OBJECT GỐC) */}
          {exam?.config?.question_images?.length ? (
            <div className={`w-full flex-1 overflow-auto bg-[#525659] p-2 space-y-2 ${isDragging ? 'pointer-events-none select-none' : ''}`}>
              {exam.config.question_images.map((url: string, i: number) => (
                <div key={url + i} className="bg-[#FFFCF8] rounded-lg p-2" style={{ width: `${Math.round(100 * pdfZoom)}%`, minWidth: '100%' }}>
                  <p className="text-xs font-bold text-[#3E5B5D] mb-1">Câu {i + 1}</p>
                  <img src={url} alt={`Câu ${i + 1}`} loading="lazy" className="w-full h-auto" draggable={false} />
                </div>
              ))}
            </div>
          ) : exam?.pdf_url ? (
            <div className={`w-full flex-1 relative overflow-hidden bg-[#525659] flex flex-col ${isDragging ? 'pointer-events-none select-none' : ''}`}>
              {viewerMode === 'canvas' ? (
                <PdfCanvasViewer
                  url={toCachedPdfUrl(exam.pdf_url)}
                  zoom={pdfZoom}
                  onZoomChange={setPdfZoom}
                  userCode={currentUser?.user_code || currentUser?.profile?.user_code}
                  studentName={studentName}
                  examId={examId}
                />
              ) : (
                <div className="w-full flex-1 relative overflow-auto">
                  <object
                    data={`${toCachedPdfUrl(exam.pdf_url)}#view=FitH&zoom=${Math.round(pdfZoom * 100)}&toolbar=0&navpanes=0`}
                    type="application/pdf"
                    style={{
                      width: `${(100 / pdfZoom).toFixed(2)}%`,
                      height: `${(100 / pdfZoom).toFixed(2)}%`,
                      transform: `scale(${pdfZoom})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      border: 'none',
                    }}
                  >
                    <div className="flex flex-col items-center justify-center h-full text-white space-y-3 p-6 text-center">
                      <p>Trình duyệt của bạn không hỗ trợ đọc PDF trực tiếp qua plugin hệ thống.</p>
                      <button onClick={() => setViewerMode('canvas')} className="px-4 py-2 bg-primary rounded-full text-primary-ink font-bold">
                        Chuyển sang trình đọc Canvas nội bộ
                      </button>
                    </div>
                  </object>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-mutedForeground/80 space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin text-primary" />
              <p className="text-sm">Đang tải đề thi...</p>
            </div>
          )}
        </div>

        {/* THANH CHIA TỈ LỆ DESKTOP */}
        {!isPdfFullscreen && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`hidden md:flex w-2 hover:w-2.5 transition-colors bg-border hover:bg-primary cursor-col-resize items-center justify-center relative z-40 touch-none ${
              isDragging ? '!bg-primary w-2.5 shadow-lg ring-2 ring-primary/50' : 'border-x border-border'
            }`}
          >
            <div className="w-3.5 h-8 bg-surface border border-border rounded-full flex items-center justify-center shadow-sm pointer-events-none">
              <GripVertical className="w-2.5 h-2.5 text-mutedForeground/80" />
            </div>
          </div>
        )}

        {isDragging && (
          <div 
            className="fixed inset-0 z-50 cursor-col-resize select-none bg-transparent"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
        )}

        {/* ĐỘT PHÁ UX MOBILE: THANH KHOANH ĐÁP ÁN NHANH CỐ ĐỊNH Ở ĐÁY (QUICK ANSWER DOCK) */}
        {/* Giúp học sinh đọc đề trọn vẹn toàn màn hình và bấm đáp án bằng ngón tay cái mà không bị che khuất đề */}
        {!isSubmitted && (
          <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--yq-bar-glass)] backdrop-blur-md border-t border-border px-3 py-2 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              
              {/* CỤM ĐIỀU HƯỚNG CÂU HỎI */}
              <div className="flex items-center space-x-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveMobileQuestion(prev => Math.max(1, prev - 1))}
                  disabled={activeMobileQuestion <= 1}
                  className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30"
                  title="Câu trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div 
                  onClick={() => setIsMobileGridOpen(true)}
                  className="px-3 py-1 rounded-full bg-primary-light border border-accent/35 text-center cursor-pointer"
                  title="Bấm để mở ma trận câu hỏi"
                >
                  <span className="text-[10px] text-primary block font-semibold -mb-0.5">
                    {currentQMeta.partTitle}
                  </span>
                  <span className="text-xs font-bold text-foreground tabular-nums">
                    Câu {currentQMeta.subIndex}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMobileQuestion(prev => Math.min(totalQuestions, prev + 1))}
                  disabled={activeMobileQuestion >= totalQuestions}
                  className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center font-bold text-mutedForeground disabled:opacity-30"
                  title="Câu tiếp"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* KHU VỰC CHỌN ĐÁP ÁN CỦA CÂU ĐANG CHỌN (TỰ ĐỘNG THÍCH ỨNG THEO TỪNG PHẦN) */}
              <div className="flex-1 flex items-center justify-center px-1">
                {/* PHẦN I: 4 NÚT TRÒN A, B, C, D BẢN TO DỄ CHẠM */}
                {currentQMeta.part === 'part_1' && (
                  <div className="flex space-x-2">
                    {['A', 'B', 'C', 'D'].map((opt) => {
                      const isSelected = answers?.part_1?.[currentQMeta.subIndex] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            updateAnswer('part_1', currentQMeta.subIndex, opt);
                            // Tự động nhảy sang câu tiếp theo sau khi chọn
                            if (activeMobileQuestion < totalQuestions) {
                              setActiveMobileQuestion(prev => prev + 1);
                            }
                          }}
                          className={`w-9 h-9 rounded-full border text-xs font-extrabold transition-all active:scale-90 ${
                            isSelected 
                              ? 'bg-primary border-primary text-primary-ink shadow-sm ring-2 ring-accent/35' 
                              : 'bg-surfaceMuted/60 border-border text-foreground hover:bg-surfaceMuted'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* PHẦN II: THIẾT KẾ ĐỘT PHÁ TO RÕ, NÚT ĐÚNG / SAI BẢN TO DỄ CHẠM BẰNG NGÓN CÁI */}
                {currentQMeta.part === 'part_2' && (
                  <div className="flex flex-col items-center w-full max-w-[240px]">
                    {/* HÀNG TRÊN: 4 TAB CHỌN Ý a, b, c, d HIỂN THỊ TRẠNG THÁI */}
                    <div className="flex items-center space-x-1 mb-1">
                      {(['a', 'b', 'c', 'd'] as const).map((sub) => {
                        const val = answers?.part_2?.[currentQMeta.subIndex]?.[sub];
                        const isCurrent = activePart2Sub === sub;
                        let badgeStyle = 'bg-surfaceMuted text-mutedForeground border-border';
                        if (val === true) badgeStyle = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 dark:text-emerald-300 border-emerald-500/45 font-bold';
                        else if (val === false) badgeStyle = 'bg-rose-500/15 text-rose-700 dark:text-rose-300 dark:text-rose-300 border-rose-500/45 font-bold';

                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => setActivePart2Sub(sub)}
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold transition-all ${badgeStyle} ${isCurrent ? 'ring-2 ring-primary scale-105' : ''}`}
                          >
                            {sub.toUpperCase()}: {val === true ? 'Đ' : val === false ? 'S' : '-'}
                          </button>
                        );
                      })}
                    </div>

                    {/* HÀNG DƯỚI: 2 NÚT ĐÚNG / SAI BẢN TO (40PX TOUCH TARGET) CHỐNG BẤM NHẦM */}
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-mutedForeground w-8">
                        Ý {activePart2Sub}:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          updateAnswer('part_2', currentQMeta.subIndex, true, activePart2Sub);
                          if (activePart2Sub === 'a') setActivePart2Sub('b');
                          else if (activePart2Sub === 'b') setActivePart2Sub('c');
                          else if (activePart2Sub === 'c') setActivePart2Sub('d');
                          else if (activePart2Sub === 'd' && activeMobileQuestion < totalQuestions) {
                            setActiveMobileQuestion(prev => prev + 1);
                            setActivePart2Sub('a');
                          }
                        }}
                        className={`h-9 px-4 rounded-full font-bold text-xs transition-all active:scale-90 flex items-center justify-center space-x-1 ${
                          answers?.part_2?.[currentQMeta.subIndex]?.[activePart2Sub] === true
                            ? 'bg-primary text-primary-ink shadow-sm ring-2 ring-accent/35'
                            : 'bg-primary-light text-primary border border-accent/35 hover:bg-primary-light'
                        }`}
                      >
                        <span>Đúng</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          updateAnswer('part_2', currentQMeta.subIndex, false, activePart2Sub);
                          if (activePart2Sub === 'a') setActivePart2Sub('b');
                          else if (activePart2Sub === 'b') setActivePart2Sub('c');
                          else if (activePart2Sub === 'c') setActivePart2Sub('d');
                          else if (activePart2Sub === 'd' && activeMobileQuestion < totalQuestions) {
                            setActiveMobileQuestion(prev => prev + 1);
                            setActivePart2Sub('a');
                          }
                        }}
                        className={`h-9 px-4 rounded-full font-bold text-xs transition-all active:scale-90 flex items-center justify-center space-x-1 ${
                          answers?.part_2?.[currentQMeta.subIndex]?.[activePart2Sub] === false
                            ? 'bg-rose-500 text-white shadow-sm ring-2 ring-rose-200'
                            : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/35 hover:bg-rose-500/22'
                        }`}
                      >
                        <span>Sai</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* PHẦN III: Ô NHẬP SỐ (CHUẨN 4 KÝ TỰ TỐT NGHIỆP THPT 2025 + PHÍM NHANH '-' / ',' CHO MOBILE) */}
                {currentQMeta.part === 'part_3' && (
                  <div className="flex items-center space-x-1 w-full max-w-[210px]">
                    <button
                      type="button"
                      onClick={() => {
                        const cur = String(answers?.part_3?.[currentQMeta.subIndex] || '');
                        const next = cur.startsWith('-') ? cur.slice(1) : `-${cur}`;
                        updateAnswer('part_3', currentQMeta.subIndex, next);
                      }}
                      className="h-8 w-8 rounded-full bg-surfaceMuted hover:bg-border text-foreground font-mono font-bold text-xs border border-border flex-shrink-0 active:scale-95"
                      title="Đổi dấu âm (-)"
                    >
                      ±
                    </button>
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={4}
                      placeholder="4 ký tự"
                      value={answers?.part_3?.[currentQMeta.subIndex] || ''}
                      onChange={(e) => updateAnswer('part_3', currentQMeta.subIndex, e.target.value)}
                      className="w-full text-xs px-2 py-1.5 bg-surfaceMuted/60 border border-border rounded-2xl font-mono text-center font-bold tracking-widest focus:bg-surface focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cur = String(answers?.part_3?.[currentQMeta.subIndex] || '');
                        if (!cur.includes(',') && !cur.includes('.') && cur.length < 4) {
                          updateAnswer('part_3', currentQMeta.subIndex, `${cur || '0'},`);
                        }
                      }}
                      className="h-8 w-8 rounded-full bg-surfaceMuted hover:bg-border text-foreground font-mono font-bold text-xs border border-border flex-shrink-0 active:scale-95"
                      title="Thêm dấu phẩy thập phân (,)"
                    >
                      ,
                    </button>
                  </div>
                )}
              </div>

              {/* NÚT MỞ MA TRẬN / TOÀN BỘ PHIẾU */}
              <button
                type="button"
                onClick={() => setIsMobileGridOpen(true)}
                className="w-10 h-10 rounded-full bg-surfaceMuted hover:bg-border text-mutedForeground flex flex-col items-center justify-center relative flex-shrink-0"
                title="Mở ma trận câu hỏi"
              >
                <LayoutGrid className="w-4 h-4 text-primary" />
                <span className="text-[8px] font-bold text-mutedForeground tabular-nums">{answeredCount}/{totalQuestions}</span>
              </button>

            </div>
          </div>
        )}

        {/* XEM LẠI BÀI TRÊN MOBILE: THANH ĐÁY CHỈ ĐỌC (GIỐNG THANH LÀM BÀI NHƯNG KHÔNG SỬA ĐƯỢC) */}
        {isReview && isSubmitted && (() => {
          const q = currentQMeta.subIndex;
          const sd = result?.score_details;
          const ak = result?.answer_keys;
          const tf = (b: any) => (b === true ? 'Đ' : b === false ? 'S' : '-');
          const ok = (v: any) => (v ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 dark:text-emerald-300 border-emerald-500/45' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 dark:text-rose-300 border-rose-500/45');
          return (
            <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--yq-bar-glass)] backdrop-blur-md border-t border-border px-3 py-2 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1 flex-shrink-0">
                  <button type="button" onClick={() => setActiveMobileQuestion(prev => Math.max(1, prev - 1))} disabled={activeMobileQuestion <= 1}
                    className="w-8 h-8 rounded-xl bg-surfaceMuted flex items-center justify-center text-mutedForeground disabled:opacity-30" title="Câu trước"><ChevronLeft className="w-4 h-4" /></button>
                  <div onClick={() => setIsMobileGridOpen(true)} className="px-2.5 py-1 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-center cursor-pointer">
                    <span className="text-[10px] text-primary-dark block font-extrabold uppercase -mb-0.5">{currentQMeta.partTitle}</span>
                    <span className="text-xs font-black text-foreground">Câu {q}</span>
                  </div>
                  <button type="button" onClick={() => setActiveMobileQuestion(prev => Math.min(totalQuestions, prev + 1))} disabled={activeMobileQuestion >= totalQuestions}
                    className="w-8 h-8 rounded-xl bg-surfaceMuted flex items-center justify-center text-mutedForeground disabled:opacity-30" title="Câu tiếp"><ChevronRight className="w-4 h-4" /></button>
                </div>

                <div className="flex-1 flex items-center justify-center min-w-0 text-[11px] font-bold">
                  {currentQMeta.part === 'part_1' && (
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-lg border ${ok(sd?.part_1?.[q]?.is_correct)}`}>Bạn chọn: {answers?.part_1?.[q] || '-'}</span>
                      <span className="px-2 py-1 rounded-lg border bg-surfaceMuted/60 border-border text-mutedForeground">ĐA: {ak?.part_1?.[q] ?? '-'}</span>
                    </div>
                  )}
                  {currentQMeta.part === 'part_2' && (
                    <div className="flex items-center gap-1">
                      {(['a', 'b', 'c', 'd'] as const).map((sub) => (
                        <span key={sub} className={`px-1.5 py-0.5 rounded-lg border leading-tight text-center ${ok(sd?.part_2?.[q]?.details?.[sub])}`}>
                          <span className="block text-[10px]">{sub.toUpperCase()}: {tf(answers?.part_2?.[q]?.[sub])}</span>
                          <span className="block text-[9px] opacity-75">ĐA {tf(ak?.part_2?.[q]?.[sub])}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {currentQMeta.part === 'part_3' && (
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-lg border font-mono ${ok(sd?.part_3?.[q]?.is_correct)}`}>Bạn: {answers?.part_3?.[q] || '-'}</span>
                      <span className="px-2 py-1 rounded-lg border font-mono bg-surfaceMuted/60 border-border text-mutedForeground">ĐA: {ak?.part_3?.[q] ?? '-'}</span>
                    </div>
                  )}
                </div>

                <button type="button" onClick={() => setIsMobileSheetOpen(true)}
                  className="h-9 px-2.5 rounded-xl bg-primary text-primary-ink text-[11px] font-bold flex-shrink-0" title="Xem phiếu chi tiết và lời giải">Chi tiết</button>
              </div>
            </div>
          );
        })()}

        {/* MODAL MA TRẬN TẤT CẢ CÂU HỎI TRÊN MOBILE (BẤM LÀ NHẢY NGAY ĐẾN CÂU ĐÓ) */}
        {isMobileGridOpen && (
          <div className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end animate-in fade-in duration-200">
            <div className="bg-surface rounded-t-3xl w-full p-4 max-h-[75vh] flex flex-col shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-border/70">
                <div>
                  <h3 className="font-extrabold text-sm text-foreground">Ma Trận Câu Hỏi</h3>
                  <p className="text-[11px] text-mutedForeground/80">Đã hoàn thành {countAnswered()}/{totalQuestions} câu</p>
                </div>
                <button
                  onClick={() => setIsMobileGridOpen(false)}
                  className="w-7 h-7 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center font-bold text-mutedForeground text-xs"
                >
                  ✕
                </button>
              </div>

              {/* LƯỚI TẤT CẢ CÂU HỎI */}
              <div className="flex-1 overflow-y-auto py-3 pr-1 space-y-3 text-xs">
                {p1Count > 0 && (
                  <div>
                    <span className="font-bold text-mutedForeground text-[11px] block mb-1.5">Phần I (Trắc nghiệm đơn)</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {Array.from({ length: p1Count }, (_, i) => i + 1).map((q) => {
                        const ans = answers?.part_1?.[q];
                        const isActive = activeMobileQuestion === q;
                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              setActiveMobileQuestion(q);
                              setIsMobileGridOpen(false);
                            }}
                            className={`p-1.5 rounded-xl border text-center font-bold text-xs transition-all ${
                              ans ? 'bg-primary text-primary-ink border-primary' : 'bg-surfaceMuted/60 border-border text-mutedForeground'
                            } ${isActive ? 'ring-2 ring-emerald-400' : ''}`}
                          >
                            <span className="block text-[9px] opacity-75">C{q}</span>
                            <span>{ans || '-'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {p2Count > 0 && (
                  <div>
                    <span className="font-bold text-mutedForeground text-[11px] block mb-1.5">Phần II (Đúng/Sai)</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {Array.from({ length: p2Count }, (_, i) => i + 1).map((q) => {
                        const qIndex = p1Count + q;
                        const subGroup = answers?.part_2?.[q] || {};
                        const answeredCount = Object.keys(subGroup).length;
                        const isActive = activeMobileQuestion === qIndex;

                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              setActiveMobileQuestion(qIndex);
                              setIsMobileGridOpen(false);
                            }}
                            className={`p-1.5 rounded-xl border text-center font-bold text-xs transition-all ${
                              answeredCount === 4 ? 'bg-primary text-primary-ink border-primary' : answeredCount > 0 ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/45' : 'bg-surfaceMuted/60 border-border text-mutedForeground'
                            } ${isActive ? 'ring-2 ring-emerald-400' : ''}`}
                          >
                            <span className="block text-[9px] opacity-75">C{q}</span>
                            <span>{answeredCount}/4 ý</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {p3Count > 0 && (
                  <div>
                    <span className="font-bold text-mutedForeground text-[11px] block mb-1.5">Phần III (Trả lời ngắn)</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {Array.from({ length: p3Count }, (_, i) => i + 1).map((q) => {
                        const qIndex = p1Count + p2Count + q;
                        const val = answers?.part_3?.[q];
                        const isActive = activeMobileQuestion === qIndex;

                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              setActiveMobileQuestion(qIndex);
                              setIsMobileGridOpen(false);
                            }}
                            className={`p-1.5 rounded-xl border text-center font-bold text-xs truncate transition-all ${
                              val ? 'bg-primary text-primary-ink border-primary' : 'bg-surfaceMuted/60 border-border text-mutedForeground'
                            } ${isActive ? 'ring-2 ring-emerald-400' : ''}`}
                          >
                            <span className="block text-[9px] opacity-75">C{q}</span>
                            <span className="truncate">{val || '-'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* NÚT MỞ PHIẾU TRUYỀN THỐNG */}
              <div className="pt-2 border-t border-border/70 flex space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileGridOpen(false);
                    setIsMobileSheetOpen(true);
                  }}
                  className="flex-1 bg-surfaceMuted hover:bg-border text-foreground py-2.5 rounded-xl font-bold text-xs text-center"
                >
                  Xem toàn bộ phiếu cuộn dọc
                </button>
              </div>
            </div>
          </div>
        )}

        {/* KHUNG PHIẾU LÀM BÀI TRUYỀN THỐNG (DESKTOP HOẶC MODAL KHI NỘP XONG TRÊN MOBILE) */}
        <div 
          style={{ width: window.innerWidth >= 768 ? `${100 - splitRatio}%` : '100%' }} 
          className={`
            fixed md:relative bottom-0 left-0 right-0 z-50 md:z-20 bg-background overflow-y-auto transition-transform duration-300 ease-out shadow-2xl md:shadow-none
            ${isMobileSheetOpen ? 'translate-y-0 h-[85vh] md:h-full border-t-2 md:border-t-0 border-primary rounded-t-3xl md:rounded-none' : 'translate-y-full md:translate-y-0 h-0 md:h-full'}
            md:block px-3 pb-3 pt-0 md:p-6
          `}
        >
          <div className="md:hidden flex items-center justify-between -mx-3 px-4 py-3 border-b border-border mb-4 sticky top-0 bg-surface z-20">
            <div className="flex items-center space-x-2">
              <span className="font-heading font-bold text-sm text-foreground">Phiếu làm bài chi tiết</span>
              <span className="text-xs font-semibold text-mutedForeground tabular-nums">({answeredCount}/{totalQuestions} câu)</span>
            </div>
            <button
              onClick={() => setIsMobileSheetOpen(false)}
              className="flex items-center space-x-1 bg-border hover:bg-border text-mutedForeground px-3 py-1 rounded-full text-xs font-semibold"
            >
              <span>Thu gọn</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="max-w-2xl mx-auto space-y-5 pb-28">
            
            {/* DESKTOP QUESTION JUMP NAVIGATOR + LIVE PROGRESS BAR */}
            {totalQuestions > 0 && (
              <section className="hidden md:block bg-surface border border-border rounded-3xl p-4 shadow-card space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-heading font-bold text-foreground">
                    Bảng điều hướng câu hỏi
                  </span>
                  <span className="font-semibold text-mutedForeground tabular-nums">
                    Đã làm {answeredCount}/{totalQuestions} câu ({progressPercent}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-surfaceMuted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {questionItems.map((item) => {
                    const isCurrent = activeDesktopQuestion === item.globalIdx;
                    let pillCls = 'bg-surfaceMuted/60 text-mutedForeground border-border hover:border-primary';
                    if (isSubmitted && item.reviewCorrect !== null) {
                      pillCls = item.reviewCorrect
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/45'
                        : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/45';
                    } else if (item.status === 'answered') {
                      pillCls = 'bg-primary text-primary-ink border-primary';
                    } else if (item.status === 'partial') {
                      pillCls = 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/45';
                    }

                    return (
                      <button
                        key={item.globalIdx}
                        type="button"
                        onClick={() => jumpToQuestion(item)}
                        title={`${item.partTitle} · Câu ${item.subIndex}`}
                        className={`min-w-[34px] h-8 px-2 rounded-full border text-xs font-bold tabular-nums transition-all ${pillCls} ${
                          isCurrent ? 'ring-2 ring-accent/35' : ''
                        }`}
                      >
                        {item.globalIdx}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* THẺ ĐIỂM SAU NỘP */}
            {isSubmitted && (
              <div className="bg-surface border border-accent/35 rounded-3xl p-5 shadow-card text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-primary" />
                <h3 className="font-heading text-base font-bold text-primary">Bạn đã nộp bài thành công!</h3>
                <div className="mt-2 flex items-baseline justify-center space-x-1">
                  <span className="text-3xl md:text-4xl font-extrabold text-primary tabular-nums">{result ? result.score : '...'}</span>
                  <span className="text-xs md:text-sm font-semibold text-mutedForeground">/ 10.0 điểm</span>
                </div>
              </div>
            )}

            {/* PHẦN I */}
            {p1Count > 0 && (
              <section className="bg-surface border border-border rounded-3xl p-4 md:p-5 shadow-card">
                <div className="flex items-center justify-between border-b border-border/70 pb-3 mb-4">
                  <div>
                    <h2 className="font-heading font-bold text-sm text-foreground">Phần I. Trắc nghiệm 4 lựa chọn</h2>
                    <p className="text-[11px] text-mutedForeground/80">Chọn 1 phương án đúng</p>
                  </div>
                  <span className="text-xs bg-surfaceMuted text-mutedForeground px-3 py-1 rounded-full font-semibold">
                    {p1Count} câu
                  </span>
                </div>

                <div className="space-y-3">
                  {Array.from({ length: p1Count }, (_, i) => i + 1).map((qIdx) => {
                    const currentChoice = answers?.part_1?.[qIdx];
                    const qDetail = result?.score_details?.part_1?.[qIdx];
                    const correctKey = result?.answer_keys?.part_1?.[qIdx];

                    return (
                      <div key={qIdx} id={`exam-q-part_1-${qIdx}`} className="flex items-center justify-between py-2 border-b border-border/60 last:border-none">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs md:text-sm text-foreground w-16 tabular-nums">Câu {qIdx}:</span>
                          {isSubmitted && (
                            qDetail?.is_correct 
                              ? <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 text-xs font-bold"><CheckCircle2 className="w-4 h-4 mr-1" /> Đúng</span>
                              : <span className="inline-flex items-center text-rose-500 text-xs font-bold"><XCircle className="w-4 h-4 mr-1" /> Sai (ĐS: {correctKey || '--'})</span>
                          )}
                        </div>

                        <div className="flex space-x-2 md:space-x-3">
                          {['A', 'B', 'C', 'D'].map((opt) => {
                            const isSelected = currentChoice === opt;
                            const isKey = isSubmitted && correctKey === opt;
                            const isWrong = isSubmitted && isSelected && !qDetail?.is_correct;

                            let style = "border-border text-mutedForeground hover:border-accent/60 bg-surface active:scale-95";
                            if (isSelected) style = "bg-primary border-primary text-primary-ink font-bold shadow-sm";
                            if (isSubmitted) {
                              if (isKey) style = "bg-emerald-600 border-emerald-600 text-white font-bold ring-2 ring-emerald-200";
                              else if (isWrong) style = "bg-rose-500 border-rose-500 text-white font-bold";
                              else style = "border-border/70 text-mutedForeground/60 opacity-40 bg-surface";
                            }

                            return (
                              <button
                                key={opt}
                                disabled={isSubmitted}
                                onClick={() => {
                                  setActiveDesktopQuestion(qIdx);
                                  updateAnswer('part_1', qIdx, opt);
                                }}
                                className={`w-8 h-8 md:w-10 md:h-10 rounded-full border text-xs md:text-sm font-bold flex items-center justify-center transition-all ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* PHẦN II */}
            {p2Count > 0 && (
              <section className="bg-surface border border-border rounded-3xl p-4 md:p-5 shadow-card">
                <div className="flex items-center justify-between border-b border-border/70 pb-3 mb-4">
                  <div>
                    <h2 className="font-heading font-bold text-sm text-foreground">Phần II. Trắc nghiệm Đúng / Sai</h2>
                    <p className="text-[11px] text-mutedForeground/80">Chọn Đúng/Sai cho từng ý a, b, c, d</p>
                  </div>
                  <span className="text-xs bg-surfaceMuted text-mutedForeground px-3 py-1 rounded-full font-semibold">
                    {p2Count} câu
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {Array.from({ length: p2Count }, (_, i) => i + 1).map((qIdx) => (
                    <div key={qIdx} id={`exam-q-part_2-${qIdx}`} className="bg-surfaceMuted/60 p-3.5 md:p-5 rounded-2xl border border-border flex flex-col justify-between overflow-hidden">
                      <div className="flex justify-between items-center mb-3 pb-2 border-b border-border">
                        <span className="font-heading font-bold text-sm md:text-base text-foreground tabular-nums">Câu {qIdx}</span>
                        {isSubmitted ? (
                          <span className="text-xs font-bold text-primary">
                            +{result?.score_details?.part_2?.[qIdx]?.score || 0}đ ({result?.score_details?.part_2?.[qIdx]?.correct_count || 0}/4 ý đúng)
                          </span>
                        ) : (
                          <span className="text-[11px] text-mutedForeground/80 font-medium">4 ý a, b, c, d</span>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        {['a', 'b', 'c', 'd'].map((sub) => {
                          const val = answers?.part_2?.[qIdx]?.[sub];
                          const isCorrect = result?.score_details?.part_2?.[qIdx]?.details?.[sub];
                          const correctVal = result?.answer_keys?.part_2?.[qIdx]?.[sub];

                          return (
                            <div 
                              key={sub} 
                              className="flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-2xl bg-surface border border-border hover:border-accent/60 transition-all overflow-hidden"
                            >
                              <div className="flex items-center space-x-2 flex-wrap gap-y-1 min-w-0">
                                <span className="font-bold text-xs sm:text-sm text-foreground whitespace-nowrap flex-shrink-0">Ý {sub})</span>
                                {isSubmitted && (
                                  isCorrect ? (
                                    <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 text-xs font-bold whitespace-nowrap flex-shrink-0">
                                      <CheckCircle2 className="w-4 h-4 mr-1 flex-shrink-0" /> Đúng
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center text-rose-500 text-xs font-bold whitespace-nowrap flex-shrink-0">
                                      <XCircle className="w-4 h-4 mr-1 flex-shrink-0" /> Sai
                                    </span>
                                  )
                                )}

                                {isSubmitted && (
                                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 whitespace-nowrap flex-shrink-0">
                                    ĐS: {correctVal === true ? 'Đúng' : correctVal === false ? 'Sai' : '--'}
                                  </span>
                                )}
                              </div>

                              <div className="flex-shrink-0 ml-auto">
                                <div className="inline-flex rounded-full p-1 bg-surfaceMuted border border-border space-x-1">
                                  <button
                                    disabled={isSubmitted}
                                    onClick={() => {
                                      setActiveDesktopQuestion(p1Count + qIdx);
                                      updateAnswer('part_2', qIdx, true, sub);
                                    }}
                                    className={`min-w-[55px] sm:min-w-[65px] h-8 sm:h-9 text-xs sm:text-sm font-bold rounded-full transition-all active:scale-95 flex items-center justify-center space-x-1 whitespace-nowrap flex-shrink-0 ${
                                      val === true 
                                        ? (isSubmitted && !isCorrect ? 'bg-rose-500 text-white' : 'bg-primary text-primary-ink shadow-sm ring-2 ring-accent/35')
                                        : (isSubmitted && correctVal === true ? 'border-2 border-emerald-600 text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 font-bold' : 'text-mutedForeground hover:text-foreground hover:bg-surface')
                                    }`}
                                  >
                                    <span>Đúng</span>
                                  </button>
                                  <button
                                    disabled={isSubmitted}
                                    onClick={() => {
                                      setActiveDesktopQuestion(p1Count + qIdx);
                                      updateAnswer('part_2', qIdx, false, sub);
                                    }}
                                    className={`min-w-[55px] sm:min-w-[65px] h-8 sm:h-9 text-xs sm:text-sm font-bold rounded-full transition-all active:scale-95 flex items-center justify-center space-x-1 whitespace-nowrap flex-shrink-0 ${
                                      val === false 
                                        ? (isSubmitted && !isCorrect ? 'bg-rose-500 text-white' : 'bg-primary text-primary-ink shadow-sm ring-2 ring-accent/35')
                                        : (isSubmitted && correctVal === false ? 'border-2 border-rose-500 text-rose-600 dark:text-rose-400 bg-rose-500/12 font-bold' : 'text-mutedForeground hover:text-foreground hover:bg-surface')
                                    }`}
                                  >
                                    <span>Sai</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* PHẦN III */}
            {p3Count > 0 && (
              <section className="bg-surface border border-border rounded-3xl p-4 md:p-5 shadow-card">
                <div className="flex items-center justify-between border-b border-border/70 pb-3 mb-4">
                  <div>
                    <h2 className="font-heading font-bold text-sm text-foreground">Phần III. Trả lời ngắn</h2>
                    <p className="text-[11px] text-mutedForeground/80">Điền số hoặc số thập phân</p>
                  </div>
                  <span className="text-xs bg-surfaceMuted text-mutedForeground px-3 py-1 rounded-full font-semibold">
                    {p3Count} câu
                  </span>
                </div>

                <div className="space-y-3">
                  {Array.from({ length: p3Count }, (_, i) => i + 1).map((qIdx) => {
                    const val = answers?.part_3?.[qIdx] || '';
                    const qDetail = result?.score_details?.part_3?.[qIdx];
                    const correctKey = result?.answer_keys?.part_3?.[qIdx];

                    return (
                      <div key={qIdx} id={`exam-q-part_3-${qIdx}`} className="flex items-center justify-between py-2 border-b border-border/60 last:border-none">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs md:text-sm text-foreground w-16 tabular-nums">Câu {qIdx}:</span>
                          {isSubmitted && (
                            qDetail?.is_correct 
                              ? <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              : <XCircle className="w-4 h-4 text-rose-500" />
                          )}
                        </div>

                        <div className="flex items-center space-x-2 flex-1 max-w-[240px]">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              maxLength={4}
                              disabled={isSubmitted}
                              placeholder="Tối đa 4 ký tự"
                              value={val}
                              onFocus={() => setActiveDesktopQuestion(p1Count + p2Count + qIdx)}
                              onChange={(e) => updateAnswer('part_3', qIdx, e.target.value)}
                              className={`w-full text-xs md:text-sm px-3 py-2 rounded-2xl border font-mono text-center tracking-widest transition-all focus:outline-none ${
                                isSubmitted 
                                  ? (qDetail?.is_correct ? 'border-emerald-400 bg-emerald-500/12 font-bold' : 'border-rose-500/45 bg-rose-500/12')
                                  : 'border-border focus:border-primary bg-surface'
                              }`}
                            />
                            {!isSubmitted && (
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-mono text-mutedForeground/80 pointer-events-none">
                                {String(val).length}/4
                              </span>
                            )}
                          </div>
                          {isSubmitted && (
                            <span className="text-xs font-mono font-bold text-mutedForeground bg-surfaceMuted px-2.5 py-1 rounded-full whitespace-nowrap">
                              ĐS: {correctKey || '--'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {isSubmitted && result?.answer_keys?.solutions && Object.values(result.answer_keys.solutions).some(hasSolution) && (
              <section className="bg-surface border border-border rounded-3xl p-4 md:p-5 shadow-card">
                <h2 className="font-heading font-bold text-sm text-foreground mb-3">Lời giải chi tiết</h2>
                <div className="space-y-3">
                  {Object.entries(result.answer_keys.solutions).filter(([, v]) => hasSolution(v)).map(([k, v]) => {
                    const n = Number(k);
                    const label = n <= p1Count ? `Câu ${n} (Phần I)` : n <= p1Count + p2Count ? `Câu ${n - p1Count} (Phần II)` : `Câu ${n - p1Count - p2Count} (Phần III)`;
                    return <div key={k} className="border-b border-border/70 pb-3 last:border-none"><SolutionView solution={v} label={label} /></div>;
                  })}
                </div>
              </section>
            )}

          </div>
        </div>

      </div>

      {/* DIALOG XÁC NHẬN NỘP BÀI KÈM DANH SÁCH CÂU CHƯA LÀM */}
      <Dialog
        open={isSubmitConfirmOpen}
        onClose={() => !isSubmitting && setIsSubmitConfirmOpen(false)}
        size="sm"
        title="Xác nhận nộp bài"
        icon={<Send className="w-5 h-5" />}
        closeDisabled={isSubmitting}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsSubmitConfirmOpen(false)} disabled={isSubmitting}>
              Kiểm tra lại
            </Button>
            <Button
              onClick={async () => {
                setIsSubmitConfirmOpen(false);
                await handleFinalSubmit();
              }}
              loading={isSubmitting}
            >
              Nộp bài ngay
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-mutedForeground">
          {unansweredQuestions.length === 0 ? (
            <p className="text-mutedForeground font-medium">
              Bạn đã hoàn thành đầy đủ <b className="text-foreground">{totalQuestions}/{totalQuestions}</b> câu hỏi. Xác nhận nộp bài để chấm điểm ngay?
            </p>
          ) : (
            <>
              <p className="text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/35 rounded-2xl px-3.5 py-2.5 text-xs font-medium">
                Còn <b>{unansweredQuestions.length}/{totalQuestions}</b> câu chưa hoàn thành. Bấm vào số câu bên dưới để quay lại làm nốt:
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pt-1">
                {unansweredQuestions.map((item) => (
                  <button
                    key={item.globalIdx}
                    type="button"
                    onClick={() => {
                      setIsSubmitConfirmOpen(false);
                      jumpToQuestion(item);
                    }}
                    className="px-3 py-1 rounded-full bg-surfaceMuted hover:bg-primary-light hover:text-primary border border-border text-xs font-semibold tabular-nums transition-colors"
                  >
                    Câu {item.globalIdx}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </Dialog>

      {/* DIALOG XÁC NHẬN RỜI PHÒNG THI */}
      <ConfirmDialog
        open={isExitConfirmOpen}
        onClose={() => setIsExitConfirmOpen(false)}
        onConfirm={async () => {
          setIsExitConfirmOpen(false);
          await handleFinalSubmit();
          onExit();
        }}
        tone="danger"
        title="Rời phòng thi?"
        confirmText="Thu bài & Thoát"
        cancelText="Ở lại làm tiếp"
        description="Hệ thống sẽ tự động thu bài và chấm điểm những câu bạn đã làm trước khi thoát."
      />
    </div>
  );
};
