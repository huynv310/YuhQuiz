import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface ThemedSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface ThemedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ThemedSelectOption[];
  placeholder?: string;
  label?: string;
  error?: string;
  pill?: boolean;
  size?: 'sm' | 'md';
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  leftIcon?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  containerClassName?: string;
  onOpenChange?: (open: boolean) => void;
  id?: string;
}

function foldVi(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

function tokenizeNormalized(raw: string): { text: string; tokens: string[] } {
  const text = foldVi(raw)
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, tokens: text ? text.split(' ') : [] };
}

const ARABIC_TO_ROMAN: Record<string, string> = {
  '1': 'i',
  '2': 'ii',
  '3': 'iii',
  '4': 'iv',
  '5': 'v',
};
const ROMAN_TO_ARABIC: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
};

export function matchesThemedSelectQuery(label: string, query: string, sublabel?: string): boolean {
  const { tokens: queryTokens } = tokenizeNormalized(query);
  if (queryTokens.length === 0) return true;

  const target = tokenizeNormalized(`${label} ${sublabel || ''}`);
  if (!target.text) return false;

  return queryTokens.every((tok) => {
    const eqRoman = ARABIC_TO_ROMAN[tok];
    if (eqRoman) {
      return target.tokens.some((t) => t === tok || t === eqRoman) || target.text.includes(tok);
    }
    const eqArabic = ROMAN_TO_ARABIC[tok];
    if (eqArabic) {
      if (target.tokens.some((t) => t === tok || t === eqArabic)) return true;
      return tok === 'i' && target.tokens.some((t) => t.startsWith('i'));
    }
    return target.text.includes(tok);
  });
}

export const ThemedSelect: React.FC<ThemedSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Chọn…',
  label,
  error,
  pill = false,
  size = 'md',
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Tìm kiếm…',
  emptyText = 'Không có lựa chọn phù hợp',
  leftIcon,
  ariaLabel,
  className = '',
  containerClassName = '',
  onOpenChange,
  id,
}) => {
  const autoId = useId();
  const triggerId = id || autoId;
  const listboxId = `${triggerId}-listbox`;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!searchable || !search.trim()) return options;
    return options.filter((opt) => matchesThemedSelectQuery(opt.label, search, opt.sublabel));
  }, [options, searchable, search]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
    if (!next) {
      setSearch('');
      setActiveIndex(-1);
    }
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;

    const updatePos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const spaceBelow = vh - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const minW = Math.max(rect.width, 180);
      const maxW = Math.min(vw - 24, Math.max(rect.width, 320));
      const width = Math.min(maxW, Math.max(rect.width, minW));
      const left = Math.max(12, Math.min(rect.left, vw - width - 12));
      const maxHeight = Math.max(160, Math.min(288, openUp ? spaceAbove - 6 : spaceBelow - 6));

      setMenuStyle({
        position: 'fixed',
        left,
        width,
        maxHeight,
        zIndex: 90,
        ...(openUp
          ? { bottom: vh - rect.top + 6 }
          : { top: rect.bottom + 6 }),
      });
    };

    updatePos();
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    if (searchable) {
      setActiveIndex(-1);
      const t = window.setTimeout(() => searchRef.current?.focus(), 10);
      return () => window.clearTimeout(t);
    }
    const idx = filteredOptions.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(idx >= 0 ? idx : filteredOptions.findIndex((o) => !o.disabled));
  }, [open, searchable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpenState(false);
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (opt: ThemedSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpenState(false);
    triggerRef.current?.focus();
  };

  const moveActive = (delta: number) => {
    if (filteredOptions.length === 0) return;
    let next = activeIndex;
    for (let step = 0; step < filteredOptions.length; step++) {
      next = (next + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.nativeEvent.isComposing) return;
    const inSearchInput = e.target === searchRef.current;

    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
        setOpenState(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpenState(true);
      return;
    }
    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (!inSearchInput && e.key === 'Home') {
      e.preventDefault();
      const first = filteredOptions.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (!inSearchInput && e.key === 'End') {
      e.preventDefault();
      for (let i = filteredOptions.length - 1; i >= 0; i--) {
        if (!filteredOptions[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (e.key === 'Enter') {
      if (inSearchInput) {
        e.preventDefault();
      }
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        e.preventDefault();
        commit(filteredOptions[activeIndex]);
      }
    }
  };

  const sizeCls =
    size === 'sm'
      ? 'py-1.5 text-xs min-h-[34px]'
      : 'py-2.5 text-sm min-h-[40px]';
  const radiusCls = pill ? 'rounded-full px-3.5' : 'rounded-2xl px-3.5';

  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={triggerId} className="block text-xs font-semibold text-mutedForeground mb-1.5">
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel || label || placeholder}
        disabled={disabled}
        onClick={() => !disabled && setOpenState(!open)}
        onKeyDown={handleKeyDown}
        className={`w-full inline-flex items-center justify-between gap-2 border bg-surface text-left transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent disabled:opacity-55 disabled:cursor-not-allowed ${radiusCls} ${sizeCls} ${
          open ? 'border-accent ring-2 ring-accent/25' : error ? 'border-destructive' : 'border-border hover:bg-[var(--yq-surface-hover)]'
        } ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {leftIcon && <span className="shrink-0 text-mutedForeground flex items-center">{leftIcon}</span>}
          <span className={`truncate ${selectedOption ? 'text-foreground' : 'text-mutedForeground'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-mutedForeground transition-transform duration-150 ${
            open ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>

      {error && (
        <p role="alert" className="mt-1.5 text-xs text-destructive font-medium">
          {error}
        </p>
      )}

      {open &&
        !disabled &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel || label || placeholder}
            onKeyDown={handleKeyDown}
            style={menuStyle}
            className="flex flex-col bg-surface border border-border rounded-[20px] shadow-modal text-foreground overflow-hidden animate-[yq-pop_.14s_ease-out]"
          >
            {searchable && (
              <div className="p-2 border-b border-border/80 shrink-0 bg-surface">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-mutedForeground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setActiveIndex(-1);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-full border border-border bg-surfaceMuted/50 pl-8 pr-8 py-1.5 text-xs text-foreground placeholder:text-mutedForeground focus:outline-none focus:border-accent"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setActiveIndex(-1);
                        searchRef.current?.focus();
                      }}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mutedForeground hover:text-foreground transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              onMouseLeave={() => setActiveIndex(-1)}
              className="overflow-y-auto py-1.5 px-1.5 space-y-0.5 text-xs sm:text-sm"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-mutedForeground text-center">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}__${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => commit(opt)}
                      className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors ${
                        opt.disabled
                          ? 'opacity-45 cursor-not-allowed text-mutedForeground'
                          : isSelected
                            ? 'bg-primary-light text-primary font-semibold'
                            : isHighlighted
                              ? 'bg-[var(--yq-surface-hover)] text-foreground'
                              : 'text-foreground hover:bg-[var(--yq-surface-hover)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="block truncate text-[11px] text-mutedForeground font-normal">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
