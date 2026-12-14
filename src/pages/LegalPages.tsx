import React from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Cookie, FileText, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useConsent } from '../components/ConsentProvider';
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

type LegalTab = 'terms' | 'privacy' | 'cookies';

const TABS: { id: LegalTab; label: string; title: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'terms', label: 'Điều khoản sử dụng', title: 'Điều khoản Sử dụng Dịch vụ', icon: FileText },
  { id: 'privacy', label: 'Bảo vệ dữ liệu cá nhân', title: 'Chính sách Bảo vệ Dữ liệu Cá nhân', icon: ShieldCheck },
  { id: 'cookies', label: 'Chính sách Cookie', title: 'Chính sách Sử dụng Cookie & Lưu trữ cục bộ', icon: Cookie },
];

const PolicySectionList: React.FC<{ sections: PolicySection[] }> = ({ sections }) => (
  <div className="space-y-6">
    {sections.map((sec) => (
      <section key={sec.id} id={sec.id} className="space-y-2.5">
        <h2 className="font-heading font-bold text-lg text-foreground">{sec.heading}</h2>
        {sec.paragraphs.map((p, idx) => (
          <p key={idx} className="text-sm sm:text-base text-mutedForeground leading-relaxed">
            {p}
          </p>
        ))}
        {sec.bullets && (
          <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-mutedForeground leading-relaxed">
            {sec.bullets.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        )}
      </section>
    ))}
  </div>
);

export const LegalPages: React.FC = () => {
  const { doc } = useParams<{ doc: string }>();
  const navigate = useNavigate();
  const { needsPrompt, openPreferences } = useConsent();

  if (!doc || !['terms', 'privacy', 'cookies'].includes(doc)) {
    return <Navigate to="/legal/privacy" replace />;
  }

  const activeTab = doc as LegalTab;
  const currentMeta = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className={`min-h-screen bg-background text-foreground font-sans ${needsPrompt ? 'pb-40' : 'pb-16'}`}>
      <header className="glass-bar sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 hover:opacity-85 transition-opacity shrink-0">
            <LogoMark className="w-7 h-7 sm:w-8 sm:h-8" />
            <span className="font-heading font-extrabold text-base sm:text-lg text-foreground">YuhQuiz</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openPreferences()}
              className="btn btn-secondary btn-sm px-2.5 sm:px-3"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Cài đặt Cookie &amp; Quyền riêng tư</span>
              <span className="sm:hidden">Cài đặt</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn btn-primary btn-sm px-2.5 sm:px-3"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Trang chủ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Danh mục văn bản pháp lý">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = id === activeTab;
            return (
              <Link
                key={id}
                to={`/legal/${id}`}
                role="tab"
                aria-selected={active}
                className={`tab inline-flex items-center gap-2 ${active ? 'tab-active' : 'bg-surface border border-border'}`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>

        <article className="card p-5 sm:p-8 space-y-6">
          <div className="border-b border-border pb-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-primary">Phiên bản {POLICY_VERSION}</span>
              <span className="chip chip-muted">Hiệu lực: {POLICY_EFFECTIVE_DATE}</span>
            </div>
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-foreground">
              {currentMeta.title}
            </h1>
            <div className="rounded-2xl bg-surfaceMuted/60 border border-border p-4 text-xs sm:text-sm text-mutedForeground grid sm:grid-cols-2 gap-2">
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
          </div>

          {activeTab === 'terms' && <PolicySectionList sections={TERMS_SECTIONS} />}
          {activeTab === 'privacy' && <PolicySectionList sections={PRIVACY_SECTIONS} />}
          {activeTab === 'cookies' && (
            <div className="space-y-6">
              <PolicySectionList sections={COOKIE_SECTIONS} />
              <section className="space-y-3">
                <h2 className="font-heading font-bold text-lg text-foreground">
                  Bảng phân loại Cookie &amp; Bộ nhớ trình duyệt
                </h2>
                <div className="overflow-x-auto rounded-2xl border border-border">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[640px]">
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
          )}

          <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-mutedForeground">
              Bạn có thể thay đổi hoặc rút lại sự đồng ý bất cứ lúc nào mà không gặp trở ngại.
            </p>
            <button
              type="button"
              onClick={() => openPreferences()}
              className="btn btn-soft btn-sm self-start sm:self-auto"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Cài đặt Cookie &amp; Quyền riêng tư</span>
            </button>
          </div>
        </article>
      </main>
    </div>
  );
};
