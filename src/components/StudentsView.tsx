import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { StudentWithMetrics } from '../../shared/types';
import { formatCurrency, getAvatarTone, getInitials } from '../utils/calculations';

type StudentFilter = 'all' | 'present' | 'absent' | 'pending_fees' | 'attention';
type SortKey = 'rollNumber' | 'name' | 'academicAverage' | 'attendancePercentage' | 'pendingFees';

interface StudentsViewProps {
  students: StudentWithMetrics[];
  loading: boolean;
  onOpenStudent: (id: string) => void;
  onAddClick: () => void;
  onEditStudent: (student: StudentWithMetrics) => void;
  onDeleteStudent: (student: StudentWithMetrics) => void;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  loading,
  onOpenStudent,
  onAddClick,
  onEditStudent,
  onDeleteStudent,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StudentFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('rollNumber');
  const [sortAsc, setSortAsc] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (q) {
          const hit =
            s.name.toLowerCase().includes(q) ||
            s.rollNumber.toLowerCase().includes(q) ||
            s.guardianName.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (filter === 'present') return s.metrics.todayStatus === 'present' || s.metrics.todayStatus === 'late';
        if (filter === 'absent') return s.metrics.todayStatus === 'absent';
        if (filter === 'pending_fees') return s.metrics.pendingFees > 0;
        if (filter === 'attention') return s.metrics.needsAttention;
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'rollNumber') cmp = a.rollNumber.localeCompare(b.rollNumber);
        else if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
        else if (sortKey === 'academicAverage') cmp = a.metrics.academicAverage - b.metrics.academicAverage;
        else if (sortKey === 'attendancePercentage') cmp = a.metrics.attendancePercentage - b.metrics.attendancePercentage;
        else cmp = a.metrics.pendingFees - b.metrics.pendingFees;
        return sortAsc ? cmp : -cmp;
      });
  }, [students, search, filter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === 'rollNumber' || key === 'name');
    }
  };

  const filterTabs: Array<{ id: StudentFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: students.length },
    {
      id: 'present',
      label: 'Present',
      count: students.filter((s) => s.metrics.todayStatus === 'present' || s.metrics.todayStatus === 'late').length,
    },
    { id: 'absent', label: 'Absent', count: students.filter((s) => s.metrics.todayStatus === 'absent').length },
    { id: 'pending_fees', label: 'Pending Fees', count: students.filter((s) => s.metrics.pendingFees > 0).length },
    { id: 'attention', label: 'Needs Attention', count: students.filter((s) => s.metrics.needsAttention).length },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E3E6EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B7485]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, roll number, guardian..."
            aria-label="Search students"
            className="w-full rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] py-2 pr-3 pl-9 text-sm text-[#111827] placeholder:text-[#858E9F] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7]"
          />
        </div>

        <button
          type="button"
          onClick={onAddClick}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Student
        </button>
      </div>

      {/* Filter Segmented Control */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === t.id
                ? 'bg-[#111827] text-white dark:bg-[#F1F3F7] dark:text-[#14161B]'
                : 'bg-white text-[#525B6B] border border-[#E3E6EC] hover:text-[#111827] dark:bg-[#1C1F26] dark:border-[#262B35] dark:text-[#A4ACBA] dark:hover:text-[#F1F3F7]'
            }`}
          >
            {t.label} <span className="ml-1 tabular-nums opacity-75">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Table / Responsive List */}
      <div className="overflow-hidden rounded-xl border border-[#E3E6EC] bg-white dark:border-[#262B35] dark:bg-[#1C1F26]">
        {loading ? (
          <div className="space-y-3 p-5 animate-pulse">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-11 rounded-lg bg-[#F0F2F5] dark:bg-[#242832]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F7]">
              No matching students found
            </p>
            <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
              Try adjusting your search or filter, or add a new student to Class 9-A.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#ECEEF2] bg-[#FAFBFD] text-xs font-medium text-[#6B7485] dark:border-[#262B35] dark:bg-[#181B22] dark:text-[#858E9F]">
                    <th className="py-3 pl-5 pr-3">
                      <button type="button" onClick={() => toggleSort('rollNumber')} className="hover:text-[#111827] dark:hover:text-[#F1F3F7]">
                        Roll {sortKey === 'rollNumber' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button type="button" onClick={() => toggleSort('name')} className="hover:text-[#111827] dark:hover:text-[#F1F3F7]">
                        Student {sortKey === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-3 px-3">Today</th>
                    <th className="py-3 px-3 text-right">
                      <button type="button" onClick={() => toggleSort('attendancePercentage')} className="hover:text-[#111827] dark:hover:text-[#F1F3F7]">
                        Attendance {sortKey === 'attendancePercentage' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button type="button" onClick={() => toggleSort('academicAverage')} className="hover:text-[#111827] dark:hover:text-[#F1F3F7]">
                        Academic Avg {sortKey === 'academicAverage' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button type="button" onClick={() => toggleSort('pendingFees')} className="hover:text-[#111827] dark:hover:text-[#F1F3F7]">
                        Fees {sortKey === 'pendingFees' ? (sortAsc ? '↑' : '↓') : ''}
                      </button>
                    </th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                  {filtered.map((stu) => (
                    <tr
                      key={stu.id}
                      className="transition-colors hover:bg-[#F8F9FB] dark:hover:bg-[#222630]"
                    >
                      <td className="font-mono-num py-3.5 pl-5 pr-3 text-xs text-[#6B7485] dark:text-[#858E9F]">
                        {stu.rollNumber}
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(stu.id)}
                          className="flex items-center gap-3 text-left"
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${getAvatarTone(stu.name)}`}
                          >
                            {getInitials(stu.name)}
                          </div>
                          <div>
                            <p className="font-medium text-[#111827] hover:text-[#2563EB] dark:text-[#F1F3F7] dark:hover:text-blue-400">
                              {stu.name}
                            </p>
                            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                              {stu.guardianName} · {stu.house}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium capitalize">
                        <span
                          className={
                            stu.metrics.todayStatus === 'present'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : stu.metrics.todayStatus === 'late'
                                ? 'text-[#B45309] dark:text-amber-400'
                                : stu.metrics.todayStatus === 'absent'
                                  ? 'text-[#B91C1C] dark:text-red-400'
                                  : 'text-[#6B7485]'
                          }
                        >
                          {stu.metrics.todayStatus}
                        </span>
                      </td>
                      <td className="font-mono-num py-3.5 px-3 text-right text-xs font-medium text-[#111827] dark:text-[#F1F3F7]">
                        {stu.metrics.attendancePercentage}%
                      </td>
                      <td className="font-mono-num py-3.5 px-3 text-right text-xs font-medium text-[#111827] dark:text-[#F1F3F7]">
                        {stu.metrics.academicAverage}%{' '}
                        <span className="text-[#6B7485] dark:text-[#858E9F]">({stu.metrics.grade})</span>
                      </td>
                      <td className="font-mono-num py-3.5 px-3 text-right text-xs">
                        {stu.metrics.pendingFees > 0 ? (
                          <span className="font-medium text-[#B45309] dark:text-amber-400">
                            {formatCurrency(stu.metrics.pendingFees)} due
                          </span>
                        ) : (
                          <span className="font-medium text-[#15803D] dark:text-emerald-400">
                            Paid
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenStudent(stu.id)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditStudent(stu)}
                            aria-label={`Edit ${stu.name}`}
                            className="rounded-lg p-1.5 text-[#6B7485] hover:bg-[#F0F2F5] hover:text-[#111827] dark:hover:bg-[#2B303C] dark:hover:text-[#F1F3F7]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStudent(stu)}
                            aria-label={`Delete ${stu.name}`}
                            className="rounded-lg p-1.5 text-[#6B7485] hover:bg-red-50 hover:text-[#B91C1C] dark:hover:bg-red-500/15 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="divide-y divide-[#ECEEF2] md:hidden dark:divide-[#262B35]">
              {filtered.map((stu) => (
                <li key={stu.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(stu.id)}
                      className="flex min-w-0 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${getAvatarTone(stu.name)}`}
                      >
                        {getInitials(stu.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#111827] dark:text-[#F1F3F7]">
                          {stu.name}
                        </p>
                        <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                          Roll {stu.rollNumber} · {stu.metrics.todayStatus}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStudent(stu.id)}
                      className="text-xs font-medium text-[#2563EB] dark:text-blue-400"
                    >
                      Open
                    </button>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-[#525B6B] tabular-nums dark:text-[#A4ACBA]">
                    <span>Marks: {stu.metrics.academicAverage}%</span>
                    <span>Att: {stu.metrics.attendancePercentage}%</span>
                    <span>
                      {stu.metrics.pendingFees > 0
                        ? `Due: ${formatCurrency(stu.metrics.pendingFees)}`
                        : 'Fees Paid'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
};
