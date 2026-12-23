import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AttendanceStatus,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  FeePayment,
  Observation,
  ObservationType,
  StudentWithMetrics,
  SubjectMarks,
} from '../../shared/types';
import { api } from '../utils/api';
import {
  computeSubjectPercentage,
  formatCurrency,
  formatShortDate,
  getAvatarTone,
  getInitials,
  getTodayISO,
} from '../utils/calculations';
import type { ThemeMode } from '../hooks/useTheme';
import { ConfirmDialog } from './ConfirmDialog';

type ProfileTab = 'overview' | 'academics' | 'attendance' | 'behaviour' | 'complaints' | 'fees';

interface StudentProfileViewProps {
  studentId: string;
  theme: ThemeMode;
  refreshSignal?: number;
  onBack: () => void;
  onEditStudent: (student: StudentWithMetrics) => void;
  onDeleteStudent: (student: StudentWithMetrics) => void;
  onAskAIAboutStudent: (name: string) => void;
  onDataChanged: (toastMsg?: string) => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  studentId,
  theme,
  refreshSignal = 0,
  onBack,
  onEditStudent,
  onDeleteStudent,
  onAskAIAboutStudent,
  onDataChanged,
}) => {
  const [student, setStudent] = useState<StudentWithMetrics | null>(null);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<ProfileTab>('overview');

  // Academics editing state
  const [marksDraft, setMarksDraft] = useState<SubjectMarks[]>([]);
  const [savingMarks, setSavingMarks] = useState(false);

  // Attendance form state
  const [attDate, setAttDate] = useState(getTodayISO());
  const [attNote, setAttNote] = useState('');

  // Observation form state
  const [obsType, setObsType] = useState<ObservationType>('positive');
  const [obsTitle, setObsTitle] = useState('');
  const [obsDetails, setObsDetails] = useState('');
  const [savingObs, setSavingObs] = useState(false);

  // Complaint form state
  const [cmpCategory, setCmpCategory] = useState<ComplaintCategory>('Homework');
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpDetails, setCmpDetails] = useState('');
  const [savingCmp, setSavingCmp] = useState(false);

  // Fee payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<FeePayment['method']>('UPI');
  const [savingPay, setSavingPay] = useState(false);

  // Delete confirmation for nested items
  const [pendingObsDelete, setPendingObsDelete] = useState<Observation | null>(null);
  const [pendingCmpDelete, setPendingCmpDelete] = useState<Complaint | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getStudentProfile(studentId);
      setStudent(data.student);
      setMarksDraft(data.student.marks.map((m) => ({ ...m })));
      setObservations(data.observations);
      setComplaints(data.complaints);
      setPayAmount(data.student.metrics.pendingFees > 0 ? String(data.student.metrics.pendingFees) : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [studentId, refreshSignal]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-xl bg-white dark:bg-[#1C1F26]" />
        <div className="h-12 rounded-xl bg-white dark:bg-[#1C1F26]" />
        <div className="h-72 rounded-xl bg-white dark:bg-[#1C1F26]" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="rounded-xl border border-[#E3E6EC] bg-white p-8 text-center dark:border-[#262B35] dark:bg-[#1C1F26]">
        <p className="text-sm text-[#B91C1C] dark:text-red-400">{error || 'Student not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6EC] px-4 py-2 text-sm font-medium hover:bg-[#F5F6F8] dark:border-[#323846] dark:hover:bg-[#242832]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </button>
      </div>
    );
  }

  const isDark = theme === 'dark';
  const inputCls =
    'w-full rounded-lg border border-[#D6DBE4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7]';

  const handleMarkAttendance = async (status: AttendanceStatus, date = attDate) => {
    try {
      await api.markAttendance({
        studentId: student.id,
        date,
        status,
        note: attNote.trim() || undefined,
      });
      setAttNote('');
      await loadProfile();
      onDataChanged(`Marked ${student.name} ${status} for ${formatShortDate(date)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark attendance.');
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMarks(true);
    try {
      await api.updateAllMarks(student.id, marksDraft);
      await loadProfile();
      onDataChanged(`Saved marks sheet for ${student.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSavingMarks(false);
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsTitle.trim() || !obsDetails.trim()) return;
    setSavingObs(true);
    try {
      await api.addObservation({
        studentId: student.id,
        type: obsType,
        title: obsTitle.trim(),
        details: obsDetails.trim(),
      });
      setObsTitle('');
      setObsDetails('');
      await loadProfile();
      onDataChanged(`Observation added for ${student.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add observation.');
    } finally {
      setSavingObs(false);
    }
  };

  const handleAddComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpTitle.trim() || !cmpDetails.trim()) return;
    setSavingCmp(true);
    try {
      await api.addComplaint({
        studentId: student.id,
        category: cmpCategory,
        title: cmpTitle.trim(),
        details: cmpDetails.trim(),
      });
      setCmpTitle('');
      setCmpDetails('');
      await loadProfile();
      onDataChanged(`Complaint logged for ${student.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add complaint.');
    } finally {
      setSavingCmp(false);
    }
  };

  const handleComplaintStatus = async (cmpId: string, status: ComplaintStatus) => {
    try {
      await api.updateComplaint(cmpId, { status });
      await loadProfile();
      onDataChanged(`Complaint status updated to ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update complaint.');
    }
  };

  const handleFeePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!amount || amount <= 0) return;
    setSavingPay(true);
    try {
      await api.recordFeePayment(student.id, { amount, method: payMethod });
      await loadProfile();
      onDataChanged(`Recorded ${formatCurrency(amount)} payment for ${student.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSavingPay(false);
    }
  };

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'academics', label: 'Academics' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'behaviour', label: `Behaviour (${observations.length})` },
    { id: 'complaints', label: `Complaints (${complaints.length})` },
    { id: 'fees', label: 'Fees' },
  ];

  const todayStatusLabel =
    student.metrics.todayStatus === 'present'
      ? 'Present today'
      : student.metrics.todayStatus === 'absent'
        ? 'Absent today'
        : student.metrics.todayStatus === 'late'
          ? 'Late today'
          : 'Unmarked today';

  return (
    <div className="space-y-5">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525B6B] transition-colors hover:text-[#111827] dark:text-[#A4ACBA] dark:hover:text-[#F1F3F7]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Students
        </button>
      </div>

      {/* Profile Header */}
      <section className="rounded-xl border border-[#E3E6EC] bg-white p-5 sm:p-6 dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-bold ${getAvatarTone(student.name)}`}
            >
              {getInitials(student.name)}
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
                {student.name}
              </h2>
              <p className="mt-1 text-sm text-[#525B6B] dark:text-[#A4ACBA]">
                Roll {student.rollNumber} · Class {student.className} · {student.house} House ·{' '}
                <span
                  className={
                    student.metrics.todayStatus === 'absent'
                      ? 'font-medium text-[#B91C1C] dark:text-red-400'
                      : student.metrics.todayStatus === 'late'
                        ? 'font-medium text-[#B45309] dark:text-amber-400'
                        : 'font-medium text-[#15803D] dark:text-emerald-400'
                  }
                >
                  {todayStatusLabel}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
                Guardian: {student.guardianName} ({student.guardianPhone}) · {student.address}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAskAIAboutStudent(student.name)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
            >
              <Bot className="h-3.5 w-3.5" />
              Ask AI
            </button>
            <button
              type="button"
              onClick={() => onEditStudent(student)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#D1D5DB] dark:hover:bg-[#242832]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDeleteStudent(student)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-red-50 dark:border-red-500/30 dark:bg-[#14161B] dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#ECEEF2] pt-5 sm:grid-cols-4 dark:border-[#262B35]">
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Academic Avg</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {student.metrics.academicAverage}%{' '}
              <span className="text-sm font-medium text-[#6B7485]">({student.metrics.grade})</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Attendance Rate</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {student.metrics.attendancePercentage}%
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Pending Fees</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {formatCurrency(student.metrics.pendingFees)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Observations / Open Complaints</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {student.metrics.positiveObservations} / {student.metrics.openComplaints}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-[#E3E6EC] dark:border-[#262B35]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-[#2563EB] text-[#1D4ED8] dark:border-blue-400 dark:text-blue-300'
                : 'border-transparent text-[#6B7485] hover:text-[#111827] dark:text-[#858E9F] dark:hover:text-[#F1F3F7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Basic Information
            </h3>
            <dl className="mt-4 divide-y divide-[#ECEEF2] text-sm dark:divide-[#262B35]">
              {[
                ['Date of Birth', formatShortDate(student.dateOfBirth)],
                ['Gender', student.gender],
                ['Email', student.email],
                ['Guardian', student.guardianName],
                ['Phone', student.guardianPhone],
                ['House', student.house],
                ['Address', student.address],
                ['Fee Status', `${student.metrics.feeStatus} (${formatCurrency(student.fees.paid)} of ${formatCurrency(student.fees.total)})`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B7485] dark:text-[#858E9F]">{k}</dt>
                  <dd className="text-right font-medium text-[#111827] dark:text-[#F1F3F7]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-5">
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Quick Attendance Today
              </h3>
              <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
                Updates dashboard, roll call, and AI Assistant immediately.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {(['present', 'late', 'absent'] as AttendanceStatus[]).map((st) => {
                  const active = student.metrics.todayStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleMarkAttendance(st, getTodayISO())}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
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
            </div>

            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Subject Performance Snapshot
              </h3>
              <div className="mt-3 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={student.marks.map((m) => ({
                      subject: m.subject === 'Social Studies' ? 'Social St.' : m.subject === 'Computer Science' ? 'Computer' : m.subject,
                      pct: computeSubjectPercentage(m),
                    }))}
                    margin={{ top: 6, right: 6, left: -22, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#262B35' : '#ECEEF2'} vertical={false} />
                    <XAxis dataKey="subject" tick={{ fill: isDark ? '#858E9F' : '#6B7485', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: isDark ? '#858E9F' : '#6B7485', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#1C1F26' : '#FFFFFF',
                        borderColor: isDark ? '#2D323E' : '#E3E6EC',
                        color: isDark ? '#F1F3F7' : '#111827',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar isAnimationActive={false} dataKey="pct" fill={isDark ? '#60A5FA' : '#2563EB'} radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'academics' && (
        <form
          onSubmit={handleSaveMarks}
          className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Subject-wise Examination Marks
              </h3>
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                Edit scores directly and save to recalculate averages and AI reports.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingMarks}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingMarks ? 'Saving...' : 'Save Marks'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECEEF2] text-xs font-medium text-[#6B7485] dark:border-[#262B35] dark:text-[#858E9F]">
                  <th className="py-2.5 pr-4">Subject</th>
                  <th className="py-2.5 px-3 text-right">UT 1 (50)</th>
                  <th className="py-2.5 px-3 text-right">Mid-Term (100)</th>
                  <th className="py-2.5 px-3 text-right">UT 2 (50)</th>
                  <th className="py-2.5 pl-3 text-right">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                {marksDraft.map((row, idx) => (
                  <tr key={row.subject}>
                    <td className="py-3 pr-4 font-medium text-[#111827] dark:text-[#F1F3F7]">
                      {row.subject}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        aria-label={`${row.subject} Unit Test 1`}
                        value={row.ut1}
                        onChange={(e) => {
                          const next = [...marksDraft];
                          next[idx] = { ...next[idx], ut1: Number(e.target.value) };
                          setMarksDraft(next);
                        }}
                        className="font-mono-num w-20 rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] px-2 py-1.5 text-right text-sm dark:border-[#323846] dark:bg-[#14161B]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`${row.subject} Mid-Term`}
                        value={row.midTerm}
                        onChange={(e) => {
                          const next = [...marksDraft];
                          next[idx] = { ...next[idx], midTerm: Number(e.target.value) };
                          setMarksDraft(next);
                        }}
                        className="font-mono-num w-20 rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] px-2 py-1.5 text-right text-sm dark:border-[#323846] dark:bg-[#14161B]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        aria-label={`${row.subject} Unit Test 2`}
                        value={row.ut2}
                        onChange={(e) => {
                          const next = [...marksDraft];
                          next[idx] = { ...next[idx], ut2: Number(e.target.value) };
                          setMarksDraft(next);
                        }}
                        className="font-mono-num w-20 rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] px-2 py-1.5 text-right text-sm dark:border-[#323846] dark:bg-[#14161B]"
                      />
                    </td>
                    <td className="font-mono-num py-3 pl-3 text-right font-semibold text-[#111827] dark:text-[#F1F3F7]">
                      {computeSubjectPercentage(row)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {tab === 'attendance' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Update Attendance
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="prof-att-date" className="mb-1 block text-xs font-medium text-[#6B7485]">
                  Date
                </label>
                <input
                  id="prof-att-date"
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="prof-att-note" className="mb-1 block text-xs font-medium text-[#6B7485]">
                  Note (optional)
                </label>
                <input
                  id="prof-att-note"
                  value={attNote}
                  onChange={(e) => setAttNote(e.target.value)}
                  placeholder="e.g. Medical leave"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                {(['present', 'late', 'absent'] as AttendanceStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleMarkAttendance(st, attDate)}
                    className={`rounded-lg border py-2 text-xs font-semibold capitalize transition-colors ${
                      st === 'present'
                        ? 'border-emerald-200 bg-emerald-50 text-[#15803D] hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : st === 'late'
                          ? 'border-amber-200 bg-amber-50 text-[#B45309] hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 lg:col-span-2 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Attendance History
              </h3>
              <p className="text-xs text-[#6B7485] tabular-nums dark:text-[#858E9F]">
                {student.metrics.presentCount} present · {student.metrics.lateCount} late · {student.metrics.absentCount} absent
              </p>
            </div>
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-white dark:bg-[#1C1F26]">
                  <tr className="border-b border-[#ECEEF2] text-xs font-medium text-[#6B7485] dark:border-[#262B35] dark:text-[#858E9F]">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                  {[...student.attendance].reverse().map((rec) => (
                    <tr key={rec.date}>
                      <td className="py-2.5 pr-3 tabular-nums text-[#111827] dark:text-[#F1F3F7]">
                        {formatShortDate(rec.date)}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-medium capitalize ${
                          rec.status === 'present'
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : rec.status === 'late'
                              ? 'text-[#B45309] dark:text-amber-400'
                              : 'text-[#B91C1C] dark:text-red-400'
                        }`}
                      >
                        {rec.status}
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-[#6B7485] dark:text-[#858E9F]">
                        {rec.note || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'behaviour' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <form
            onSubmit={handleAddObservation}
            className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]"
          >
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Add Observation
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="obs-type" className="mb-1 block text-xs font-medium text-[#6B7485]">Type</label>
                <select
                  id="obs-type"
                  value={obsType}
                  onChange={(e) => setObsType(e.target.value as ObservationType)}
                  className={inputCls}
                >
                  <option value="positive">Positive Observation</option>
                  <option value="achievement">Achievement</option>
                  <option value="improvement">Improvement</option>
                  <option value="feedback">Teacher Feedback</option>
                  <option value="negative">Negative Observation</option>
                  <option value="discipline">Discipline Incident</option>
                </select>
              </div>
              <div>
                <label htmlFor="obs-title" className="mb-1 block text-xs font-medium text-[#6B7485]">Headline</label>
                <input
                  id="obs-title"
                  required
                  value={obsTitle}
                  onChange={(e) => setObsTitle(e.target.value)}
                  placeholder="e.g. Excellent presentation"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="obs-details" className="mb-1 block text-xs font-medium text-[#6B7485]">Details</label>
                <textarea
                  id="obs-details"
                  required
                  rows={3}
                  value={obsDetails}
                  onChange={(e) => setObsDetails(e.target.value)}
                  placeholder="Describe the observation..."
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={savingObs}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {savingObs ? 'Recording...' : 'Record Observation'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 lg:col-span-2 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Observations, Achievements & Incidents
            </h3>
            {observations.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
                No observations recorded for {student.name} yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                {observations.map((obs) => (
                  <li key={obs.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F7]">
                        {obs.title}
                      </p>
                      <p className="mt-1 text-xs text-[#525B6B] dark:text-[#A4ACBA]">
                        {obs.details}
                      </p>
                      <p className="mt-1.5 text-xs text-[#6B7485] dark:text-[#858E9F]">
                        <span
                          className={`font-medium capitalize ${
                            obs.type === 'discipline' || obs.type === 'negative'
                              ? 'text-[#B91C1C] dark:text-red-400'
                              : obs.type === 'feedback'
                                ? 'text-[#525B6B] dark:text-[#A4ACBA]'
                                : 'text-[#15803D] dark:text-emerald-400'
                          }`}
                        >
                          {obs.type}
                        </span>{' '}
                        · {formatShortDate(obs.date)} · {obs.recordedBy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingObsDelete(obs)}
                      aria-label={`Delete observation ${obs.title}`}
                      className="rounded-lg p-1.5 text-[#858E9F] hover:bg-red-50 hover:text-[#B91C1C] dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'complaints' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <form
            onSubmit={handleAddComplaint}
            className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]"
          >
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Log Complaint
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="cmp-category" className="mb-1 block text-xs font-medium text-[#6B7485]">Category</label>
                <select
                  id="cmp-category"
                  value={cmpCategory}
                  onChange={(e) => setCmpCategory(e.target.value as ComplaintCategory)}
                  className={inputCls}
                >
                  {['Discipline', 'Homework', 'Attendance', 'Peer Conduct', 'Uniform', 'Academic', 'Other'].map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cmp-title" className="mb-1 block text-xs font-medium text-[#6B7485]">Title</label>
                <input
                  id="cmp-title"
                  required
                  value={cmpTitle}
                  onChange={(e) => setCmpTitle(e.target.value)}
                  placeholder="Short summary"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="cmp-details" className="mb-1 block text-xs font-medium text-[#6B7485]">Details</label>
                <textarea
                  id="cmp-details"
                  required
                  rows={3}
                  value={cmpDetails}
                  onChange={(e) => setCmpDetails(e.target.value)}
                  placeholder="Full complaint details..."
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={savingCmp}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {savingCmp ? 'Logging...' : 'Log Complaint'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 lg:col-span-2 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Complaint History
            </h3>
            {complaints.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
                No complaints recorded against {student.name}.
              </p>
            ) : (
              <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                {complaints.map((cmp) => (
                  <li key={cmp.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F7]">
                        {cmp.title}
                      </p>
                      <p className="mt-1 text-xs text-[#525B6B] dark:text-[#A4ACBA]">
                        {cmp.details}
                      </p>
                      <p className="mt-1.5 text-xs text-[#6B7485] dark:text-[#858E9F]">
                        {cmp.category} · {formatShortDate(cmp.date)} · {cmp.recordedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for complaint ${cmp.title}`}
                        value={cmp.status}
                        onChange={(e) => handleComplaintStatus(cmp.id, e.target.value as ComplaintStatus)}
                        className="rounded-lg border border-[#D6DBE4] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#111827] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7]"
                      >
                        <option value="Open">Open</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setPendingCmpDelete(cmp)}
                        aria-label={`Delete complaint ${cmp.title}`}
                        className="rounded-lg p-1.5 text-[#858E9F] hover:bg-red-50 hover:text-[#B91C1C] dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'fees' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <form
            onSubmit={handleFeePayment}
            className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]"
          >
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Fee Summary
            </h3>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Total Annual</dt>
                <dd className="font-mono-num font-medium">{formatCurrency(student.fees.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Paid</dt>
                <dd className="font-mono-num font-medium text-[#15803D] dark:text-emerald-400">
                  {formatCurrency(student.fees.paid)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#ECEEF2] pt-2 dark:border-[#262B35]">
                <dt className="font-medium text-[#111827] dark:text-[#F1F3F7]">Pending</dt>
                <dd className="font-mono-num font-semibold text-[#B91C1C] dark:text-red-400">
                  {formatCurrency(student.metrics.pendingFees)}
                </dd>
              </div>
            </dl>

            {student.metrics.pendingFees > 0 ? (
              <div className="mt-5 space-y-3 border-t border-[#ECEEF2] pt-4 dark:border-[#262B35]">
                <div>
                  <label htmlFor="fee-amount" className="mb-1 block text-xs font-medium text-[#6B7485]">
                    Payment Amount (₹)
                  </label>
                  <input
                    id="fee-amount"
                    type="number"
                    min={1}
                    max={student.metrics.pendingFees}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="fee-method" className="mb-1 block text-xs font-medium text-[#6B7485]">
                    Payment Method
                  </label>
                  <select
                    id="fee-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as FeePayment['method'])}
                    className={inputCls}
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="w-full rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingPay ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            ) : (
              <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-center text-xs font-medium text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
                All annual fees are fully paid.
              </p>
            )}
          </form>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 lg:col-span-2 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Payment History
            </h3>
            {student.fees.payments.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#6B7485] dark:text-[#858E9F]">
                No payments recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#ECEEF2] text-xs font-medium text-[#6B7485] dark:border-[#262B35] dark:text-[#858E9F]">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 px-3">Method</th>
                      <th className="py-2 px-3">Reference</th>
                      <th className="py-2 px-3">Source</th>
                      <th className="py-2 pl-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                    {student.fees.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 tabular-nums">{formatShortDate(p.date)}</td>
                        <td className="py-2.5 px-3">{p.method}</td>
                        <td className="font-mono-num py-2.5 px-3 text-xs text-[#6B7485]">{p.reference}</td>
                        <td className="py-2.5 px-3 text-xs text-[#6B7485]">{p.recordedBy}</td>
                        <td className="font-mono-num py-2.5 pl-3 text-right font-semibold text-[#15803D] dark:text-emerald-400">
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingObsDelete)}
        title="Delete observation?"
        description={`Remove "${pendingObsDelete?.title}" from ${student.name}'s profile?`}
        confirmLabel="Delete"
        onCancel={() => setPendingObsDelete(null)}
        onConfirm={async () => {
          if (!pendingObsDelete) return;
          await api.deleteObservation(pendingObsDelete.id);
          setPendingObsDelete(null);
          await loadProfile();
          onDataChanged('Observation removed.');
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingCmpDelete)}
        title="Delete complaint?"
        description={`Remove "${pendingCmpDelete?.title}" from ${student.name}'s record?`}
        confirmLabel="Delete"
        onCancel={() => setPendingCmpDelete(null)}
        onConfirm={async () => {
          if (!pendingCmpDelete) return;
          await api.deleteComplaint(pendingCmpDelete.id);
          setPendingCmpDelete(null);
          await loadProfile();
          onDataChanged('Complaint removed.');
        }}
      />
    </div>
  );
};
