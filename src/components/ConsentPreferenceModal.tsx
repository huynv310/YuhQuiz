import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldAlert, ShieldCheck, SlidersHorizontal, ExternalLink } from 'lucide-react';
import { Dialog } from './ui';
import { useConsent } from './ConsentProvider';
import { POLICY_EFFECTIVE_DATE, POLICY_VERSION } from '../constants/legalConfig';

export const ConsentPreferenceModal: React.FC = () => {
  const navigate = useNavigate();
  const {
    consent,
    isPreferenceOpen,
    closePreferences,
    promptReason,
    acceptAll,
    acceptEssentialOnly,
    saveCustom,
    declineCore,
  } = useConsent();

  const [optionalDraft, setOptionalDraft] = useState<boolean>(consent.optional);

  useEffect(() => {
    if (isPreferenceOpen) {
      setOptionalDraft(consent.optional);
    }
  }, [isPreferenceOpen, consent.optional]);

  const openPolicyRoute = (path: string) => {
    closePreferences();
    navigate(path);
  };

  return (
    <Dialog
      open={isPreferenceOpen}
      onClose={closePreferences}
      size="lg"
      title="Cài đặt Cookie & Quyền riêng tư"
      subtitle={`Phiên bản chính sách ${POLICY_VERSION} · Hiệu lực từ ${POLICY_EFFECTIVE_DATE}`}
      icon={<SlidersHorizontal className="w-5 h-5" />}
    >
      <div className="space-y-4 text-sm text-mutedForeground" data-testid="consent-preference-modal">
        {promptReason && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-primary-light border border-border text-xs sm:text-sm text-foreground leading-relaxed"
          >
            {promptReason}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-mutedForeground bg-surfaceMuted/60 border border-border rounded-2xl px-3.5 py-2.5">
          <span className="font-semibold text-foreground">Văn bản áp dụng:</span>
          <button
            type="button"
            onClick={() => openPolicyRoute('/legal/terms')}
            className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
          >
            <span>Điều khoản sử dụng</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => openPolicyRoute('/legal/privacy')}
            className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
          >
            <span>Bảo vệ dữ liệu cá nhân</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => openPolicyRoute('/legal/cookies')}
            className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
          >
            <span>Chính sách Cookie</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        {/* Nhóm 1: Bắt buộc kỹ thuật */}
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-mutedForeground shrink-0" />
              <h4 className="font-heading font-bold text-foreground">
                1. Cookie &amp; Lưu trữ Bắt buộc kỹ thuật
              </h4>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="chip chip-primary">Luôn bật (Bắt buộc)</span>
              <button
                type="button"
                role="switch"
                aria-checked="true"
                aria-disabled="true"
                disabled
                aria-label="Cookie và lưu trữ bắt buộc kỹ thuật luôn bật"
                className="relative inline-flex h-6 w-11 items-center rounded-full bg-primary opacity-75 cursor-not-allowed"
              >
                <span className="inline-block h-4 w-4 translate-x-6 rounded-full bg-white transition-transform" />
              </button>
            </div>
          </div>
          <p className="text-xs text-mutedForeground leading-relaxed">
            Gồm cookie phiên BFF (<code className="text-foreground">yq_rt</code>,{' '}
            <code className="text-foreground">yq_iat</code>), bảo vệ CSRF/PKCE, lưu nháp bài làm &amp; cứu hộ mất
            mạng (<code className="text-foreground">draft_*</code>, <code className="text-foreground">yq_rescue_*</code>)
            và telemetry giám sát trong lúc làm bài thi.
          </p>
        </div>

        {/* Nhóm 2: Tùy chọn */}
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <h4 className="font-heading font-bold text-foreground">
                2. Chức năng &amp; Phân tích lỗi (Tùy chọn)
              </h4>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-mutedForeground">
                {optionalDraft ? 'Đang bật' : 'Đang tắt'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={optionalDraft}
                data-testid="consent-optional-toggle"
                aria-label="Bật hoặc tắt nhóm Chức năng và Phân tích lỗi tùy chọn"
                onClick={() => setOptionalDraft((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                  optionalDraft ? 'bg-primary' : 'bg-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    optionalDraft ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
          <p className="text-xs text-mutedForeground leading-relaxed">
            Cho phép gửi báo cáo lỗi trình duyệt (<code className="text-foreground">reportError</code>) để khắc
            phục sự cố, ghi nhớ cỡ chữ (<code className="text-foreground">web_font_zoom</code>), chế độ xem PDF (
            <code className="text-foreground">yq_pdf_viewer</code>) và cổng phân tích ẩn danh nếu có trong tương
            lai. Tắt mục này không ảnh hưởng việc thi cử.
          </p>
        </div>

        {/* Nút hành động chính */}
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={acceptEssentialOnly}
            className="btn btn-secondary min-h-[44px] flex-1 min-w-[148px] justify-center"
          >
            Chỉ dùng bắt buộc
          </button>
          <button
            type="button"
            onClick={() => saveCustom(optionalDraft)}
            data-testid="consent-save-custom-btn"
            className="btn btn-soft min-h-[44px] flex-1 min-w-[148px] justify-center"
          >
            Lưu tùy chỉnh
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="btn btn-primary min-h-[44px] flex-1 min-w-[148px] justify-center"
          >
            Chấp nhận tất cả
          </button>
        </div>

        {/* Nhóm 3: Từ chối điều khoản & dữ liệu cốt lõi */}
        <div className="rounded-2xl border border-destructive/35 bg-destructive/10 p-4 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <h4 className="font-heading font-bold text-foreground text-sm">
                Từ chối Điều khoản cốt lõi &amp; Cookie phiên bắt buộc (Chế độ chỉ xem)
              </h4>
              <p className="text-xs text-mutedForeground leading-relaxed">
                Nếu bạn không đồng ý xử lý dữ liệu định danh hoặc cookie phiên bắt buộc, hệ thống sẽ chuyển sang chế độ{' '}
                <b>Guest / Read-only</b> (tự động đăng xuất nếu đang đăng nhập, khóa đăng nhập/đăng ký/làm bài thi) nhưng
                vẫn giữ trang giới thiệu và các văn bản chính sách hoạt động bình thường.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void declineCore()}
              data-testid="consent-decline-core-btn"
              className="btn btn-secondary min-h-[42px] text-destructive border-destructive/40 hover:bg-destructive/15"
            >
              Từ chối xử lý dữ liệu cốt lõi (Chỉ xem)
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
