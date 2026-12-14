import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Building2,
  LogOut,
  MoreHorizontal,
  ArrowLeftRight,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { LogoMark } from './Logo';
import { useConsent } from './ConsentProvider';

export interface AppNavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  /** Hiển thị trên bottom bar mobile (tối đa 4 mục chính). */
  mobilePrimary?: boolean;
}

export interface SchoolContextOption {
  id: string;
  name: string;
}

interface AppShellProps {
  roleMode: 'student' | 'teacher';
  userCode?: string;
  brandTitle?: string;
  onBrandClick?: () => void;
  navItems: AppNavItem[];
  schoolOptions: SchoolContextOption[];
  selectedSchool: string;
  onSelectSchool: (schoolKeyOrAll: string) => void;
  onSwitchRole?: () => void;
  switchRoleLabel?: string;
  onLogout?: () => void;
  sidebarExtra?: (collapsed: boolean) => React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  roleMode,
  userCode,
  brandTitle = 'YuhQuiz',
  onBrandClick,
  navItems,
  schoolOptions,
  selectedSchool,
  onSelectSchool,
  onSwitchRole,
  switchRoleLabel,
  onLogout,
  sidebarExtra,
  children,
}) => {
  const [hovered, setHovered] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [selectPinned, setSelectPinned] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const location = useLocation();
  const { openPreferences } = useConsent();

  const clearHoverTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoverTimers(), []);

  useEffect(() => {
    clearHoverTimers();
    setMoreOpen(false);
    setHovered(false);
    setFocusInside(false);
    setSelectPinned(false);
    if (sidebarRef.current && document.activeElement instanceof HTMLElement && sidebarRef.current.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }, [location.pathname]);

  const handleSidebarMouseEnter = () => {
    clearHoverTimers();
    openTimerRef.current = window.setTimeout(() => setHovered(true), 80);
  };

  const handleSidebarMouseLeave = () => {
    clearHoverTimers();
    closeTimerRef.current = window.setTimeout(() => setHovered(false), 180);
  };

  const handleSidebarFocus = (e: React.FocusEvent<HTMLElement>) => {
    if (e.target.matches(':focus-visible')) {
      setFocusInside(true);
    }
  };

  const handleSidebarBlur = (e: React.FocusEvent<HTMLElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (!nextTarget || !e.currentTarget.contains(nextTarget)) {
      setFocusInside(false);
      setSelectPinned(false);
    }
  };

  const expanded = hovered || focusInside || selectPinned;
  const collapsed = !expanded;

  const mobilePrimaryItems = navItems.filter((item) => item.mobilePrimary).slice(0, 4);
  const mobileOverflowItems = navItems.filter((item) => !mobilePrimaryItems.includes(item));
  const roleLabel = roleMode === 'teacher' ? 'Giáo viên' : 'Học sinh';
  const selectedSchoolLabel =
    selectedSchool === 'all'
      ? 'Tất cả không gian'
      : schoolOptions.find((s) => s.id === selectedSchool)?.name || selectedSchool;

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-background text-foreground font-sans">
      {/* ── MOBILE HEADER (< 768px) ── */}
      <header className="md:hidden h-14 bg-white border-b border-slate-200 px-3.5 flex items-center justify-between gap-2 z-30 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBrandClick}
            className="flex items-center gap-2 min-w-0"
            aria-label="Về trang chủ"
          >
            <LogoMark className="w-7 h-7 shrink-0" />
            <span className="font-heading font-bold text-base tracking-tight text-slate-900 truncate">
              {brandTitle}
            </span>
          </button>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
              roleMode === 'teacher'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {roleLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {schoolOptions.length > 0 && (
            <div className="max-w-[145px]">
              <select
                aria-label="Chọn không gian trường"
                value={selectedSchool}
                onChange={(e) => onSelectSchool(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-700 truncate focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">Tất cả trường</option>
                {schoolOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onSwitchRole && (
            <button
              type="button"
              onClick={onSwitchRole}
              aria-label={switchRoleLabel || 'Chuyển vai trò'}
              title={switchRoleLabel || 'Chuyển vai trò'}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* ── DESKTOP SIDEBAR (Auto-collapse rail + hover-expand overlay, zero layout shift) ── */}
      <div className="hidden md:block relative w-[68px] shrink-0 z-30">
        <aside
          ref={sidebarRef}
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          onFocus={handleSidebarFocus}
          onBlur={handleSidebarBlur}
          aria-label="Thanh điều hướng bên"
          className={`absolute inset-y-0 left-0 flex flex-col bg-white border-r border-slate-200 transition-[width,box-shadow] duration-200 ease-out overflow-hidden ${
            expanded ? 'w-64 shadow-modal' : 'w-[68px]'
          }`}
        >
          {/* Brand (icon anchored at same X offset in both states) */}
          <div className="h-16 flex items-center px-[18px] border-b border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onBrandClick}
              title={collapsed ? 'Về trang chủ' : undefined}
              className="flex items-center gap-2.5 min-w-0 text-left w-full"
            >
              <LogoMark className="w-8 h-8 shrink-0" />
              <div
                className={`min-w-0 leading-tight transition-opacity duration-150 ${
                  expanded ? 'opacity-100' : 'opacity-0 pointer-events-none w-0'
                }`}
              >
                <span className="font-heading font-bold text-base text-slate-900 block truncate">
                  {brandTitle}
                </span>
                <span className="text-[11px] text-slate-500 font-medium block truncate">
                  {roleLabel}
                  {userCode ? ` · ${userCode}` : ''}
                </span>
              </div>
            </button>
          </div>

          {/* School / Context Switcher (constant height so nav items never jump vertically) */}
          <div className="h-[68px] px-2.5 border-b border-slate-100 shrink-0 flex items-center">
            {collapsed ? (
              <div
                title={`Không gian: ${selectedSchoolLabel}`}
                aria-label={`Không gian trường: ${selectedSchoolLabel}`}
                className="w-full h-10 flex items-center justify-center rounded-full bg-slate-50 border border-slate-200 text-slate-600"
              >
                <Building2 className="w-4 h-4 shrink-0" />
              </div>
            ) : (
              <div className="space-y-1 w-full">
                <span className="block px-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  Không gian trường
                </span>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Chọn không gian trường"
                    value={selectedSchool}
                    onMouseDown={() => setSelectPinned(true)}
                    onFocus={() => setSelectPinned(true)}
                    onBlur={() => setSelectPinned(false)}
                    onChange={(e) => {
                      onSelectSchool(e.target.value);
                      setSelectPinned(false);
                    }}
                    className="w-full bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-full pl-9 pr-3 py-1.5 text-xs font-semibold text-slate-800 truncate focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="all">Tất cả không gian</option>
                    {schoolOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {sidebarExtra?.(collapsed)}

          {/* Navigation Items (icons anchored at left padding 15px inside 48px track) */}
          <nav aria-label="Điều hướng chính" className="flex-1 py-3 px-2.5 space-y-1 overflow-y-auto overflow-x-hidden">
            {navItems.map(({ to, label, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                onClick={() => {
                  clearHoverTimers();
                  setHovered(false);
                  setFocusInside(false);
                }}
                className={({ isActive }) =>
                  `w-full flex items-center gap-2.5 rounded-2xl py-2.5 px-[14px] transition-colors text-sm whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-100'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium border border-transparent'
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {expanded && <span className="truncate flex-1">{label}</span>}
                {expanded && badge && (
                  <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                    {badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Footer Actions */}
          <div className="p-2.5 border-t border-slate-100 space-y-1 shrink-0">
            <button
              type="button"
              onClick={() => openPreferences()}
              title={collapsed ? 'Cài đặt Cookie & Quyền riêng tư' : undefined}
              className="w-full flex items-center gap-2.5 rounded-2xl py-2 px-[14px] text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-[18px] h-[18px] shrink-0" />
              {expanded && <span className="truncate">Quyền riêng tư &amp; Cookie</span>}
            </button>
            {onSwitchRole && (
              <button
                type="button"
                onClick={onSwitchRole}
                title={collapsed ? switchRoleLabel || 'Chuyển vai trò' : undefined}
                className="w-full flex items-center gap-2.5 rounded-2xl py-2 px-[14px] text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium transition-colors whitespace-nowrap"
              >
                <ArrowLeftRight className="w-[18px] h-[18px] shrink-0" />
                {expanded && <span className="truncate">{switchRoleLabel || 'Chuyển vai trò'}</span>}
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={collapsed ? 'Đăng xuất' : undefined}
                className="w-full flex items-center gap-2.5 rounded-2xl py-2 px-[14px] text-sm text-slate-600 hover:bg-rose-50 hover:text-rose-700 font-medium transition-colors whitespace-nowrap"
              >
                <LogOut className="w-[18px] h-[18px] shrink-0" />
                {expanded && <span className="truncate">Đăng xuất</span>}
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 overflow-y-auto relative pb-20 md:pb-0 min-w-0">
        {children}
      </main>

      {/* ── MOBILE BOTTOM NAVIGATION + MORE DRAWER (< 768px) ── */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 z-40 flex items-center justify-around px-1"
      >
        {mobilePrimaryItems.map(({ to, label, mobileLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center flex-1 py-1.5 text-[11px] transition-colors ${
                isActive ? 'text-primary font-semibold' : 'text-slate-500 font-medium'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span className="mt-0.5 truncate max-w-[68px]">{mobileLabel || label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 text-[11px] transition-colors ${
            moreOpen ? 'text-primary font-semibold' : 'text-slate-500 font-medium'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="mt-0.5">Thêm</span>
        </button>
      </nav>

      {/* ── MOBILE MORE DRAWER ── */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/40 flex items-end"
          onClick={() => setMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu mở rộng"
        >
          <div
            className="w-full bg-white rounded-t-3xl border-t border-slate-200 p-4 pb-6 space-y-2 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-heading font-bold text-sm text-slate-900">
                Tính năng khác ({roleLabel})
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Đóng menu"
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              {mobileOverflowItems.map(({ to, label, icon: Icon, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`
                  }
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="flex-1">{label}</span>
                  {badge && (
                    <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      {badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  openPreferences();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-50 font-medium"
              >
                <SlidersHorizontal className="w-5 h-5 shrink-0" />
                <span>Cài đặt Cookie &amp; Quyền riêng tư</span>
              </button>
              {onSwitchRole && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSwitchRole();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 hover:bg-slate-50 font-medium"
                >
                  <ArrowLeftRight className="w-5 h-5 shrink-0" />
                  <span>{switchRoleLabel || 'Chuyển vai trò'}</span>
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-600 hover:bg-rose-50 font-medium"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
