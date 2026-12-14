import React, { useState, useEffect, lazy, Suspense, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { bootSession, signOutEverywhere } from './lib/session';
import { readPendingExam, clearPendingExam, PENDING_EXAM_KEY } from './lib/examId';
import LandingPage from './pages/LandingPage';
import { LogoMark } from './components/Logo';
import { AmbientBackground } from './components/AmbientBackground';
import { ConsentProvider, useConsent } from './components/ConsentProvider';
import { ConsentBanner } from './components/ConsentBanner';
import { ConsentPreferenceModal } from './components/ConsentPreferenceModal';
import { isCoreDeclined as checkCoreDeclined } from './lib/consent';

const LegalPages = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.LegalPages })));

const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const CompleteProfileModal = lazy(() =>
  import('./components/CompleteProfileModal').then((m) => ({ default: m.CompleteProfileModal }))
);
const TeacherDashboard = lazy(() =>
  import('./components/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const StudentPortal = lazy(() =>
  import('./components/StudentPortal').then((m) => ({ default: m.StudentPortal }))
);
const StudentExamRoom = lazy(() =>
  import('./components/StudentExamRoom').then((m) => ({ default: m.StudentExamRoom }))
);
const ExamPrepScreen = lazy(() =>
  import('./components/StudentPortal/ExamPrepScreen').then((m) => ({ default: m.ExamPrepScreen }))
);

function PageLoading({ text = 'Đang tải...' }: { text?: string }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center space-y-3">
        <LogoMark className="w-10 h-10" />
        <p className="text-mutedForeground text-sm font-medium">{text}</p>
      </div>
    </div>
  );
}

interface ActiveExamSession {
  examId: string;
  studentName: string;
  className: string;
  school: string;
  reviewSubmissionId?: string;
}

function ExamPrepRoute({
  currentUser,
  userProfile,
  onBack,
  onStart,
}: {
  currentUser: any;
  userProfile: any;
  onBack: () => void;
  onStart: (examId: string, className: string, fresh?: boolean) => void;
}) {
  const { examId } = useParams<{ examId: string }>();
  if (!examId) return <Navigate to="/student/exams" replace />;
  return (
    <Suspense fallback={<PageLoading />}>
      <ExamPrepScreen
        examKey={examId}
        currentUser={currentUser}
        profile={userProfile}
        onBack={onBack}
        onStart={onStart}
      />
    </Suspense>
  );
}

function ExamRoomRoute({
  activeExam,
  currentUser,
  onExit,
}: {
  activeExam: ActiveExamSession | null;
  currentUser: any;
  onExit: () => void;
}) {
  const { examId } = useParams<{ examId: string }>();
  if (!activeExam || (examId && activeExam.examId !== examId)) {
    return <Navigate to={examId ? `/exam/${encodeURIComponent(examId)}/prep` : '/student/exams'} replace />;
  }
  return (
    <Suspense fallback={<PageLoading />}>
      <StudentExamRoom
        examId={activeExam.examId}
        studentName={activeExam.studentName}
        className={activeExam.className}
        reviewSubmissionId={activeExam.reviewSubmissionId}
        currentUser={currentUser}
        onExit={onExit}
      />
    </Suspense>
  );
}

export default function App() {
  const navigate = useNavigate();
  const [resetSignal, setResetSignal] = useState(0);

  const handleCoreDeclined = async () => {
    await signOutEverywhere().catch(() => undefined);
    setResetSignal((n) => n + 1);
    navigate('/', { replace: true });
  };

  return (
    <ConsentProvider onCoreDeclined={handleCoreDeclined}>
      <AmbientBackground />
      <AppContent resetSignal={resetSignal} />
      <ConsentBanner />
      <ConsentPreferenceModal />
    </ConsentProvider>
  );
}

function AppContent({ resetSignal }: { resetSignal: number }) {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location.pathname);
  locationRef.current = location.pathname;
  const { isCoreDeclined, needsPrompt, openPreferences } = useConsent();

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showCompleteProfile, setShowCompleteProfile] = useState(false);
  const [authRole, setAuthRole] = useState<'teacher' | 'student'>('student');
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    const p = location.pathname;
    let mode = 'landing';
    if (p.startsWith('/teacher')) mode = 'teacher';
    else if (p.startsWith('/student')) mode = 'student_portal';
    else if (p.includes('/room')) mode = 'exam_room';
    else if (p.startsWith('/exam/')) mode = 'exam_prep';
    document.documentElement.dataset.mode = mode;
  }, [location.pathname]);

  const routeAfterLogin = (profile: any, preserveExistingRoute = false) => {
    const pending = readPendingExam();
    if (pending && profile?.role !== 'teacher') {
      navigate(`/exam/${encodeURIComponent(pending)}/prep`, { replace: true });
      return;
    }
    if (pending) clearPendingExam();

    const cur = locationRef.current;
    if (preserveExistingRoute && cur !== '/' && !cur.startsWith('/auth')) {
      if (cur.startsWith('/teacher') && profile?.role !== 'teacher') {
        navigate('/student/exams', { replace: true });
      }
      return;
    }

    navigate(profile?.role === 'teacher' ? '/teacher/exams' : '/student/exams', { replace: true });
  };

  const loadProfile = async (user: any, preserveRoute = false) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile) {
      setShowCompleteProfile(true);
      return;
    }

    setUserProfile(profile);
    routeAfterLogin(profile, preserveRoute);
  };

  useEffect(() => {
    if (resetSignal > 0) {
      setCurrentUser(null);
      setUserProfile(null);
      setActiveExam(null);
      setIsAuthModalOpen(false);
      setShowCompleteProfile(false);
    }
  }, [resetSignal]);

  useEffect(() => {
    if (checkCoreDeclined()) {
      setIsLoadingAuth(false);
      return;
    }

    bootSession()
      .catch(() => undefined)
      .then(() => supabase.auth.getSession())
      .then(async ({ data: { session } }) => {
        if (session?.user) {
          setCurrentUser(session.user);
          await loadProfile(session.user, true);
        } else {
          const examPathMatch = locationRef.current.match(/^\/exam\/([^/]+)\/prep/);
          if (examPathMatch?.[1]) {
            try {
              sessionStorage.setItem(PENDING_EXAM_KEY, decodeURIComponent(examPathMatch[1]));
            } catch {
              /* noop */
            }
          }
          if (readPendingExam() && !checkCoreDeclined()) {
            setAuthRole('student');
            setIsAuthModalOpen(true);
          }
        }
        setIsLoadingAuth(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        setCurrentUser(session.user);
        await loadProfile(session.user, true);
      } else if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        setUserProfile(null);
        setActiveExam(null);
        navigate('/', { replace: true });
      } else if (event === 'USER_UPDATED' && session?.user) {
        setCurrentUser(session.user);
        await loadProfile(session.user, true);
      }
    });

    return () => subscription.unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    await signOutEverywhere();
    setCurrentUser(null);
    setUserProfile(null);
    setActiveExam(null);
    navigate('/', { replace: true });
  };

  const openPrep = (examId: string) => {
    navigate(`/exam/${encodeURIComponent(examId)}/prep`);
  };

  const handleStartExam = (
    examId: string,
    studentName: string,
    className: string,
    school: string,
    fresh = false
  ) => {
    if (fresh) {
      try {
        const key = `session_${String(examId).trim()}_${String(studentName || 'HocSinh').trim()}_${String(className || '12A').trim()}`;
        const old = localStorage.getItem(key);
        if (old) {
          localStorage.removeItem(`draft_${examId}_${old}`);
          localStorage.removeItem(`start_time_${examId}_${old}`);
        }
        localStorage.removeItem(key);
      } catch {
        /* noop */
      }
    }
    setActiveExam({ examId, studentName, className, school });
    navigate(`/exam/${encodeURIComponent(examId)}/room`);
  };

  const handleReviewExam = (
    examId: string,
    studentName: string,
    className: string,
    school: string,
    submissionId?: string
  ) => {
    setActiveExam({ examId, studentName, className, school, reviewSubmissionId: submissionId || 'latest' });
    navigate(`/exam/${encodeURIComponent(examId)}/room`);
  };

  if (isLoadingAuth) {
    return <PageLoading text="Đang khởi động..." />;
  }

  const openAuthOrConsentGate = (role: 'teacher' | 'student') => {
    if (isCoreDeclined) {
      openPreferences(
        'Bạn đang ở chế độ Chỉ xem (Guest / Read-only) vì đã từ chối Điều khoản cốt lõi và Cookie phiên bắt buộc. Hãy chấp nhận nhóm Bắt buộc để mở khóa đăng nhập và làm bài.',
      );
      return;
    }
    if (needsPrompt) {
      openPreferences(
        'Vui lòng chọn mức chấp thuận Cookie & Điều khoản sử dụng (ít nhất nhóm Bắt buộc) trước khi đăng nhập hoặc tạo tài khoản.',
      );
      return;
    }
    setAuthRole(role);
    setIsAuthModalOpen(true);
  };

  const landingElement = (
    <div className="relative">
      <LandingPage
        onTeacherLogin={() => openAuthOrConsentGate('teacher')}
        onStudentLogin={() => openAuthOrConsentGate('student')}
        onGuestExam={(examId) => {
          if (isCoreDeclined || needsPrompt) {
            openAuthOrConsentGate('student');
            return;
          }
          if (currentUser) openPrep(examId);
          else {
            try {
              sessionStorage.setItem(PENDING_EXAM_KEY, examId);
            } catch {
              /* noop */
            }
            setAuthRole('student');
            setIsAuthModalOpen(true);
          }
        }}
        currentUser={currentUser}
        userProfile={userProfile}
        onEnterDashboard={() => {
          navigate(userProfile?.role === 'teacher' ? '/teacher/exams' : '/student/exams');
        }}
      />

      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            onClose={() => setIsAuthModalOpen(false)}
            initialRole={authRole}
            onSuccess={(profile) => {
              setUserProfile(profile);
              setIsAuthModalOpen(false);
              routeAfterLogin(profile, false);
            }}
          />
        </Suspense>
      )}

      {showCompleteProfile && currentUser && (
        <Suspense fallback={null}>
          <CompleteProfileModal
            user={currentUser}
            onSuccess={(profile) => {
              setUserProfile(profile);
              setShowCompleteProfile(false);
              routeAfterLogin(profile, false);
            }}
          />
        </Suspense>
      )}
    </div>
  );

  return (
    <Routes>
      <Route path="/" element={landingElement} />
      <Route path="/legal" element={<Navigate to="/legal/privacy" replace />} />
      <Route
        path="/legal/:doc"
        element={
          <Suspense fallback={<PageLoading />}>
            <LegalPages />
          </Suspense>
        }
      />

      <Route
        path="/exam/:examId/prep"
        element={
          currentUser && !isCoreDeclined ? (
            <ExamPrepRoute
              currentUser={currentUser}
              userProfile={userProfile}
              onBack={() => {
                clearPendingExam();
                navigate('/student/exams');
              }}
              onStart={(examId, className, fresh) => {
                clearPendingExam();
                handleStartExam(
                  examId,
                  userProfile?.full_name || currentUser.email?.split('@')[0] || 'Học sinh',
                  className,
                  userProfile?.school || 'THPT',
                  fresh
                );
              }}
            />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route
        path="/exam/:examId/room"
        element={
          !isCoreDeclined ? (
            <ExamRoomRoute
              activeExam={activeExam}
              currentUser={currentUser}
              onExit={() => {
                setActiveExam(null);
                navigate(currentUser ? '/student/exams' : '/');
              }}
            />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route
        path="/teacher/*"
        element={
          currentUser && userProfile?.role === 'teacher' && !isCoreDeclined ? (
            <Suspense fallback={<PageLoading />}>
              <TeacherDashboard
                currentUser={currentUser}
                profile={userProfile}
                onProfileUpdated={setUserProfile}
                onLogout={handleLogout}
                onBackToHome={() => navigate('/')}
                onPreviewExam={(examId: string) => {
                  handleStartExam(
                    examId,
                    userProfile.full_name || 'Preview',
                    'GV',
                    userProfile.school || ''
                  );
                }}
                onSwitchToStudentView={() => navigate('/student/exams')}
              />
            </Suspense>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route
        path="/student/*"
        element={
          currentUser && !isCoreDeclined ? (
            <Suspense fallback={<PageLoading />}>
              <StudentPortal
                currentUser={currentUser}
                profile={userProfile}
                onProfileUpdated={setUserProfile}
                onStartExam={(examId) => openPrep(examId)}
                onReviewExam={handleReviewExam}
                onLogout={handleLogout}
                onBackToHome={() => navigate('/')}
                onSwitchToTeacher={
                  userProfile?.role === 'teacher' ? () => navigate('/teacher/exams') : undefined
                }
              />
            </Suspense>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
