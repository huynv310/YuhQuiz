// Lucian UX/UI Prompt #416 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#416
import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemePreference, useTheme } from '../lib/theme';
import '../styles/lucian-theme-switcher.css';

interface ThemeOption {
  id: ThemePreference;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const OPTIONS: ThemeOption[] = [
  { id: 'light', label: 'Sáng', icon: Sun },
  { id: 'dark', label: 'Tối', icon: Moon },
  { id: 'system', label: 'Theo máy', icon: Monitor },
];

interface ThemeSwitcherProps {
  variant?: 'segmented' | 'icon';
  compact?: boolean;
  className?: string;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'segmented',
  compact = false,
  className = '',
}) => {
  const { preference, resolvedTheme, setPreference, cyclePreference } = useTheme();
  const listRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prevIndexRef = useRef<number>(OPTIONS.findIndex((o) => o.id === preference));
  const initializedRef = useRef<boolean>(false);

  const positionThumb = useCallback((index: number, dir: number, animate: boolean) => {
    const tl = listRef.current;
    const th = thumbRef.current;
    const tab = tabRefs.current[index];
    if (!tl || !th || !tab) return;

    const width = tl.clientWidth;
    if (!width) return;

    if (!animate) {
      th.style.transition = 'none';
    }
    th.style.setProperty('--tl', dir > 0 ? '.62s' : '.38s');
    th.style.setProperty('--tr', dir > 0 ? '.38s' : '.62s');
    th.style.setProperty('--l', `${tab.offsetLeft}px`);
    th.style.setProperty('--r', `${Math.max(0, width - tab.offsetLeft - tab.offsetWidth)}px`);

    if (!animate) {
      void th.offsetWidth;
      th.style.transition = '';
    }
  }, []);

  useLayoutEffect(() => {
    if (variant !== 'segmented') return;
    const idx = Math.max(0, OPTIONS.findIndex((o) => o.id === preference));
    const prev = prevIndexRef.current;
    const dir = idx >= prev ? 1 : -1;
    positionThumb(idx, dir, initializedRef.current && idx !== prev);
    prevIndexRef.current = idx;
    initializedRef.current = true;
  }, [preference, variant, compact, positionThumb]);

  useEffect(() => {
    if (variant !== 'segmented') return;
    const tl = listRef.current;
    if (!tl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const idx = Math.max(0, OPTIONS.findIndex((o) => o.id === preference));
      positionThumb(idx, 1, false);
    });
    ro.observe(tl);
    return () => ro.disconnect();
  }, [variant, preference, positionThumb]);

  if (variant === 'icon') {
    const Icon = preference === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
    const labelMap: Record<ThemePreference, string> = {
      light: 'Giao diện: Sáng (bấm để chuyển Tối)',
      dark: 'Giao diện: Tối (bấm để chuyển Theo máy)',
      system: 'Giao diện: Theo máy (bấm để chuyển Sáng)',
    };
    return (
      <button
        type="button"
        onClick={cyclePreference}
        aria-label={labelMap[preference]}
        title={labelMap[preference]}
        data-testid="theme-toggle-icon"
        className={`ux w-10 h-10 rounded-full border border-border bg-surface/90 hover:bg-surfaceMuted text-foreground inline-flex items-center justify-center transition-colors shrink-0 ${className}`}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </button>
    );
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const cur = Math.max(0, OPTIONS.findIndex((o) => o.id === preference));
    const len = OPTIONS.length;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (cur + 1) % len;
    else if (e.key === 'ArrowLeft') next = (cur - 1 + len) % len;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = len - 1;

    if (next === null) return;
    e.preventDefault();
    setPreference(OPTIONS[next].id);
    tabRefs.current[next]?.focus({ preventScroll: true });
  };

  return (
    <div className={`ux u416-theme ${compact ? 'is-compact' : ''} ${className}`}>
      <div
        ref={listRef}
        role="tablist"
        aria-label="Chọn giao diện"
        onKeyDown={handleKeyDown}
        className="u416-tl"
      >
        <span ref={thumbRef} className="u416-th" aria-hidden="true" />
        {OPTIONS.map((opt, idx) => {
          const Icon = opt.icon;
          const active = opt.id === preference;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-testid={`theme-option-${opt.id}`}
              onClick={() => setPreference(opt.id)}
              className="u416-tab"
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
