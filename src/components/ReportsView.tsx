import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { api, type ReportsPayload } from '../utils/api';
import { escapeCSVField, formatCurrency, formatShortDate } from '../utils/calculations';
import type { ThemeMode } from '../hooks/useTheme';

type ReportTab = 'overview' | 'attendance' | 'academics' | 'behaviour' | 'fees';

interface ReportsViewProps {
  theme: ThemeMode;
  refreshSignal: number;
  onOpenStudent: (id: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  theme,
  refreshSignal,
  onOpenStudent,
}) => {
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ReportTab>('overview');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getReports()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSignal]);

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-12 rounded-xl bg-white dark:bg-[#1C1F26]" />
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

  const handleExportCSV = () => {
    const header = [
      'Roll Number',
      'Name',
      'House',
      'Attendance %',
      'Absent Days',
      'Academic Avg %',
      'Grade',
      'Total Fees',
      'Paid Fees',
      'Pending Fees',
      'Fee Status',
      'Open Complaints',
      'Discipline Incidents',
    ];
    const rows = data.students.map((s) => [
      s.rollNumber,
      s.name,
      s.house,
      s.metrics.attendancePercentage,
      s.metrics.absentCount,
      s.metrics.academicAverage,
      s.metrics.grade,
      s.fees.total,
      s.fees.paid,
      s.metrics.pendingFees,
      s.metrics.feeStatus,
      s.metrics.openComplaints,
      s.metrics.disciplineIncidents,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escapeCSVField).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studentos-class9-report-${data.summary.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scatterPoints = data.students.map((s) => ({
    name: s.name,
    attendance: s.metrics.attendancePercentage,
    marks: s.metrics.academicAverage,
  }));

  const feeBreakdown = [
    {
      name: 'Collected',
      value: data.summary.totalFeesCollected,
      color: isDark ? '#4ADE80' : '#16A34A',
    },
    {
      name: 'Pending',
      value: data.summary.pendingFeesTotal,
      color: isDark ? '#FBBF24' : '#D97706',
    },
  ];

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'academics', label: 'Academics' },
    { id: 'behaviour', label: 'Behaviour & Complaints' },
    { id: 'fees', label: 'Fees' },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-[#E3E6EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#262B35] dark:bg-[#1C1F26]">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#111827] text-white dark:bg-[#F1F3F7] dark:text-[#14161B]'
                  : 'text-[#525B6B] hover:bg-[#F5F6F8] dark:text-[#A4ACBA] dark:hover:bg-[#242832]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#D1D5DB] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#14161B] dark:text-[#D1D5DB] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Attendance–Marks Correlation</p>
              <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
                r = {data.analysis.attendanceAcademicCorrelation.pearsonR}
              </p>
              <p className="mt-1 text-xs text-[#525B6B] dark:text-[#A4ACBA]">
                {data.analysis.attendanceAcademicCorrelation.pearsonR >= 0.5
                  ? 'Strong positive link'
                  : 'Moderate link'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Strongest Subject</p>
              <p className="font-display mt-1.5 text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
                {data.analysis.strongestSubject?.subject}
              </p>
              <p className="font-mono-num mt-1 text-xs text-[#15803D] dark:text-emerald-400">
                {data.analysis.strongestSubject?.average}% average
              </p>
            </div>
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Needs Academic Support</p>
              <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
                {data.analysis.weakStudents.length} students
              </p>
              <p className="mt-1 text-xs text-[#525B6B] dark:text-[#A4ACBA]">Below 65% average</p>
            </div>
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Fee Collection Rate</p>
              <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#111827] dark:text-[#F1F3F7]">
                {data.summary.totalFeesExpected > 0
                  ? Math.round((data.summary.totalFeesCollected / data.summary.totalFeesExpected) * 100)
                  : 0}
                %
              </p>
              <p className="mt-1 text-xs text-[#525B6B] tabular-nums dark:text-[#A4ACBA]">
                {formatCurrency(data.summary.pendingFeesTotal)} remaining
              </p>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Correlation Scatter */}
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Attendance vs. Academic Score
              </h3>
              <p className="mb-4 text-xs text-[#6B7485] dark:text-[#858E9F]">
                Each dot represents one student in Class 9-A
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis
                      type="number"
                      dataKey="attendance"
                      name="Attendance"
                      domain={[55, 100]}
                      unit="%"
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="marks"
                      name="Academic Avg"
                      domain={[40, 100]}
                      unit="%"
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <ZAxis range={[60, 60]} />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown, name: unknown) => [`${val}%`, String(name)]}
                    />
                    <Scatter isAnimationActive={false} data={scatterPoints} fill={isDark ? '#60A5FA' : '#2563EB'} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Fee Donut */}
            <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Fee Collection Breakdown
              </h3>
              <p className="mb-4 text-xs text-[#6B7485] dark:text-[#858E9F]">
                Expected annual total: {formatCurrency(data.summary.totalFeesExpected)}
              </p>
              <div className="flex flex-col items-center justify-center gap-6 py-2 sm:flex-row sm:gap-10">
                <div className="h-52 w-52 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={feeBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {feeBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v: unknown) => formatCurrency(Number(v))}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-4 text-sm">
                  {feeBreakdown.map((item) => {
                    const pct =
                      data.summary.totalFeesExpected > 0
                        ? Math.round((item.value / data.summary.totalFeesExpected) * 100)
                        : 0;
                    return (
                      <div key={item.name} className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 rounded-sm shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <div>
                          <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                            {item.name} · {pct}%
                          </p>
                          <p className="font-mono-num text-base font-semibold text-[#111827] dark:text-[#F1F3F7]">
                            {formatCurrency(item.value)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Student-wise Complete Table */}
          <div className="overflow-hidden rounded-xl border border-[#E3E6EC] bg-white dark:border-[#262B35] dark:bg-[#1C1F26]">
            <div className="border-b border-[#ECEEF2] px-5 py-4 dark:border-[#262B35]">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Student-Wise Analysis Table
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEEF2] bg-[#FAFBFD] font-medium text-[#6B7485] dark:border-[#262B35] dark:bg-[#181B22] dark:text-[#858E9F]">
                    <th className="py-3 pl-5 pr-3">Roll</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3 text-right">Attendance</th>
                    <th className="py-3 px-3 text-right">Academic Avg</th>
                    <th className="py-3 px-3 text-right">Positive Obs</th>
                    <th className="py-3 px-3 text-right">Open Complaints</th>
                    <th className="py-3 pl-3 pr-5 text-right">Pending Fees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                  {data.students.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8F9FB] dark:hover:bg-[#222630]">
                      <td className="font-mono-num py-3 pl-5 pr-3 text-[#6B7485]">{s.rollNumber}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(s.id)}
                          className="font-medium text-[#111827] hover:text-[#2563EB] dark:text-[#F1F3F7] dark:hover:text-blue-400"
                        >
                          {s.name}
                        </button>
                      </td>
                      <td className="font-mono-num py-3 px-3 text-right">{s.metrics.attendancePercentage}%</td>
                      <td className="font-mono-num py-3 px-3 text-right">
                        {s.metrics.academicAverage}% ({s.metrics.grade})
                      </td>
                      <td className="font-mono-num py-3 px-3 text-right">{s.metrics.positiveObservations}</td>
                      <td className="font-mono-num py-3 px-3 text-right">{s.metrics.openComplaints}</td>
                      <td className="font-mono-num py-3 pl-3 pr-5 text-right">
                        {s.metrics.pendingFees > 0 ? formatCurrency(s.metrics.pendingFees) : 'Paid'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Report Tab */}
      {tab === 'attendance' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-4 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Student Attendance Comparison (%)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...data.students]
                    .sort((a, b) => a.metrics.attendancePercentage - b.metrics.attendancePercentage)
                    .map((s) => ({
                      name: s.name.split(' ')[0],
                      rate: s.metrics.attendancePercentage,
                    }))}
                  margin={{ top: 6, right: 8, left: -18, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 10 }} angle={-35} textAnchor="end" interval={0} />
                  <YAxis domain={[50, 100]} tick={{ fill: axisColor, fontSize: 11 }} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${v}%`, 'Attendance']} />
                  <Bar isAnimationActive={false} dataKey="rate" fill={isDark ? '#3B82F6' : '#2563EB'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Academics Tab */}
      {tab === 'academics' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Top Academic Performers
            </h3>
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {data.analysis.topPerformers.map((p, idx) => (
                <li key={p.rollNumber} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <span className="font-mono-num mr-2 text-xs text-[#6B7485]">#{idx + 1}</span>
                    <span className="font-medium text-[#111827] dark:text-[#F1F3F7]">{p.name}</span>
                    <span className="ml-2 text-xs text-[#6B7485]">Roll {p.rollNumber}</span>
                  </div>
                  <span className="font-mono-num font-semibold text-[#15803D] dark:text-emerald-400">
                    {p.academicAverage}% ({p.grade})
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Students Needing Support (&lt; 65%)
            </h3>
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {data.analysis.weakStudents.map((s) => (
                <li key={s.rollNumber} className="py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#111827] dark:text-[#F1F3F7]">{s.name}</span>
                    <span className="font-mono-num font-semibold text-[#B91C1C] dark:text-red-400">
                      {s.academicAverage}% ({s.grade})
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6B7485] dark:text-[#858E9F]">
                    Attendance {s.attendancePercentage}% · Weakest:{' '}
                    {s.weakestSubjects.map((w) => `${w.subject} (${w.pct}%)`).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Behaviour & Complaints Tab */}
      {tab === 'behaviour' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Behaviour Observations ({data.observations.length})
            </h3>
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {data.observations.slice(0, 12).map((o) => (
                <li key={o.id} className="py-3">
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F7]">
                    {o.studentName} — {o.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7485] dark:text-[#858E9F]">
                    <span className="capitalize">{o.type}</span> · {formatShortDate(o.date)} · {o.recordedBy}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Complaints Overview ({data.complaints.length})
            </h3>
            <ul className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {data.complaints.map((c) => (
                <li key={c.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#111827] dark:text-[#F1F3F7]">
                      {c.studentName} — {c.title}
                    </p>
                    <span
                      className={`shrink-0 text-xs font-medium ${
                        c.status === 'Open'
                          ? 'text-[#B91C1C] dark:text-red-400'
                          : c.status === 'Under Review'
                            ? 'text-[#B45309] dark:text-amber-400'
                            : 'text-[#15803D] dark:text-emerald-400'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6B7485] dark:text-[#858E9F]">
                    {c.category} · {formatShortDate(c.date)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Fees Tab */}
      {tab === 'fees' && (
        <div className="overflow-hidden rounded-xl border border-[#E3E6EC] bg-white dark:border-[#262B35] dark:bg-[#1C1F26]">
          <div className="border-b border-[#ECEEF2] px-5 py-4 dark:border-[#262B35]">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F3F7]">
              Pending Fees List ({data.analysis.pendingFeeStudents.length} students ·{' '}
              {formatCurrency(data.summary.pendingFeesTotal)})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECEEF2] bg-[#FAFBFD] text-xs font-medium text-[#6B7485] dark:border-[#262B35] dark:bg-[#181B22] dark:text-[#858E9F]">
                  <th className="py-3 pl-5 pr-3">Roll</th>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Paid</th>
                  <th className="py-3 pl-3 pr-5 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
                {data.analysis.pendingFeeStudents.map((item) => (
                  <tr key={item.rollNumber}>
                    <td className="font-mono-num py-3 pl-5 pr-3 text-xs text-[#6B7485]">{item.rollNumber}</td>
                    <td className="py-3 px-3 font-medium text-[#111827] dark:text-[#F1F3F7]">{item.name}</td>
                    <td className="py-3 px-3 text-xs text-[#B45309] dark:text-amber-400">{item.status}</td>
                    <td className="font-mono-num py-3 px-3 text-right">{formatCurrency(item.paid)}</td>
                    <td className="font-mono-num py-3 pl-3 pr-5 text-right font-semibold text-[#B91C1C] dark:text-red-400">
                      {formatCurrency(item.pending)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
