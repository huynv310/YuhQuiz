import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, BookOpen, LogIn, BarChart3, Users, ChevronRight, ListChecks, ToggleRight, Type, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { ExamRoomMock, AnalyticsMock, PracticeMock } from './LandingMocks';
import { useConsent } from '../components/ConsentProvider';

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface LandingPageProps {
  onTeacherLogin: () => void;
  onStudentLogin: () => void;
  onGuestExam?: (examId: string) => void;
  currentUser?: any;
  userProfile?: any;
  onEnterDashboard?: () => void;
}

const FORMATS = [
  { no: 'I', icon: <ListChecks className="w-6 h-6" />, title: 'Trắc nghiệm nhiều lựa chọn', desc: 'Chọn một trong bốn đáp án A, B, C, D.', tone: 'bg-blue-100 text-blue-600' },
  { no: 'II', icon: <ToggleRight className="w-6 h-6" />, title: 'Đúng / Sai', desc: 'Mỗi câu có bốn ý a, b, c, d, điểm tính theo số ý đúng.', tone: 'bg-emerald-100 text-emerald-600' },
  { no: 'III', icon: <Type className="w-6 h-6" />, title: 'Trả lời ngắn', desc: 'Điền đáp án là số, nhận cả dạng 1,5 lẫn 1.5.', tone: 'bg-violet-100 text-violet-600' },
];

const STEPS = [
  { title: 'Phòng thi gọn gàng', desc: 'Đề bên trái, phiếu trả lời bên phải. Bài được lưu liên tục, mất mạng vẫn không mất bài.' },
  { title: 'Chấm và phân tích tự động', desc: 'Giáo viên xem phổ điểm, tỉ lệ đúng từng câu, chấm lại khi sửa đáp án.' },
  { title: 'Luyện tập theo chủ đề', desc: 'Học sinh lọc câu hỏi theo môn, khối, hashtag và xem lời giải ngay.' },
];

// ─── MAIN LANDING PAGE ───
export default function LandingPage({
  onTeacherLogin,
  onStudentLogin,
  currentUser,
  userProfile,
  onEnterDashboard,
}: LandingPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isCoreDeclined, needsPrompt, openPreferences } = useConsent();

  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Cuộn: hiện dần các khối bên dưới (không ẩn nội dung Hero above-the-fold)
      gsap.utils.toArray<HTMLElement>('.lp-reveal').forEach((el) => {
        gsap.from(el, { opacity: 0, y: 24, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
      });
      gsap.from('.lp-format', {
        opacity: 0, y: 24, stagger: 0.1, duration: 0.6, ease: 'power2.out',
        scrollTrigger: { trigger: '.lp-formats', start: 'top 85%' },
      });
    });

    // Trình diễn giao diện: ghim màn hình, cuộn để chuyển cảnh (chỉ trên desktop)
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const shots = gsap.utils.toArray<HTMLElement>('.lp-shot');
      const steps = gsap.utils.toArray<HTMLElement>('.lp-step');
      gsap.set('.lp-stage', { height: 480 });
      gsap.set(shots, { position: 'absolute', inset: 0, opacity: (i: number) => (i === 0 ? 1 : 0), y: (i: number) => (i === 0 ? 0 : 70), scale: (i: number) => (i === 0 ? 1 : 0.95) });
      gsap.set(steps, { opacity: (i: number) => (i === 0 ? 1 : 0.35) });

      const curve = document.querySelector<SVGPathElement>('.mk-curve');
      if (curve) {
        const len = curve.getTotalLength();
        gsap.set(curve, { strokeDasharray: len, strokeDashoffset: len });
      }
      gsap.set('.mk-bar', { scaleX: 0, transformOrigin: 'left center' });

      gsap.timeline({
        defaults: { ease: 'power2.inOut', duration: 1 },
        scrollTrigger: { trigger: '.lp-show-pin', start: 'top top', end: '+=2600', pin: true, scrub: 0.6, anticipatePin: 1 },
      })
        .to({}, { duration: 0.6 })
        .to(shots[0], { opacity: 0, y: -60, scale: 0.95 }, '>')
        .to(steps[0], { opacity: 0.35 }, '<')
        .to(shots[1], { opacity: 1, y: 0, scale: 1 }, '<0.2')
        .to(steps[1], { opacity: 1 }, '<')
        .to('.mk-curve', { strokeDashoffset: 0, duration: 1.2 }, '<0.3')
        .to('.mk-bar', { scaleX: 1, stagger: 0.12, duration: 0.6 }, '<0.2')
        .to({}, { duration: 0.6 })
        .to(shots[1], { opacity: 0, y: -60, scale: 0.95 }, '>')
        .to(steps[1], { opacity: 0.35 }, '<')
        .to(shots[2], { opacity: 1, y: 0, scale: 1 }, '<0.2')
        .to(steps[2], { opacity: 1 }, '<')
        .to({}, { duration: 0.6 });
    });

    return () => mm.revert();
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="relative min-h-screen overflow-x-clip font-sans text-slate-900 selection:bg-blue-200">

      {/* ── NAVBAR ── */}
      <nav className="glass-bar sticky top-0 z-30">
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 max-w-7xl mx-auto w-full">
          <button onClick={() => window.location.reload()} aria-label="YuhQuiz" className="flex items-center space-x-2.5 hover:opacity-80 transition-opacity">
            <LogoMark className="w-10 h-10 drop-shadow-md" />
            <span className="font-heading font-extrabold text-xl tracking-tight text-slate-800">YuhQuiz</span>
          </button>

          <div className="flex items-center space-x-2 sm:space-x-4">
            {currentUser && userProfile && !isCoreDeclined ? (
              <button onClick={onEnterDashboard} className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-md transition-all active:scale-95">
                <BarChart3 className="w-4 h-4" />
                <span>{userProfile.role === 'teacher' ? 'Không gian Giáo viên' : 'Cổng Học sinh'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onTeacherLogin}
                  disabled={isCoreDeclined}
                  title={isCoreDeclined ? 'Cần chấp thuận Cookie phiên bắt buộc để đăng nhập' : undefined}
                  className="hidden sm:block font-bold text-sm text-slate-500 hover:text-slate-900 transition-colors px-3 py-2 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Dành cho Giáo viên
                </button>
                <button
                  type="button"
                  onClick={onStudentLogin}
                  disabled={isCoreDeclined}
                  data-testid="landing-login-btn"
                  title={isCoreDeclined ? 'Cần chấp thuận Cookie phiên bắt buộc để đăng nhập' : undefined}
                  className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-5 sm:px-6 py-2.5 rounded-full font-bold text-sm shadow-md transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {isCoreDeclined && (
        <div
          role="alert"
          data-testid="guest-readonly-notice"
          className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3"
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <b>Đang ở chế độ Chỉ xem (Guest / Read-only):</b> Bạn đã từ chối Điều khoản cốt lõi và Cookie phiên
                bắt buộc. Các tính năng cần lưu dữ liệu định danh (Đăng ký, Đăng nhập, Vào phòng thi và Nộp bài) đang
                tạm khóa vì lý do kỹ thuật và bảo mật phiên.
              </div>
            </div>
            <button
              type="button"
              onClick={() => openPreferences()}
              data-testid="reopen-consent-btn"
              className="btn btn-secondary btn-sm shrink-0 self-start sm:self-center border-amber-300 text-amber-950 hover:bg-amber-100"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Mở lại cài đặt chấp thuận</span>
            </button>
          </div>
        </div>
      )}

      {/* ── HERO (Calm Exam Paper: nền sạch, không blob/gradient text cắt dấu tiếng Việt) ── */}
      <header className="lp-hero relative bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center space-x-2 bg-slate-100 text-slate-700 px-3.5 py-1.5 rounded-full font-medium text-xs sm:text-sm mb-6 border border-slate-200">
              <span className="inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              <span>Cấu trúc đề thi BGD, chương trình GDPT 2018</span>
            </div>

            <h1 className="font-heading font-bold text-4xl sm:text-5xl xl:text-6xl leading-[1.15] tracking-tight text-slate-900 mb-5">
              Khảo thí an toàn, tiện lợi,{' '}
              <span className="text-primary">không chi phí.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-xl mb-8 leading-relaxed">
              Giáo viên tạo đề và giao bài theo lớp hoặc toàn trường, học sinh làm bài và luyện tập trên cùng một nền tảng.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={onTeacherLogin}
                disabled={isCoreDeclined}
                data-testid="landing-teacher-btn"
                className="btn btn-primary btn-lg justify-center"
              >
                <Users className="w-5 h-5" />
                <span>Dành cho Giáo viên</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStudentLogin}
                disabled={isCoreDeclined}
                data-testid="landing-student-btn"
                className="btn btn-secondary btn-lg justify-center"
              >
                <BookOpen className="w-5 h-5 text-primary" />
                <span>Khu vực Học sinh</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-3 shadow-card">
              <ExamRoomMock />
            </div>
          </div>
        </div>
      </header>

      {/* ── CẤU TRÚC ĐỀ THI ── */}
      <section className="max-w-7xl mx-auto px-5 sm:px-6 py-20">
        <div className="lp-reveal text-center mb-12">
          <h2 className="font-heading font-extrabold text-3xl md:text-4xl mb-3">Đúng cấu trúc đề thi của Bộ GD&ĐT</h2>
          <p className="text-slate-500 text-lg">Ba phần thi theo chương trình GDPT 2018.</p>
        </div>
        <div className="lp-formats grid grid-cols-1 md:grid-cols-3 gap-6">
          {FORMATS.map((f) => (
            <div key={f.no} className="lp-format card relative p-7 overflow-hidden">
              <span className="absolute top-3 right-5 font-heading font-black text-7xl leading-none text-slate-100 select-none">{f.no}</span>
              <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${f.tone}`}>{f.icon}</div>
              <h3 className="relative font-heading font-bold text-xl mb-2">Phần {f.no}: {f.title}</h3>
              <p className="relative text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── TRÌNH DIỄN GIAO DIỆN ── */}
      <section className="lp-show">
        <div className="lp-show-pin max-w-7xl mx-auto px-5 sm:px-6 py-20 lg:py-0 lg:h-screen lg:flex lg:items-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 w-full items-center">
            <div className="lg:col-span-4">
              <h2 className="font-heading font-extrabold text-3xl md:text-4xl mb-8 leading-tight">Xem YuhQuiz hoạt động</h2>
              <ol className="space-y-6">
                {STEPS.map((st, i) => (
                  <li key={st.title} className="lp-step flex gap-4">
                    <span className="w-9 h-9 shrink-0 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center">{i + 1}</span>
                    <div>
                      <h3 className="font-heading font-bold text-lg">{st.title}</h3>
                      <p className="text-slate-600 text-sm leading-relaxed">{st.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="lp-stage lg:col-span-8 relative space-y-8 lg:space-y-0">
              <div className="lp-shot"><ExamRoomMock /></div>
              <div className="lp-shot"><AnalyticsMock /></div>
              <div className="lp-shot"><PracticeMock /></div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative bg-slate-900 py-20 px-5 text-center border-t border-slate-800">
        <div className="relative lp-reveal">
          <LogoMark className="w-12 h-12 mx-auto mb-5" />
          <h2 className="font-heading font-bold text-3xl md:text-4xl text-white mb-3">Bắt đầu với YuhQuiz</h2>
          <p className="text-slate-400 text-base max-w-xl mx-auto mb-8">Miễn phí cho giáo viên và học sinh.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={onTeacherLogin}
              disabled={isCoreDeclined}
              className="bg-white hover:bg-slate-100 text-slate-900 px-8 py-3.5 rounded-full font-semibold text-base transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Dành cho Giáo viên
            </button>
            <button
              type="button"
              onClick={onStudentLogin}
              disabled={isCoreDeclined}
              className="border border-slate-600 hover:bg-slate-800 text-white px-8 py-3.5 rounded-full font-semibold text-base transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Khu vực Học sinh
            </button>
          </div>
        </div>
      </section>

      <footer className={`bg-slate-950 py-8 px-6 text-sm text-slate-400 ${needsPrompt ? 'pb-36' : ''}`}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="font-medium text-slate-500">© YuhQuiz — Nền tảng Khảo thí &amp; Luyện thi THPT QG</span>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm">
            <Link to="/legal/terms" className="hover:text-white transition-colors">
              Điều khoản sử dụng
            </Link>
            <Link to="/legal/privacy" className="hover:text-white transition-colors">
              Bảo vệ dữ liệu cá nhân
            </Link>
            <Link to="/legal/cookies" className="hover:text-white transition-colors">
              Chính sách Cookie
            </Link>
            <button
              type="button"
              onClick={() => openPreferences()}
              data-testid="footer-consent-settings"
              className="inline-flex items-center gap-1.5 text-blue-400 hover:text-blue-300 font-semibold transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Cài đặt Cookie &amp; Quyền riêng tư</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
