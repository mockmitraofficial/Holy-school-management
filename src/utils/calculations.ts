import type {
  AttendanceRecord,
  Complaint,
  ComputedStudentMetrics,
  FeeInfo,
  FeeStatus,
  Observation,
  Student,
  SubjectMarks,
} from '../../shared/types';

export function getTodayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function roundToOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeSubjectPercentage(mark: SubjectMarks): number {
  // Total possible across UT1 (50) + Mid-Term (100) + UT2 (50) = 200
  const obtained = mark.ut1 + mark.midTerm + mark.ut2;
  return roundToOne(Math.max(0, Math.min(100, (obtained / 200) * 100)));
}

export function computeAcademicAverage(marks: SubjectMarks[]): number {
  if (!marks.length) return 0;
  const totalPct = marks.reduce((sum, m) => sum + computeSubjectPercentage(m), 0);
  return roundToOne(totalPct / marks.length);
}

export function getGradeLetter(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 40) return 'D';
  return 'E';
}

export function computeAttendanceStats(
  attendance: AttendanceRecord[],
  todayDate: string
): {
  attendancePercentage: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  totalDays: number;
  todayStatus: 'present' | 'absent' | 'late' | 'unmarked';
} {
  const presentCount = attendance.filter((r) => r.status === 'present').length;
  const absentCount = attendance.filter((r) => r.status === 'absent').length;
  const lateCount = attendance.filter((r) => r.status === 'late').length;
  const totalDays = attendance.length;
  // Late counts as attended (0.85 credit would distort clarity; count present+late as attended)
  const attendedCount = presentCount + lateCount;
  const attendancePercentage =
    totalDays > 0 ? roundToOne((attendedCount / totalDays) * 100) : 100;
  const todayRec = attendance.find((r) => r.date === todayDate);
  return {
    attendancePercentage,
    presentCount,
    absentCount,
    lateCount,
    totalDays,
    todayStatus: todayRec ? todayRec.status : 'unmarked',
  };
}

export function computeFeeStatus(fees: FeeInfo): {
  pendingFees: number;
  feeStatus: FeeStatus;
} {
  const pendingFees = Math.max(0, fees.total - fees.paid);
  let feeStatus: FeeStatus = 'Pending';
  if (pendingFees <= 0 && fees.total >= 0) {
    feeStatus = 'Paid';
  } else if (fees.paid > 0) {
    feeStatus = 'Partial';
  }
  return { pendingFees, feeStatus };
}

export function computeStudentMetrics(
  student: Student,
  observations: Observation[],
  complaints: Complaint[],
  todayDate: string
): ComputedStudentMetrics {
  const att = computeAttendanceStats(student.attendance, todayDate);
  const academicAverage = computeAcademicAverage(student.marks);
  const grade = getGradeLetter(academicAverage);
  const fee = computeFeeStatus(student.fees);

  const studentObs = observations.filter((o) => o.studentId === student.id);
  const positiveObservations = studentObs.filter(
    (o) => o.type === 'positive' || o.type === 'achievement' || o.type === 'improvement'
  ).length;
  const negativeObservations = studentObs.filter((o) => o.type === 'negative').length;
  const disciplineIncidents = studentObs.filter((o) => o.type === 'discipline').length;
  const achievements = studentObs.filter((o) => o.type === 'achievement').length;

  const studentComplaints = complaints.filter((c) => c.studentId === student.id);
  const openComplaints = studentComplaints.filter((c) => c.status !== 'Resolved').length;

  const attentionReasons: string[] = [];
  if (academicAverage < 60) {
    attentionReasons.push(`Low marks (${academicAverage}%)`);
  }
  if (att.attendancePercentage < 80) {
    attentionReasons.push(`Low attendance (${att.attendancePercentage}%)`);
  }
  if (disciplineIncidents >= 2) {
    attentionReasons.push(`${disciplineIncidents} discipline incidents`);
  }
  if (openComplaints >= 1) {
    attentionReasons.push(`${openComplaints} open complaint${openComplaints > 1 ? 's' : ''}`);
  }
  if (fee.pendingFees > 0) {
    attentionReasons.push(`Pending fees (${formatCurrency(fee.pendingFees)})`);
  }

  const needsAttention =
    academicAverage < 60 ||
    att.attendancePercentage < 80 ||
    disciplineIncidents >= 2 ||
    openComplaints >= 1;

  return {
    ...att,
    academicAverage,
    grade,
    pendingFees: fee.pendingFees,
    feeStatus: fee.feeStatus,
    positiveObservations,
    negativeObservations,
    disciplineIncidents,
    achievements,
    openComplaints,
    totalComplaints: studentComplaints.length,
    needsAttention,
    attentionReasons,
  };
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthDay(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatRelativeTime(isoString: string): string {
  const then = new Date(isoString).getTime();
  const now = Date.now();
  const diffSec = Math.floor((now - then) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(isoString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function escapeCSVField(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function getAvatarTone(name: string): string {
  const tones = [
    'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    'bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
    'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % tones.length;
  }
  return tones[Math.abs(hash) % tones.length];
}
