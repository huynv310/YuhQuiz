import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  size?: DialogSize;
  footer?: React.ReactNode;
  closeDisabled?: boolean;
  children: React.ReactNode;
  bodyClassName?: string;
}

const SIZES: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-3xl',
  '2xl': 'max-w-5xl',
};

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
  footer,
  closeDisabled = false,
  children,
  bodyClassName = '',
}) => {
  const titleId = React.useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !closeDisabled) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeDisabled, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 yq-overlay flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      onClick={() => !closeDisabled && onClose()}
    >
      <div
        className={`yq-dialog-panel bg-[var(--yq-surface-glass)] backdrop-blur-xl border border-border rounded-[27px] w-full ${SIZES[size]} max-h-[92vh] flex flex-col relative font-sans text-foreground overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || !closeDisabled) && (
          <div className="px-6 pt-5 pb-4 border-b border-border/70 flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className="w-10 h-10 rounded-2xl bg-primary-light text-primary flex items-center justify-center shrink-0 border border-border">
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 id={titleId} className="font-heading font-bold text-base sm:text-lg text-foreground leading-snug">
                    {title}
                  </h3>
                )}
                {subtitle && <p className="text-xs text-mutedForeground mt-0.5">{subtitle}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={closeDisabled}
              aria-label="Đóng"
              className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border/70 flex items-center justify-center text-mutedForeground hover:text-foreground transition-colors shrink-0 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className={`flex-1 overflow-y-auto px-6 py-5 ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-border/70 bg-surface/60 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
