import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronRight,
  FileWarning,
  ThumbsUp,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardSummary } from '../../shared/types';
import { formatCurrency, formatRelativeTime, formatShortDate } from '../utils/calculations';
import type { ThemeMode } from '../hooks/useTheme';

interface HomeDashboardProps {
  summary: DashboardSummary | null;
  loading: boolean;
  theme: ThemeMode;
  onOpenStudent: (studentId: string) => void;
  onLaunchAI: (prompt?: string) => void;
  onNavigateAttendance: () => void;
  onNavigateReports: () => void;
}

const QUICK_AI_PROMPTS = [
  'Class 9 ka complete analysis do',
  'Aaj Rahul ko absent mark karo',
  'Jinki fees pending hai unki list dikhao',
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  summary,
  loading,
  theme,
  onOpenStudent,
  onLaunchAI,
  onNavigateAttendance,
  onNavigateReports,
}) => {
  const [quickPrompt, setQuickPrompt] = useState('');

  if (loading || !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl bg-white dark:bg-[#1C1F26]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-white dark:bg-[#1C1F26]" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-72 rounded-xl bg-white dark:bg-[#1C1F26]" />
          <div className="h-72 rounded-xl bg-white dark:bg-[#1C1F26]" />
        </div>
      </div>
    );
  }

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#262B35' : '#ECEEF2';
  const axisColor = isDark ? '#858E9F' : '#6B7485';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1C1F26' : '#FFFFFF',
    borderColor: isDark ? '#2D323E' : '#E3E6EC',
    color: isDark ? '#F1F3F7' : '#111827',
    borderRadius: '10px',
    fontSize: '12px',
  };

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLaunchAI(quickPrompt.trim() || undefined);
    setQuickPrompt('');
  };

  return (
    <div className="space-y-6">
      {/* AI Quick Command Surface */}
      <section className="rounded-xl border border-[#E3E6EC] bg-white p-5 sm:p-6 dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
              Ask StudentOS anything about Class 9-A
            </h2>
            <p className="mt-1 text-sm text-[#525B6B] dark:text-[#A4ACBA]">
              Retrieve profiles, analyse trends, mark attendance, log observations, or check pending fees in English or Hinglish.
            </p>
          </div>
          <form onSubmit={handlePromptSubmit} className="flex w-full gap-2 lg:max-w-md">
            <div className="relative flex-1">
              <Bot
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7485]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask or command the AI..."
                aria-label="Ask or command StudentOS AI"
                className="w-full rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] py-2.5 pr-3 pl-9 text-sm text-[#111827] transition-colors placeholder:text-[#858E9F] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7] dark:focus:border-blue-400"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Ask AI
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECEEF2] pt-3.5 dark:border-[#262B35]">
          <span className="text-xs font-medium text-[#6B7485] dark:text-[#858E9F]">Try:</span>
          {QUICK_AI_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onLaunchAI(prompt)}
              className="rounded-lg bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-blue-50 hover:text-[#1D4ED8] dark:bg-[#242832] dark:text-[#D1D5DB] dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <p className="text-xs font-medium text-[#6B7485] dark:text-[#858E9F]">Total Students</p>
          <p className="font-mono-num mt-2 text-3xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
            {summary.totalStudents}
          </p>
          <p className="mt-1.5 text-xs text-[#525B6B] dark:text-[#A4ACBA]">
            {summary.className} · {summary.academicYear}
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateAttendance}
          className="group rounded-xl border border-[#E3E6EC] bg-white p-5 text-left transition-colors hover:border-blue-300 dark:border-[#262B35] dark:bg-[#1C1F26] dark:hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#6B7485] dark:text-[#858E9F]">
              Attendance Today
            </p>
            <ChevronRight className="h-4 w-4 text-[#858E9F] transition-transform group-hover:translate-x-0.5" />
          </div>
          <p className="font-mono-num mt-2 text-3xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
            {summary.todayAttendancePercentage}%
          </p>
          <p className="mt-1.5 text-xs text-[#525B6B] tabular-nums dark:text-[#A4ACBA]">
            {summary.presentToday} present · {summary.lateToday} late · {summary.absentToday} absent
          </p>
        </button>

        <button
          type="button"
          onClick={onNavigateReports}
          className="group rounded-xl border border-[#E3E6EC] bg-white p-5 text-left transition-colors hover:border-blue-300 dark:border-[#262B35] dark:bg-[#1C1F26] dark:hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#6B7485] dark:text-[#858E9F]">
              Academic Average
            </p>
            <ChevronRight className="h-4 w-4 text-[#858E9F] transition-transform group-hover:translate-x-0.5" />
          </div>
          <p className="font-mono-num mt-2 text-3xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
            {summary.averageAcademicScore}%
          </p>
          <p className="mt-1.5 text-xs text-[#525B6B] tabular-nums dark:text-[#A4ACBA]">
            Overall avg attendance {summary.overallAttendancePercentage}%
          </p>
        </button>

        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <p className="text-xs font-medium text-[#6B7485] dark:text-[#858E9F]">Pending Fees</p>
          <p className="font-mono-num mt-2 text-3xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
            {formatCurrency(summary.pendingFeesTotal)}
          </p>
          <p className="mt-1.5 text-xs text-[#525B6B] tabular-nums dark:text-[#A4ACBA]">
            {summary.pendingFeesStudentsCount} students · {formatCurrency(summary.totalFeesCollected)} collected
          </p>
        </div>
      </section>

      {/* Secondary Status Strip */}
      <section className="grid grid-cols-2 divide-x divide-y divide-[#ECEEF2] rounded-xl border border-[#E3E6EC] bg-white sm:grid-cols-4 sm:divide-y-0 dark:divide-[#262B35] dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="flex items-center gap-3 p-4">
          <UserCheck className="h-4 w-4 shrink-0 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Present Today</p>
            <p className="font-mono-num text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {summary.presentToday + summary.lateToday}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4">
          <UserX className="h-4 w-4 shrink-0 text-[#B91C1C] dark:text-red-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Absent Today</p>
            <p className="font-mono-num text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {summary.absentToday}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4">
          <ThumbsUp className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Good Observations</p>
            <p className="font-mono-num text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {summary.goodObservationsCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4">
          <FileWarning className="h-4 w-4 shrink-0 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Discipline / Complaints</p>
            <p className="font-mono-num text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {summary.disciplineIncidentsCount} / {summary.openComplaintsCount}
            </p>
          </div>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Attendance Rate Trend
              </h3>
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                Daily percentage over the last 12 school days
              </p>
            </div>
            <span className="font-mono-num text-xs font-medium text-[#15803D] dark:text-emerald-400">
              {summary.overallAttendancePercentage}% avg
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.attendanceTrend} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={isDark ? 0.35 : 0.2} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[50, 100]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [`${value}%`, 'Attendance']}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  isAnimationActive={false}
                  stroke={isDark ? '#60A5FA' : '#2563EB'}
                  strokeWidth={2}
                  fill="url(#attGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Subject Performance Overview
              </h3>
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                Weighted class average across UT1, Mid-Term, and UT2
              </p>
            </div>
            <span className="font-mono-num text-xs font-medium text-[#2563EB] dark:text-blue-400">
              {summary.averageAcademicScore}% class avg
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary.subjectAverages.map((s) => ({
                  ...s,
                  shortName: s.subject === 'Social Studies' ? 'Social St.' : s.subject === 'Computer Science' ? 'Computer' : s.subject,
                }))}
                margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [`${value}%`, 'Class Avg']}
                />
                <Bar
                  dataKey="average"
                  isAnimationActive={false}
                  fill={isDark ? '#3B82F6' : '#2563EB'}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Operational Lists */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Recent Activities */}
        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Recent Activity
            </h3>
            <span className="text-xs text-[#6B7485] dark:text-[#858E9F]">
              Manual & AI updates
            </span>
          </div>
          {summary.recentActivities.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
              No recent activity recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {summary.recentActivities.slice(0, 7).map((act) => (
                <li key={act.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[13px] leading-snug text-[#1F2937] dark:text-[#E5E7EB]">
                      {act.summary}
                    </p>
                    <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
                      {act.actor} · {formatRelativeTime(act.timestamp)}
                    </p>
                  </div>
                  {act.studentId && (
                    <button
                      type="button"
                      onClick={() => onOpenStudent(act.studentId!)}
                      className="shrink-0 text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                    >
                      View
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Complaints */}
        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Recent Complaints & Follow-ups
            </h3>
            <span className="text-xs text-[#6B7485] tabular-nums dark:text-[#858E9F]">
              {summary.openComplaintsCount} open
            </span>
          </div>
          {summary.recentComplaints.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
              No complaints logged for Class 9-A.
            </p>
          ) : (
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {summary.recentComplaints.map((cmp) => (
                <li key={cmp.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(cmp.studentId)}
                      className="text-left text-[13px] font-medium text-[#111827] hover:text-[#2563EB] dark:text-[#F1F3F7] dark:hover:text-blue-400"
                    >
                      {cmp.studentName} — {cmp.title}
                    </button>
                    <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
                      {cmp.category} · {formatShortDate(cmp.date)} ·{' '}
                      <span
                        className={
                          cmp.status === 'Open'
                            ? 'font-medium text-[#B91C1C] dark:text-red-400'
                            : cmp.status === 'Under Review'
                              ? 'font-medium text-[#B45309] dark:text-amber-400'
                              : 'font-medium text-[#15803D] dark:text-emerald-400'
                        }
                      >
                        {cmp.status}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenStudent(cmp.studentId)}
                    className="shrink-0 text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
