import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BookOpen,
  LogIn,
  BarChart3,
  Users,
  ChevronRight,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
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
  {
    no: 'I',
    tag: 'Phần I',
    title: 'Trắc nghiệm nhiều lựa chọn',
    desc: 'Chọn một đáp án đúng trong bốn phương án A, B, C, D với phiếu tô tròn tự động lưu theo từng giây.',
  },
  {
    no: 'II',
    tag: 'Phần II',
    title: 'Đúng / Sai bốn ý',
    desc: 'Mỗi câu gồm bốn mệnh đề a, b, c, d tách biệt, tự động quy đổi điểm lũy tiến theo chuẩn Bộ GD&ĐT.',
  },
  {
    no: 'III',
    tag: 'Phần III',
    title: 'Trả lời ngắn',
    desc: 'Nhập trực tiếp giá trị số, bộ chấm thông minh chấp nhận cả dấu phẩy (1,5) lẫn dấu chấm thập phân (1.5).',
  },
];

const STEPS = [
  {
    no: '01',
    title: 'Phòng thi gọn gàng',
    desc: 'Đề PDF bên trái, phiếu trả lời bên phải. Bài làm được đồng bộ liên tục, mất kết nối vẫn giữ nguyên đáp án.',
  },
  {
    no: '02',
    title: 'Chấm và phân tích tự động',
    desc: 'Giáo viên xem phổ điểm, tỉ lệ đúng từng câu (Pᵢ) và chấm lại toàn lớp tức thì khi cập nhật đáp án.',
  },
  {
    no: '03',
    title: 'Luyện tập theo chủ đề',
    desc: 'Học sinh lọc câu hỏi theo môn học, khối lớp, hashtag trọng tâm và đối chiếu lời giải ngay sau khi chọn.',
  },
];

const FormatVignette: React.FC<{ no: string }> = ({ no }) => {
  if (no === 'I') {
    return (
      <div className="w-full min-h-[136px] rounded-[20px] bg-[#092F35] border border-[#2F5F5E]/70 p-4 flex flex-col justify-between gap-3 overflow-hidden relative">
        <span className="text-[11px] font-semibold text-[#C6D5D4] truncate whitespace-nowrap">
          Câu 12 · Hàm số
        </span>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {['A', 'B', 'C', 'D'].map((opt) => {
            const active = opt === 'B';
            return (
              <div
                key={opt}
                className={`h-10 rounded-2xl flex items-center justify-center font-heading font-bold text-sm border transition-colors ${
                  active
                    ? 'bg-[#2AC8BB] border-[#2AC8BB] text-[#072729]'
                    : 'bg-[#173B3D] border-[#2F5F5E] text-[#F3EEE6]'
                }`}
              >
                {opt}
              </div>
            );
          })}
        </div>
        <div className="h-1.5 w-2/3 rounded-full bg-[#245756]">
          <div className="h-full w-3/4 rounded-full bg-[#2AC8BB]" />
        </div>
      </div>
    );
  }

  if (no === 'II') {
    return (
      <div className="w-full min-h-[136px] rounded-[20px] bg-[#092F35] border border-[#2F5F5E]/70 p-4 flex flex-col justify-center gap-2 overflow-hidden">
        {[
          { key: 'a', isTrue: true },
          { key: 'b', isTrue: false },
          { key: 'c', isTrue: true },
        ].map((row) => (
          <div
            key={row.key}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#173B3D] border border-[#2F5F5E]"
          >
            <span className="text-xs font-bold text-[#F3EEE6] shrink-0 whitespace-nowrap">Ý {row.key})</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                  row.isTrue ? 'bg-[#2AC8BB] text-[#072729]' : 'bg-[#151E1D]/60 text-[#93A9A8]'
                }`}
              >
                Đúng
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                  !row.isTrue ? 'bg-[#EF8585] text-[#2A0E0E]' : 'bg-[#151E1D]/60 text-[#93A9A8]'
                }`}
              >
                Sai
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="w-full min-h-[136px] rounded-[20px] bg-[#092F35] border border-[#2F5F5E]/70 p-4 flex flex-col justify-between gap-3 overflow-hidden">
      <span className="text-[11px] font-semibold text-[#C6D5D4] truncate whitespace-nowrap">
        Đáp án dạng số
      </span>
      <div className="rounded-2xl bg-[#173B3D] border border-[#2AC8BB]/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <span className="font-mono text-lg sm:text-xl font-bold tracking-wider text-[#F3EEE6] tabular-nums whitespace-nowrap">
          -1,5
        </span>
        <span className="text-[11px] font-semibold text-[#2AC8BB] whitespace-nowrap shrink-0">= -1.5 ✓</span>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-[#93A9A8] min-w-0">
        <span className="w-2 h-2 rounded-full bg-[#F6AD29] shrink-0" />
        <span className="truncate whitespace-nowrap">Nhận cả dấu phẩy và dấu chấm</span>
      </div>
    </div>
  );
};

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

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.lp-reveal').forEach((el) => {
          gsap.from(el, {
            opacity: 0,
            y: 22,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 90%' },
          });
        });
        gsap.from('.lp-format', {
          opacity: 0,
          y: 22,
          stagger: 0.1,
          duration: 0.55,
          ease: 'power2.out',
          scrollTrigger: { trigger: '.lp-formats', start: 'top 86%' },
        });
      });

      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const shots = gsap.utils.toArray<HTMLElement>('.lp-shot');
        const steps = gsap.utils.toArray<HTMLElement>('.lp-step');
        gsap.set('.lp-stage', { height: 480 });
        gsap.set(shots, {
          position: 'absolute',
          inset: 0,
          opacity: (i: number) => (i === 0 ? 1 : 0),
          y: (i: number) => (i === 0 ? 0 : 70),
          scale: (i: number) => (i === 0 ? 1 : 0.95),
        });
        gsap.set(steps, { opacity: (i: number) => (i === 0 ? 1 : 0.42) });

        const curve = document.querySelector<SVGPathElement>('.mk-curve');
        if (curve) {
          const len = curve.getTotalLength();
          gsap.set(curve, { strokeDasharray: len, strokeDashoffset: len });
        }
        gsap.set('.mk-bar', { scaleX: 0, transformOrigin: 'left center' });

        gsap
          .timeline({
            defaults: { ease: 'power2.inOut', duration: 1 },
            scrollTrigger: {
              trigger: '.lp-show-pin',
              start: 'top top',
              end: '+=2600',
              pin: true,
              scrub: 0.6,
              anticipatePin: 1,
            },
          })
          .to({}, { duration: 0.6 })
          .to(shots[0], { opacity: 0, y: -60, scale: 0.95 }, '>')
          .to(steps[0], { opacity: 0.42 }, '<')
          .to(shots[1], { opacity: 1, y: 0, scale: 1 }, '<0.2')
          .to(steps[1], { opacity: 1 }, '<')
          .to('.mk-curve', { strokeDashoffset: 0, duration: 1.2 }, '<0.3')
          .to('.mk-bar', { scaleX: 1, stagger: 0.12, duration: 0.6 }, '<0.2')
          .to({}, { duration: 0.6 })
          .to(shots[1], { opacity: 0, y: -60, scale: 0.95 }, '>')
          .to(steps[1], { opacity: 0.42 }, '<')
          .to(shots[2], { opacity: 1, y: 0, scale: 1 }, '<0.2')
          .to(steps[2], { opacity: 1 }, '<')
          .to({}, { duration: 0.6 });
      });

      return () => mm.revert();
    },
    { scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen overflow-x-clip font-sans text-foreground selection:bg-accent/30"
    >
      {/* ── STICKY FROSTED NAVBAR (gọn 1 hàng trên mọi màn hình) ── */}
      <nav className="glass-bar sticky top-0 z-30">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 max-w-[1360px] mx-auto w-full gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label="YuhQuiz"
            className="flex items-center gap-2.5 hover:opacity-85 transition-opacity shrink-0"
          >
            <LogoMark className="w-9 h-9 sm:w-10 sm:h-10" />
            <div className="text-left leading-none">
              <span className="font-heading font-extrabold text-xl tracking-[-0.025em] text-foreground block">
                YuhQuiz<span className="text-coral">.</span>
              </span>
              <span className="hidden sm:block text-[9px] font-bold tracking-[0.16em] text-mutedForeground uppercase mt-0.5 whitespace-nowrap">
                KHẢO THÍ TỐT NGHIỆP THPT
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:block">
              <ThemeSwitcher variant="segmented" compact />
            </div>
            <div className="md:hidden">
              <ThemeSwitcher variant="icon" className="w-9 h-9" />
            </div>

            {currentUser && userProfile && !isCoreDeclined ? (
              <button
                type="button"
                onClick={onEnterDashboard}
                className="btn btn-primary btn-sm sm:btn-md"
              >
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
                  className="hidden lg:inline-flex font-semibold text-sm text-mutedForeground hover:text-foreground transition-colors px-3 py-2 rounded-full hover:bg-surfaceMuted whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Dành cho Giáo viên
                </button>
                <button
                  type="button"
                  onClick={onStudentLogin}
                  disabled={isCoreDeclined}
                  data-testid="landing-login-btn"
                  title={isCoreDeclined ? 'Cần chấp thuận Cookie phiên bắt buộc để đăng nhập' : undefined}
                  className="btn btn-primary btn-sm sm:btn-md"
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
          className="bg-[#F6AD29]/15 border-b border-[#F6AD29]/40 px-4 sm:px-6 py-3"
        >
          <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground">
              <ShieldAlert className="w-4 h-4 text-mustard shrink-0 mt-0.5" />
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
              className="btn btn-secondary btn-sm shrink-0 self-start sm:self-center"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Mở lại cài đặt chấp thuận</span>
            </button>
          </div>
        </div>
      )}

      {/* ── HERO PANEL (ForumFlash Deep-Teal Anchor Card + CTA trực tiếp) ── */}
      <header className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8">
        <div className="lp-hero relative rounded-[28px] sm:rounded-[38px] bg-hero text-[#F3EEE6] border border-[#2F5F5E]/70 shadow-modal overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, #2AC8BB 0%, transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-1/3 w-80 h-80 rounded-full opacity-15"
            style={{ background: 'radial-gradient(circle, #F6AD29 0%, transparent 70%)' }}
          />

          <div className="relative p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-heading font-bold text-3xl sm:text-5xl xl:text-[50px] leading-[1.14] tracking-[-0.025em] text-white [text-wrap:balance]">
                Khảo thí an toàn, tiện lợi,{' '}
                <span className="text-[#2AC8BB] whitespace-nowrap">không chi phí.</span>
              </h1>

              <p className="text-sm sm:text-base text-[#C6D5D4] max-w-xl leading-[1.7]">
                Giáo viên tạo đề và giao bài theo lớp hoặc toàn trường, học sinh làm bài trên PDF sắc nét và luyện tập
                chuyên đề trên cùng một nền tảng.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onTeacherLogin}
                  disabled={isCoreDeclined}
                  data-testid="landing-teacher-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 min-h-[46px] text-sm sm:text-base font-bold bg-[#2AC8BB] hover:bg-[#4CC8BB] text-[#072729] transition-colors active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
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
                  className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 min-h-[46px] text-sm sm:text-base font-semibold bg-white/10 hover:bg-white/15 text-[#F3EEE6] border border-[#518080] transition-colors active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <BookOpen className="w-5 h-5 text-[#2AC8BB]" />
                  <span>Khu vực Học sinh</span>
                </button>
              </div>

              {/* Dải 3 chỉ số neo theo cấu trúc ForumFlash */}
              <div className="pt-4 border-t border-[#518080]/50 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#518080]/50">
                <div className="flex items-baseline justify-between gap-3 py-2.5 sm:block sm:py-0 sm:pr-4 lg:pr-5">
                  <strong className="font-heading font-bold text-base lg:text-lg xl:text-xl text-white tabular-nums whitespace-nowrap">
                    3 Phần thi
                  </strong>
                  <span className="text-xs text-[#C6D5D4] sm:block sm:mt-0.5 whitespace-nowrap">Chuẩn GDPT 2018</span>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5 sm:block sm:py-0 sm:px-4 lg:px-5">
                  <strong className="font-heading font-bold text-base lg:text-lg xl:text-xl text-white tabular-nums whitespace-nowrap">
                    Chấm tức thì
                  </strong>
                  <span className="text-xs text-[#C6D5D4] sm:block sm:mt-0.5 whitespace-nowrap">Phổ điểm &amp; chỉ số Pᵢ</span>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5 sm:block sm:py-0 sm:pl-4 lg:pl-5">
                  <strong className="font-heading font-bold text-base lg:text-lg xl:text-xl text-[#2AC8BB] tabular-nums whitespace-nowrap">
                    Miễn phí
                  </strong>
                  <span className="text-xs text-[#C6D5D4] sm:block sm:mt-0.5 whitespace-nowrap">Giáo viên &amp; Học sinh</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-[24px] border border-[#3C6060]/70 bg-[#173B3D]/55 p-2.5 sm:p-3">
                <ExamRoomMock />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── CẤU TRÚC ĐỀ THI (Thẻ bo 27px lồng khung vignette 20px) ── */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="lp-reveal mb-10 sm:mb-12 max-w-2xl">
          <h2 className="font-heading font-bold text-[clamp(28px,3.4vw,46px)] leading-[1.14] tracking-[-0.025em] text-foreground mb-3 [text-wrap:balance]">
            Đúng cấu trúc đề thi của Bộ GD&amp;ĐT
          </h2>
          <p className="text-mutedForeground text-base sm:text-lg leading-relaxed">
            Thiết kế đồng bộ ba định dạng câu hỏi trọng tâm trong kỳ thi tốt nghiệp THPT.
          </p>
        </div>

        <div className="lp-formats grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {FORMATS.map((f) => (
            <div
              key={f.no}
              className="lp-format group card p-3 flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-accent"
            >
              <div>
                <FormatVignette no={f.no} />
                <div className="px-3.5 pt-5 pb-3">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-light text-primary border border-border mb-2.5">
                    {f.tag}
                  </span>
                  <h3 className="font-heading font-bold text-lg lg:text-xl xl:text-2xl tracking-[-0.02em] text-foreground mb-2 [text-wrap:balance]">
                    {f.title}
                  </h3>
                  <p className="text-sm text-mutedForeground leading-relaxed">{f.desc}</p>
                </div>
              </div>
              <div className="px-3.5 pb-3 pt-2 flex items-center justify-end">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent whitespace-nowrap transition-transform duration-200 group-hover:translate-x-1">
                  <span>Chi tiết phần {f.no}</span>
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── TRÌNH DIỄN GIAO DIỆN (Giữ nguyên ScrollTrigger pin/scrub) ── */}
      <section className="lp-show">
        <div className="lp-show-pin max-w-[1360px] mx-auto px-4 sm:px-6 py-16 lg:py-0 lg:h-screen lg:flex lg:items-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 w-full items-center">
            <div className="lg:col-span-4">
              <h2 className="font-heading font-bold text-[clamp(28px,3.2vw,42px)] leading-[1.15] tracking-[-0.025em] text-foreground mb-7">
                Xem YuhQuiz hoạt động
              </h2>
              <ol className="space-y-4">
                {STEPS.map((st) => (
                  <li
                    key={st.no}
                    className="lp-step card p-4 flex gap-3.5 items-start transition-opacity duration-200"
                  >
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-primary text-primary-ink font-heading font-bold text-xs tabular-nums flex items-center justify-center">
                      {st.no}
                    </span>
                    <div>
                      <h3 className="font-heading font-bold text-base text-foreground">{st.title}</h3>
                      <p className="text-mutedForeground text-xs sm:text-sm leading-relaxed mt-1">{st.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="lp-stage lg:col-span-8 relative space-y-8 lg:space-y-0">
              <div className="lp-shot">
                <ExamRoomMock />
              </div>
              <div className="lp-shot">
                <AnalyticsMock />
              </div>
              <div className="lp-shot">
                <PracticeMock />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER BANNER (ForumFlash Deep-Teal Anchor Card) ── */}
      <footer className={`max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 ${needsPrompt ? 'pb-44 sm:pb-40' : 'pb-10'}`}>
        <div className="lp-reveal rounded-[28px] sm:rounded-[38px] bg-footer text-[#F3EEE6] border border-[#2F5F5E]/70 shadow-modal p-7 sm:p-10 lg:p-12">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-8 border-b border-[#2F5F5E]/70">
            <div className="space-y-3 max-w-xl">
              <div className="flex items-center gap-3">
                <LogoMark className="w-10 h-10" />
                <span className="font-heading font-bold text-lg text-white">
                  YuhQuiz<span className="text-[#EF8585]">.</span>
                </span>
              </div>
              <h2 className="font-heading font-bold text-2xl sm:text-3xl tracking-[-0.02em] text-white">
                Bắt đầu hành trình khảo thí cùng YuhQuiz
              </h2>
              <p className="text-sm sm:text-base text-[#C6D5D4]">
                Miễn phí hoàn toàn cho giáo viên tổ chức thi và học sinh ôn luyện tốt nghiệp THPT.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={onTeacherLogin}
                disabled={isCoreDeclined}
                className="inline-flex items-center justify-center gap-2 bg-[#2AC8BB] hover:bg-[#4CC8BB] text-[#072729] px-7 py-3.5 rounded-full font-bold text-sm sm:text-base transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Dành cho Giáo viên</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStudentLogin}
                disabled={isCoreDeclined}
                className="inline-flex items-center justify-center gap-2 border border-[#518080] hover:bg-white/10 text-[#F3EEE6] px-7 py-3.5 rounded-full font-semibold text-sm sm:text-base transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Khu vực Học sinh</span>
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs sm:text-sm text-[#93A9A8]">
            <span>© 2026 YuhQuiz — Nền tảng Khảo thí &amp; Luyện thi tốt nghiệp THPT</span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link to="/legal/terms" className="text-[#C6D5D4] hover:text-[#2AC8BB] transition-colors">
                Điều khoản sử dụng
              </Link>
              <Link to="/legal/privacy" className="text-[#C6D5D4] hover:text-[#2AC8BB] transition-colors">
                Bảo vệ dữ liệu cá nhân
              </Link>
              <Link to="/legal/cookies" className="text-[#C6D5D4] hover:text-[#2AC8BB] transition-colors">
                Chính sách Cookie
              </Link>
              <button
                type="button"
                onClick={() => openPreferences()}
                data-testid="footer-consent-settings"
                className="inline-flex items-center gap-1.5 text-[#2AC8BB] hover:text-[#55DED0] font-semibold transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Cài đặt Cookie &amp; Quyền riêng tư</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
