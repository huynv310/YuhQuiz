import React, { useEffect, useRef, useState } from 'react';
import { School, Check, ChevronDown, Plus } from 'lucide-react';
import { SchoolItem } from '../types/exam';
import { canonicalSchoolName, fetchSchools, normalizeSchoolKey } from '../lib/schools';

interface SchoolComboboxProps {
  value: string;
  schoolId?: string | null;
  onChange: (name: string, schoolId: string | null) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  allowAllOption?: boolean;
  allLabel?: string;
  pill?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Ô chọn Trường học có tìm kiếm và gợi ý chuẩn hóa, thay thế ô text tự do để tránh phân mảnh tên trường.
 */
export const SchoolCombobox: React.FC<SchoolComboboxProps> = ({
  value,
  schoolId = null,
  onChange,
  placeholder = 'Chọn hoặc nhập tên trường...',
  required = false,
  disabled = false,
  allowAllOption = false,
  allLabel = 'Mọi trường',
  pill = false,
  className = '',
  ariaLabel = 'Trường học',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [items, setItems] = useState<SchoolItem[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    let alive = true;
    if (!open) return;
    const t = setTimeout(async () => {
      const list = await fetchSchools(query === allLabel ? '' : query);
      if (alive) setItems(list);
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [open, query, allLabel]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        const canonical = canonicalSchoolName(query);
        if (canonical && canonical !== value) {
          onChange(canonical, schoolId ?? null);
        }
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [query, value, schoolId, onChange]);

  const queryKey = normalizeSchoolKey(query);
  const hasExactMatch = items.some((it) => normalizeSchoolKey(it.name) === queryKey);
  const canonicalInput = canonicalSchoolName(query);

  const pick = (name: string, id: string | null) => {
    setQuery(name);
    onChange(name, id);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <School className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          required={required}
          disabled={disabled}
          value={query}
          placeholder={allowAllOption ? allLabel : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            onChange(v, null);
            setOpen(true);
          }}
          className={`${pill ? 'field-pill' : 'field'} pl-9 pr-8`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Mở danh sách trường"
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 bg-surface border border-border rounded-2xl shadow-card max-h-60 overflow-y-auto py-1 text-xs text-foreground"
        >
          {allowAllOption && (
            <button
              type="button"
              onClick={() => pick('', null)}
              className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-surfaceMuted ${
                !value ? 'text-primary font-semibold bg-primary-light' : 'text-foreground'
              }`}
            >
              <span>{allLabel}</span>
              {!value && <Check className="w-3.5 h-3.5 text-primary" />}
            </button>
          )}

          {items.map((item) => {
            const active =
              (schoolId && item.id === schoolId) ||
              normalizeSchoolKey(item.name) === normalizeSchoolKey(value);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pick(item.name, item.id.startsWith('local-') ? null : item.id)}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-surfaceMuted ${
                  active ? 'text-primary font-semibold bg-primary-light' : 'text-foreground'
                }`}
              >
                <span className="truncate">{item.name}</span>
                {active && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
              </button>
            );
          })}

          {!allowAllOption && canonicalInput.length >= 2 && !hasExactMatch && (
            <button
              type="button"
              onClick={() => pick(canonicalInput, null)}
              className="w-full px-3 py-2 text-left flex items-center gap-2 text-primary font-semibold border-t border-border hover:bg-primary-light"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Dùng tên trường: &ldquo;{canonicalInput}&rdquo;</span>
            </button>
          )}

          {items.length === 0 && (allowAllOption || canonicalInput.length < 2) && (
            <p className="px-3 py-2 text-mutedForeground">Nhập tên trường để tìm hoặc thêm mới</p>
          )}
        </div>
      )}
    </div>
  );
};
