import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Cookie, FileText, ShieldCheck, X } from 'lucide-react';
import {
  COOKIE_CLASSIFICATION_TABLE,
  COOKIE_SECTIONS,
  OPERATOR_INFO,
  POLICY_EFFECTIVE_DATE,
  POLICY_VERSION,
  PRIVACY_SECTIONS,
  PolicySection,
  TERMS_SECTIONS,
} from '../constants/legalConfig';
import { Button } from './ui';

export type LegalTab = 'terms' | 'privacy' | 'cookies';

export const LEGAL_TABS: {
  id: LegalTab;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'terms', label: 'Điều khoản sử dụng', title: 'Điều khoản Sử dụng Dịch vụ', icon: FileText },
  { id: 'privacy', label: 'Bảo vệ dữ liệu cá nhân', title: 'Chính sách Bảo vệ Dữ liệu Cá nhân', icon: ShieldCheck },
  { id: 'cookies', label: 'Chính sách Cookie', title: 'Chính sách Sử dụng Cookie & Lưu trữ cục bộ', icon: Cookie },
];

export const PolicySectionList: React.FC<{ sections: PolicySection[] }> = ({ sections }) => (
  <div className="space-y-5">
    {sections.map((sec) => (
      <section key={sec.id} id={sec.id} className="space-y-2">
        <h3 className="font-heading font-bold text-base sm:text-lg text-foreground">{sec.heading}</h3>
        {sec.paragraphs.map((p, idx) => (
          <p key={idx} className="text-xs sm:text-sm text-mutedForeground leading-relaxed">
            {p}
          </p>
        ))}
        {sec.bullets && (
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-mutedForeground leading-relaxed">
            {sec.bullets.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        )}
      </section>
    ))}
  </div>
);

export const PolicyOperatorCard: React.FC = () => (
  <div className="rounded-2xl bg-surfaceMuted/60 border border-border p-3.5 sm:p-4 text-xs sm:text-sm text-mutedForeground grid sm:grid-cols-2 gap-2">
    <div>
      <span className="font-semibold text-foreground">Đơn vị vận hành:</span> {OPERATOR_INFO.entityName}
    </div>
    <div>
      <span className="font-semibold text-foreground">Mã số định danh / MST:</span>{' '}
      {OPERATOR_INFO.taxOrRegistrationId}
    </div>
    <div>
      <span className="font-semibold text-foreground">Địa chỉ:</span> {OPERATOR_INFO.address}
    </div>
    <div>
      <span className="font-semibold text-foreground">Liên hệ DPO / Quyền riêng tư:</span>{' '}
      {OPERATOR_INFO.dpoContactName} — {OPERATOR_INFO.privacyEmail}
    </div>
  </div>
);

export const PolicyDocumentBody: React.FC<{ activeTab: LegalTab }> = ({ activeTab }) => {
  if (activeTab === 'terms') return <PolicySectionList sections={TERMS_SECTIONS} />;
  if (activeTab === 'privacy') return <PolicySectionList sections={PRIVACY_SECTIONS} />;

  return (
    <div className="space-y-6">
      <PolicySectionList sections={COOKIE_SECTIONS} />
      <section className="space-y-3">
        <h3 className="font-heading font-bold text-base sm:text-lg text-foreground">
          Bảng phân loại Cookie &amp; Bộ nhớ trình duyệt
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[580px]">
            <thead className="bg-surfaceMuted/60 border-b border-border text-foreground">
              <tr>
                <th className="py-3 px-4 font-bold">Loại Cookie / Lưu trữ</th>
                <th className="py-3 px-4 font-bold">Mục đích sử dụng</th>
                <th className="py-3 px-4 font-bold">Thời hạn lưu trữ</th>
                <th className="py-3 px-4 font-bold">Bắt buộc hay Tùy chọn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-surface">
              {COOKIE_CLASSIFICATION_TABLE.map((row) => (
                <tr key={row.category} className="align-top">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-foreground">{row.category}</div>
                    <div className="text-xs text-mutedForeground mt-0.5 font-mono break-words">
                      {row.keysOrCookies}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-mutedForeground leading-relaxed">{row.purpose}</td>
                  <td className="py-3 px-4 text-mutedForeground">{row.duration}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`chip ${
                        row.requirement === 'Bắt buộc' ? 'chip-primary' : 'chip-muted'
                      }`}
                    >
                      {row.requirement}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

interface LegalDocumentModalProps {
  open: boolean;
  initialTab: LegalTab;
  onClose: () => void;
  onAccept?: () => void;
}

/**
 * Popup hiển thị văn bản pháp lý ngay trên modal hiện tại để người dùng xem nhanh và tiếp tục đăng ký không mất dữ liệu.
 */
export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({
  open,
  initialTab,
  onClose,
  onAccept,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const currentMeta = LEGAL_TABS.find((t) => t.id === activeTab) || LEGAL_TABS[0];
  const HeaderIcon = currentMeta.icon;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] yq-overlay flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={currentMeta.title}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="yq-dialog-panel bg-[var(--yq-surface-glass)] backdrop-blur-xl border border-border rounded-[27px] w-full max-w-3xl max-h-[88vh] flex flex-col relative font-sans text-foreground overflow-hidden shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-5 pb-3.5 border-b border-border/70 shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-primary-light text-primary flex items-center justify-center shrink-0 border border-border">
                <HeaderIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="chip chip-primary !py-0.5 !text-[10px]">Phiên bản {POLICY_VERSION}</span>
                  <span className="chip chip-muted !py-0.5 !text-[10px]">Hiệu lực: {POLICY_EFFECTIVE_DATE}</span>
                </div>
                <h2 className="font-heading font-bold text-base sm:text-lg text-foreground leading-snug">
                  {currentMeta.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng văn bản pháp lý"
              className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border/70 flex items-center justify-center text-mutedForeground hover:text-foreground transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Danh mục văn bản pháp lý">
            {LEGAL_TABS.map(({ id, label, icon: Icon }) => {
              const active = id === activeTab;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`tab inline-flex items-center gap-1.5 !py-1.5 !px-3 text-xs ${
                    active ? 'tab-active' : 'bg-surface border border-border'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
          <PolicyOperatorCard />
          <PolicyDocumentBody activeTab={activeTab} />
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-border/70 bg-surface/70 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Đóng
          </Button>
          {onAccept && (
            <Button type="button" variant="primary" size="sm" onClick={onAccept}>
              Tôi đã đọc &amp; đồng ý
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
