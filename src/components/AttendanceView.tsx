import React, { useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import type { AttendanceStatus, StudentWithMetrics } from '../../shared/types';
import { api, type AttendanceRosterItem } from '../utils/api';
import { formatShortDate, getAvatarTone, getInitials, getTodayISO } from '../utils/calculations';

interface AttendanceViewProps {
  students: StudentWithMetrics[];
  onOpenStudent: (id: string) => void;
  onDataChanged: (toastMsg?: string) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  onOpenStudent,
  onDataChanged,
}) => {
  const [date, setDate] = useState(getTodayISO());
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'rollcall' | 'watchlist'>('rollcall');
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadRoster = async (targetDate: string) => {
    setLoading(true);
    try {
      const data = await api.getAttendance(targetDate);
      setRoster(data.roster);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster(date);
  }, [date, students]);

  const handleMark = async (studentId: string, name: string, status: AttendanceStatus, note?: string) => {
    setSavingId(studentId);
    try {
      await api.markAttendance({ studentId, date, status, note });
      setRoster((prev) =>
        prev.map((item) => (item.studentId === studentId ? { ...item, status, note: note ?? item.note } : item))
      );
      onDataChanged(`Marked ${name} ${status} for ${formatShortDate(date)}.`);
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkAllPresent = async () => {
    await api.markBulkAttendance({ date, status: 'present', onlyUnmarked: false });
    await loadRoster(date);
    onDataChanged(`Marked all students present for ${formatShortDate(date)}.`);
  };

  const presentCount = roster.filter((r) => r.status === 'present').length;
  const lateCount = roster.filter((r) => r.status === 'late').length;
  const absentCount = roster.filter((r) => r.status === 'absent').length;
  const unmarkedCount = roster.filter((r) => r.status === 'unmarked').length;
  const markedTotal = presentCount + lateCount + absentCount;
  const rate = markedTotal > 0 ? Math.round(((presentCount + lateCount) / markedTotal) * 1000) / 10 : 0;

  const watchlist = [...students]
    .filter((s) => s.metrics.attendancePercentage < 85)
    .sort((a, b) => a.metrics.attendancePercentage - b.metrics.attendancePercentage);

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E3E6EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg bg-[#F0F2F5] p-1 dark:bg-[#14161B]">
            <button
              type="button"
              onClick={() => setViewMode('rollcall')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'rollcall'
                  ? 'bg-white text-[#111827] shadow-sm dark:bg-[#242832] dark:text-[#F1F3F7]'
                  : 'text-[#6B7485] dark:text-[#858E9F]'
              }`}
            >
              Daily Roll Call
            </button>
            <button
              type="button"
              onClick={() => setViewMode('watchlist')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'watchlist'
                  ? 'bg-white text-[#111827] shadow-sm dark:bg-[#242832] dark:text-[#F1F3F7]'
                  : 'text-[#6B7485] dark:text-[#858E9F]'
              }`}
            >
              Low Attendance ({watchlist.length})
            </button>
          </div>

          {viewMode === 'rollcall' && (
            <input
              type="date"
              aria-label="Attendance date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#111827] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7]"
            />
          )}
        </div>

        {viewMode === 'rollcall' && (
          <button
            type="button"
            onClick={handleBulkAllPresent}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7] dark:hover:bg-[#242832] whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4 text-[#15803D] dark:text-emerald-400" />
            Mark All Present
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ['Attendance Rate', `${rate}%`, 'text-[#2563EB] dark:text-blue-400'],
          ['Present', presentCount, 'text-[#15803D] dark:text-emerald-400'],
          ['Late', lateCount, 'text-[#B45309] dark:text-amber-400'],
          ['Absent', absentCount, 'text-[#B91C1C] dark:text-red-400'],
          ['Unmarked', unmarkedCount, 'text-[#6B7485] dark:text-[#858E9F]'],
        ].map(([label, val, tone]) => (
          <div key={String(label)} className="rounded-xl border border-[#E3E6EC] bg-white p-4 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">{label}</p>
            <p className={`font-mono-num mt-1 text-2xl font-semibold ${tone}`}>{val}</p>
          </div>
        ))}
      </div>

      {viewMode === 'rollcall' ? (
        <div className="overflow-hidden rounded-xl border border-[#E3E6EC] bg-white dark:border-[#262B35] dark:bg-[#1C1F26]">
          {loading ? (
            <div className="space-y-3 p-5 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 rounded-lg bg-[#F0F2F5] dark:bg-[#242832]" />
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {roster.map((item) => (
                <li
                  key={item.studentId}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenStudent(item.studentId)}
                    className="flex items-center gap-3 text-left"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${getAvatarTone(item.name)}`}
                    >
                      {getInitials(item.name)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#111827] hover:text-[#2563EB] dark:text-[#F1F3F7] dark:hover:text-blue-400">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#6B7485] tabular-nums dark:text-[#858E9F]">
                        Roll {item.rollNumber} · Overall {item.overallPercentage}% ({item.absentCount} absent)
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(['present', 'late', 'absent'] as AttendanceStatus[]).map((st) => {
                      const active = item.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={savingId === item.studentId}
                          onClick={() => handleMark(item.studentId, item.name, st)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                            active
                              ? st === 'present'
                                ? 'border-emerald-300 bg-emerald-50 text-[#15803D] dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : st === 'late'
                                  ? 'border-amber-300 bg-amber-50 text-[#B45309] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                                  : 'border-red-300 bg-red-50 text-[#B91C1C] dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300'
                              : 'border-[#E3E6EC] bg-white text-[#525B6B] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#A4ACBA]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
            Students Below 85% Attendance
          </h3>
          {watchlist.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
              All students currently maintain 85% or higher attendance.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {watchlist.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenStudent(s.id)}
                      className="text-sm font-medium text-[#111827] hover:text-[#2563EB] dark:text-[#F1F3F7]"
                    >
                      {s.name}
                    </button>
                    <p className="mt-0.5 text-xs text-[#6B7485] tabular-nums dark:text-[#858E9F]">
                      Roll {s.rollNumber} · {s.metrics.absentCount} absences · Academic avg {s.metrics.academicAverage}%
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-[#B91C1C] dark:text-red-400">
                    {s.metrics.attendancePercentage}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
