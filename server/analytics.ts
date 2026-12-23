import {
  SUBJECTS,
  type DashboardSummary,
  type StudentOSDatabase,
  type StudentWithMetrics,
} from '../shared/types';
import {
  computeStudentMetrics,
  formatMonthDay,
  getTodayISO,
  roundToOne,
} from '../src/utils/calculations';

export function enrichStudents(
  db: StudentOSDatabase,
  todayDate: string = getTodayISO()
): StudentWithMetrics[] {
  return db.students
    .map((student) => ({
      ...student,
      metrics: computeStudentMetrics(student, db.observations, db.complaints, todayDate),
    }))
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export type StudentResolution =
  | { status: 'found'; student: StudentWithMetrics }
  | { status: 'ambiguous'; matches: StudentWithMetrics[] }
  | { status: 'not_found' };

export function resolveStudentByQuery(
  students: StudentWithMetrics[],
  query: string
): StudentResolution {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) return { status: 'not_found' };

  // 1. Exact ID or Roll Number
  const exactIdOrRoll = students.find(
    (s) => s.id.toLowerCase() === cleaned || s.rollNumber.toLowerCase() === cleaned
  );
  if (exactIdOrRoll) return { status: 'found', student: exactIdOrRoll };

  // 2. Exact full name
  const exactName = students.find((s) => s.name.toLowerCase() === cleaned);
  if (exactName) return { status: 'found', student: exactName };

  // 3. First name exact match
  const firstMatches = students.filter(
    (s) => s.name.toLowerCase().split(/\s+/)[0] === cleaned
  );
  if (firstMatches.length === 1) return { status: 'found', student: firstMatches[0] };
  if (firstMatches.length > 1) return { status: 'ambiguous', matches: firstMatches };

  // 4. Token/substring match (handles surname like "Verma" or partial names)
  const partialMatches = students.filter(
    (s) =>
      s.name.toLowerCase().includes(cleaned) ||
      s.rollNumber.toLowerCase().includes(cleaned)
  );
  if (partialMatches.length === 1) return { status: 'found', student: partialMatches[0] };
  if (partialMatches.length > 1) return { status: 'ambiguous', matches: partialMatches };

  return { status: 'not_found' };
}

export function computePearsonCorrelation(xs: number[], ys: number[]): number {
  if (xs.length !== ys.length || xs.length < 2) return 0;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Math.round((num / denom) * 100) / 100;
}

export function buildDashboardSummary(
  db: StudentOSDatabase,
  todayDate: string = getTodayISO()
): DashboardSummary {
  const students = enrichStudents(db, todayDate);
  const totalStudents = students.length;

  const presentToday = students.filter((s) => s.metrics.todayStatus === 'present').length;
  const absentToday = students.filter((s) => s.metrics.todayStatus === 'absent').length;
  const lateToday = students.filter((s) => s.metrics.todayStatus === 'late').length;
  const unmarkedToday = students.filter((s) => s.metrics.todayStatus === 'unmarked').length;
  const markedCount = presentToday + absentToday + lateToday;
  const todayAttendancePercentage =
    markedCount > 0 ? roundToOne(((presentToday + lateToday) / markedCount) * 100) : 0;

  const overallAttendancePercentage =
    totalStudents > 0
      ? roundToOne(
          students.reduce((sum, s) => sum + s.metrics.attendancePercentage, 0) / totalStudents
        )
      : 0;

  const averageAcademicScore =
    totalStudents > 0
      ? roundToOne(
          students.reduce((sum, s) => sum + s.metrics.academicAverage, 0) / totalStudents
        )
      : 0;

  const goodObservationsCount = db.observations.filter(
    (o) => o.type === 'positive' || o.type === 'achievement' || o.type === 'improvement'
  ).length;
  const disciplineIncidentsCount = db.observations.filter(
    (o) => o.type === 'discipline'
  ).length;
  const openComplaintsCount = db.complaints.filter((c) => c.status !== 'Resolved').length;

  const totalFeesExpected = students.reduce((sum, s) => sum + s.fees.total, 0);
  const totalFeesCollected = students.reduce((sum, s) => sum + s.fees.paid, 0);
  const pendingFeesTotal = students.reduce((sum, s) => sum + s.metrics.pendingFees, 0);
  const pendingFeesStudentsCount = students.filter((s) => s.metrics.pendingFees > 0).length;

  // Attendance trend across last 12 recorded dates
  const dateSet = new Set<string>();
  for (const s of students) {
    for (const r of s.attendance) dateSet.add(r.date);
  }
  const sortedDates = Array.from(dateSet).sort().slice(-12);
  const attendanceTrend = sortedDates.map((date) => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const s of students) {
      const rec = s.attendance.find((r) => r.date === date);
      if (rec?.status === 'present') present++;
      else if (rec?.status === 'absent') absent++;
      else if (rec?.status === 'late') late++;
    }
    const total = present + absent + late;
    return {
      date,
      label: formatMonthDay(date),
      present,
      absent,
      late,
      rate: total > 0 ? roundToOne(((present + late) / total) * 100) : 0,
    };
  });

  // Subject averages
  const subjectAverages = SUBJECTS.map((subject) => {
    let ut1Sum = 0;
    let midSum = 0;
    let ut2Sum = 0;
    let count = 0;
    for (const s of students) {
      const m = s.marks.find((item) => item.subject === subject);
      if (m) {
        ut1Sum += (m.ut1 / 50) * 100;
        midSum += m.midTerm;
        ut2Sum += (m.ut2 / 50) * 100;
        count++;
      }
    }
    const ut1Avg = count ? roundToOne(ut1Sum / count) : 0;
    const midTermAvg = count ? roundToOne(midSum / count) : 0;
    const ut2Avg = count ? roundToOne(ut2Sum / count) : 0;
    const average = count
      ? roundToOne((ut1Sum * 0.25 + midSum * 0.5 + ut2Sum * 0.25) / count)
      : 0;
    return { subject, average, ut1Avg, midTermAvg, ut2Avg };
  });

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const recentComplaints = [...db.complaints]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)
    .map((c) => {
      const stu = studentMap.get(c.studentId);
      return {
        ...c,
        studentName: stu?.name ?? 'Unknown Student',
        rollNumber: stu?.rollNumber ?? '—',
      };
    });

  const attentionStudents = students
    .filter((s) => s.metrics.needsAttention)
    .sort((a, b) => a.metrics.academicAverage - b.metrics.academicAverage)
    .map((s) => ({
      id: s.id,
      name: s.name,
      rollNumber: s.rollNumber,
      academicAverage: s.metrics.academicAverage,
      attendancePercentage: s.metrics.attendancePercentage,
      pendingFees: s.metrics.pendingFees,
      openComplaints: s.metrics.openComplaints,
      reasons: s.metrics.attentionReasons,
    }));

  const recentActivities = [...db.activities]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 12);

  return {
    date: todayDate,
    className: db.className,
    academicYear: db.academicYear,
    totalStudents,
    presentToday,
    absentToday,
    lateToday,
    unmarkedToday,
    todayAttendancePercentage,
    overallAttendancePercentage,
    averageAcademicScore,
    goodObservationsCount,
    disciplineIncidentsCount,
    openComplaintsCount,
    totalFeesCollected,
    totalFeesExpected,
    pendingFeesTotal,
    pendingFeesStudentsCount,
    attendanceTrend,
    subjectAverages,
    recentActivities,
    recentComplaints,
    attentionStudents,
  };
}

export function buildClassAnalysis(
  db: StudentOSDatabase,
  todayDate: string = getTodayISO()
) {
  const students = enrichStudents(db, todayDate);
  const summary = buildDashboardSummary(db, todayDate);

  const sortedByAcademic = [...students].sort(
    (a, b) => b.metrics.academicAverage - a.metrics.academicAverage
  );
  const topPerformers = sortedByAcademic.slice(0, 5).map((s) => ({
    name: s.name,
    rollNumber: s.rollNumber,
    academicAverage: s.metrics.academicAverage,
    grade: s.metrics.grade,
    attendancePercentage: s.metrics.attendancePercentage,
  }));

  const weakStudents = sortedByAcademic
    .filter((s) => s.metrics.academicAverage < 65)
    .reverse()
    .map((s) => ({
      name: s.name,
      rollNumber: s.rollNumber,
      academicAverage: s.metrics.academicAverage,
      grade: s.metrics.grade,
      attendancePercentage: s.metrics.attendancePercentage,
      weakestSubjects: [...s.marks]
        .map((m) => ({
          subject: m.subject,
          pct: roundToOne(((m.ut1 + m.midTerm + m.ut2) / 200) * 100),
        }))
        .sort((a, b) => a.pct - b.pct)
        .slice(0, 2),
    }));

  const regularAbsentees = [...students]
    .filter((s) => s.metrics.attendancePercentage < 85)
    .sort((a, b) => a.metrics.attendancePercentage - b.metrics.attendancePercentage)
    .map((s) => ({
      name: s.name,
      rollNumber: s.rollNumber,
      attendancePercentage: s.metrics.attendancePercentage,
      absentCount: s.metrics.absentCount,
      academicAverage: s.metrics.academicAverage,
    }));

  const correlation = computePearsonCorrelation(
    students.map((s) => s.metrics.attendancePercentage),
    students.map((s) => s.metrics.academicAverage)
  );

  const highAttGroup = students.filter((s) => s.metrics.attendancePercentage >= 90);
  const midAttGroup = students.filter(
    (s) => s.metrics.attendancePercentage >= 80 && s.metrics.attendancePercentage < 90
  );
  const lowAttGroup = students.filter((s) => s.metrics.attendancePercentage < 80);

  const groupAvg = (group: StudentWithMetrics[]) =>
    group.length
      ? roundToOne(
          group.reduce((sum, s) => sum + s.metrics.academicAverage, 0) / group.length
        )
      : 0;

  const strongestSubject = [...summary.subjectAverages].sort(
    (a, b) => b.average - a.average
  )[0];
  const weakestSubject = [...summary.subjectAverages].sort(
    (a, b) => a.average - b.average
  )[0];

  return {
    overview: {
      className: summary.className,
      date: summary.date,
      totalStudents: summary.totalStudents,
      presentToday: summary.presentToday,
      absentToday: summary.absentToday,
      lateToday: summary.lateToday,
      todayAttendancePercentage: summary.todayAttendancePercentage,
      overallAttendancePercentage: summary.overallAttendancePercentage,
      averageAcademicScore: summary.averageAcademicScore,
      goodObservationsCount: summary.goodObservationsCount,
      disciplineIncidentsCount: summary.disciplineIncidentsCount,
      openComplaintsCount: summary.openComplaintsCount,
      totalFeesCollected: summary.totalFeesCollected,
      totalFeesExpected: summary.totalFeesExpected,
      pendingFeesTotal: summary.pendingFeesTotal,
      pendingFeesStudentsCount: summary.pendingFeesStudentsCount,
    },
    topPerformers,
    weakStudents,
    regularAbsentees,
    subjectPerformance: summary.subjectAverages,
    strongestSubject,
    weakestSubject,
    attendanceAcademicCorrelation: {
      pearsonR: correlation,
      highAttendance90Plus: {
        count: highAttGroup.length,
        avgAcademicScore: groupAvg(highAttGroup),
      },
      moderateAttendance80to89: {
        count: midAttGroup.length,
        avgAcademicScore: groupAvg(midAttGroup),
      },
      lowAttendanceBelow80: {
        count: lowAttGroup.length,
        avgAcademicScore: groupAvg(lowAttGroup),
      },
    },
    pendingFeeStudents: students
      .filter((s) => s.metrics.pendingFees > 0)
      .sort((a, b) => b.metrics.pendingFees - a.metrics.pendingFees)
      .map((s) => ({
        name: s.name,
        rollNumber: s.rollNumber,
        paid: s.fees.paid,
        pending: s.metrics.pendingFees,
        status: s.metrics.feeStatus,
      })),
  };
}
