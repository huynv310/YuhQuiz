import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useConsent } from './ConsentProvider';

export const ConsentBanner: React.FC = () => {
  const location = useLocation();
  const { needsPrompt, isPreferenceOpen, acceptAll, acceptEssentialOnly, openPreferences } = useConsent();

  if (!needsPrompt || isPreferenceOpen || location.pathname.endsWith('/room')) return null;

  return (
    <aside
      role="region"
      aria-label="Thông báo chấp thuận Cookie và Quyền riêng tư"
      data-testid="consent-banner"
      className="fixed bottom-3 inset-x-3 sm:bottom-5 sm:inset-x-6 z-40 pointer-events-none"
    >
      <div className="max-w-4xl mx-auto pointer-events-auto bg-white border border-slate-200 rounded-3xl shadow-modal p-4 sm:p-5">
        <div className="flex flex-col gap-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-blue-50 text-primary flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <h2 className="font-heading font-bold text-sm sm:text-base text-slate-900">
                Quyền riêng tư, Cookie &amp; Điều khoản sử dụng
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              YuhQuiz sử dụng cookie phiên bắt buộc (duy trì đăng nhập, bảo mật CSRF và lưu nháp bài thi) cùng các
              tùy chọn ghi nhớ giao diện, báo lỗi kỹ thuật (mặc định tắt khi chưa đồng ý). Vui lòng xem{' '}
              <Link to="/legal/terms" className="text-primary font-semibold underline hover:text-primary-dark">
                Điều khoản sử dụng
              </Link>
              ,{' '}
              <Link to="/legal/privacy" className="text-primary font-semibold underline hover:text-primary-dark">
                Chính sách bảo vệ dữ liệu cá nhân
              </Link>{' '}
              và{' '}
              <Link to="/legal/cookies" className="text-primary font-semibold underline hover:text-primary-dark">
                Chính sách Cookie
              </Link>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full">
            <button
              type="button"
              onClick={acceptEssentialOnly}
              data-testid="consent-essential-btn"
              className="btn btn-secondary min-h-[44px] px-4 py-2.5 text-sm font-semibold justify-center whitespace-nowrap"
            >
              Chỉ dùng cookie bắt buộc / Từ chối
            </button>
            <button
              type="button"
              onClick={() => openPreferences()}
              data-testid="consent-customize-btn"
              className="btn btn-secondary min-h-[44px] px-4 py-2.5 text-sm font-semibold justify-center whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Tùy chỉnh lựa chọn</span>
            </button>
            <button
              type="button"
              onClick={acceptAll}
              data-testid="consent-accept-all-btn"
              className="btn btn-primary min-h-[44px] px-4 py-2.5 text-sm font-semibold justify-center whitespace-nowrap"
            >
              Chấp nhận tất cả
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
