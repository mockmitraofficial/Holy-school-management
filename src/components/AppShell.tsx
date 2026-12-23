import React from 'react';
import {
  BarChart3,
  Bot,
  CalendarCheck,
  GraduationCap,
  Home,
  LogOut,
  Moon,
  RotateCcw,
  Sun,
  Users,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';

export type NavSection = 'home' | 'ai' | 'students' | 'attendance' | 'reports';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogout: () => void;
  onResetDemo: () => void;
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'ai', label: 'AI Assistant', shortLabel: 'Assistant', icon: Bot },
  { id: 'students', label: 'Students', shortLabel: 'Students', icon: Users },
  { id: 'attendance', label: 'Attendance', shortLabel: 'Attend.', icon: CalendarCheck },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onNavigate,
  theme,
  onToggleTheme,
  onLogout,
  onResetDemo,
  title,
  subtitle,
  headerAction,
  children,
}) => {
  return (
    <div className="flex min-h-screen bg-[#F5F6F8] text-[#111827] dark:bg-[#14161B] dark:text-[#F1F3F7]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[244px] flex-col border-r border-[#E3E6EC] bg-white lg:flex dark:border-[#262B35] dark:bg-[#181B22]">
        <div className="flex h-16 items-center gap-2.5 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shrink-0">
            <GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <span className="font-display text-[17px] font-bold tracking-tight text-[#111827] dark:text-[#F1F3F7] whitespace-nowrap">
            StudentOS
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300'
                    : 'text-[#525B6B] hover:bg-[#F5F6F8] hover:text-[#111827] dark:text-[#A4ACBA] dark:hover:bg-[#222630] dark:hover:text-[#F1F3F7]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#ECEEF2] p-4 dark:border-[#262B35]">
          <div className="px-2 pb-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
            <p className="font-medium text-[#374151] dark:text-[#D1D5DB]">Class 9-A</p>
            <p>Academic Year 2026–27</p>
          </div>

          <PWAInstallButton />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-2.5 py-2 text-xs font-medium text-[#525B6B] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827] dark:border-[#2D323E] dark:bg-[#1C1F26] dark:text-[#A4ACBA] dark:hover:bg-[#242832] dark:hover:text-[#F1F3F7] whitespace-nowrap"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset Class 9th data to initial demo records"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-2.5 py-2 text-xs font-medium text-[#525B6B] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827] dark:border-[#2D323E] dark:bg-[#1C1F26] dark:text-[#A4ACBA] dark:hover:bg-[#242832] dark:hover:text-[#F1F3F7] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#6B7485] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827] dark:text-[#858E9F] dark:hover:bg-[#222630] dark:hover:text-[#F1F3F7]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock & Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[244px]">
        {/* Top Bar (slim 56px, single row) */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E3E6EC] bg-white/95 px-4 backdrop-blur sm:px-6 lg:h-16 lg:px-8 dark:border-[#262B35] dark:bg-[#181B22]/95">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-white shrink-0 lg:hidden">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[17px] font-semibold tracking-tight text-[#111827] sm:text-lg dark:text-[#F1F3F7]">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-[#6B7485] sm:block dark:text-[#858E9F]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerAction}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E6EC] bg-white text-[#525B6B] transition-colors hover:bg-[#F5F6F8] lg:hidden dark:border-[#2D323E] dark:bg-[#1C1F26] dark:text-[#A4ACBA]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (56px height, well under 15% viewport cap) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-[#E3E6EC] bg-white/95 backdrop-blur lg:hidden dark:border-[#262B35] dark:bg-[#181B22]/95"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#2563EB] dark:text-blue-400'
                  : 'text-[#6B7485] dark:text-[#858E9F]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
