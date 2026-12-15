import React from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useConsent } from '../components/ConsentProvider';
import {
  LEGAL_TABS,
  LegalTab,
  PolicyDocumentBody,
  PolicyOperatorCard,
} from '../components/LegalDocumentModal';
import { POLICY_EFFECTIVE_DATE, POLICY_VERSION } from '../constants/legalConfig';

export const LegalPages: React.FC = () => {
  const { doc } = useParams<{ doc: string }>();
  const navigate = useNavigate();
  const { needsPrompt, openPreferences } = useConsent();

  if (!doc || !['terms', 'privacy', 'cookies'].includes(doc)) {
    return <Navigate to="/legal/privacy" replace />;
  }

  const activeTab = doc as LegalTab;
  const currentMeta = LEGAL_TABS.find((t) => t.id === activeTab)!;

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
          {LEGAL_TABS.map(({ id, label, icon: Icon }) => {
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
            <PolicyOperatorCard />
          </div>

          <PolicyDocumentBody activeTab={activeTab} />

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
