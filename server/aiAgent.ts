import { GoogleGenAI } from '@google/genai';
import {
  SUBJECTS,
  type AIToolExecution,
  type AttendanceStatus,
  type ComplaintCategory,
  type ComplaintStatus,
  type ExamName,
  type ObservationType,
  type PendingConfirmationAction,
  type SubjectName,
} from '../shared/types';
import { formatCurrency, getTodayISO } from '../src/utils/calculations';
import {
  buildClassAnalysis,
  buildDashboardSummary,
  enrichStudents,
  resolveStudentByQuery,
} from './analytics';
import {
  addComplaint,
  addObservation,
  createPendingAction,
  getDatabase,
  markStudentAttendance,
  updateComplaintStatus,
  updateStudentMark,
} from './db';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets to enable the StudentOS AI Assistant.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const TOOLS = [
  {
    type: 'function' as const,
    name: 'get_class_overview',
    description:
      'Retrieve current live Class 9-A KPIs including total students, today attendance counts, average academic score, positive observations, discipline incidents, open complaints, and fee collection totals.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'list_students',
    description:
      'List and filter Class 9-A students by search query, today attendance status, fee status, or attention flag.',
    parameters: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Optional name or roll number filter.' },
        fee_status: {
          type: 'string',
          enum: ['all', 'Paid', 'Partial', 'Pending', 'unpaid_any'],
          description: 'Filter students by fee status.',
        },
        today_status: {
          type: 'string',
          enum: ['all', 'present', 'absent', 'late', 'unmarked'],
          description: 'Filter students by today attendance status.',
        },
        needs_attention_only: {
          type: 'boolean',
          description: 'If true, only return students flagged as needing attention.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_student_profile',
    description:
      'Fetch the complete profile of a specific student including personal details, subject marks, attendance history summary, observations, complaints, and fee ledger.',
    parameters: {
      type: 'object',
      properties: {
        student_query: {
          type: 'string',
          description: 'Student name (first or full), roll number (e.g. 09-01), or ID.',
        },
      },
      required: ['student_query'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_attendance_report',
    description:
      'Get attendance breakdown for a specific date (defaults to today) plus list of regularly absent students (attendance below 85%).',
    parameters: {
      type: 'object',
      properties: {
        date: {
          type: 'string',
          description: 'Optional date in YYYY-MM-DD format. Defaults to today.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_observations_and_incidents',
    description:
      'Retrieve observations, positive remarks, achievements, negative remarks, teacher feedback, and discipline incidents filtered by student, type, or time window.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Optional student name or roll number.' },
        type: {
          type: 'string',
          enum: ['all', 'positive', 'negative', 'feedback', 'discipline', 'achievement', 'improvement'],
          description: 'Observation type filter.',
        },
        timeframe: {
          type: 'string',
          enum: ['all', 'today', 'last_7_days', 'this_month', 'last_month'],
          description: 'Date window filter.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_complaints',
    description:
      'Retrieve complaints filtered by date window, student name/roll number, or complaint status.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Optional student name or roll number.' },
        timeframe: {
          type: 'string',
          enum: ['all', 'today', 'last_7_days'],
          description: 'Filter complaints by date.',
        },
        status: {
          type: 'string',
          enum: ['all', 'Open', 'Under Review', 'Resolved'],
          description: 'Filter by complaint status.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_fee_report',
    description:
      'Get fee collection totals and the list of students with pending or partial fees.',
    parameters: {
      type: 'object',
      properties: {
        only_pending: {
          type: 'boolean',
          description: 'If true, only list students with pending balance > 0.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_class_analysis',
    description:
      'Generate a comprehensive Class 9-A analysis including top performers, weak students needing support, subject-wise averages, attendance-vs-academic correlation, regular absentees, and pending fee summary.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'mark_attendance',
    description:
      'Mark a single student as present, absent, or late for a given date (defaults to today). Updates the database immediately.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        status: { type: 'string', enum: ['present', 'absent', 'late'] },
        date: { type: 'string', description: 'Optional YYYY-MM-DD date. Defaults to today.' },
        note: { type: 'string', description: 'Optional reason or attendance note.' },
      },
      required: ['student_query', 'status'],
    },
  },
  {
    type: 'function' as const,
    name: 'add_observation',
    description:
      'Record a behaviour observation, positive remark, negative remark, discipline incident, achievement, teacher feedback, or improvement note for a student.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        type: {
          type: 'string',
          enum: ['positive', 'negative', 'feedback', 'discipline', 'achievement', 'improvement'],
        },
        title: { type: 'string', description: 'Short descriptive headline (3-8 words).' },
        details: { type: 'string', description: 'Full observation description.' },
        date: { type: 'string', description: 'Optional YYYY-MM-DD date. Defaults to today.' },
      },
      required: ['student_query', 'type', 'title', 'details'],
    },
  },
  {
    type: 'function' as const,
    name: 'add_complaint',
    description: 'Log a new complaint against a student.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        category: {
          type: 'string',
          enum: ['Discipline', 'Homework', 'Attendance', 'Peer Conduct', 'Uniform', 'Academic', 'Other'],
        },
        title: { type: 'string', description: 'Short complaint headline.' },
        details: { type: 'string', description: 'Details of the complaint.' },
        date: { type: 'string', description: 'Optional YYYY-MM-DD date. Defaults to today.' },
      },
      required: ['student_query', 'category', 'title', 'details'],
    },
  },
  {
    type: 'function' as const,
    name: 'update_complaint_status',
    description: 'Update an existing complaint status (Open, Under Review, Resolved).',
    parameters: {
      type: 'object',
      properties: {
        complaint_id: { type: 'string', description: 'Complaint ID (e.g. cmp-01).' },
        status: { type: 'string', enum: ['Open', 'Under Review', 'Resolved'] },
        resolution_note: { type: 'string', description: 'Optional resolution note.' },
      },
      required: ['complaint_id', 'status'],
    },
  },
  {
    type: 'function' as const,
    name: 'update_student_marks',
    description:
      'Update a student exam mark for a specific subject and exam (UT1 max 50, Mid-Term max 100, UT2 max 50).',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        subject: { type: 'string', enum: [...SUBJECTS] },
        exam: { type: 'string', enum: ['Unit Test 1', 'Mid-Term', 'Unit Test 2'] },
        score: { type: 'number', description: 'Numeric score within exam maximum.' },
      },
      required: ['student_query', 'subject', 'exam', 'score'],
    },
  },
  {
    type: 'function' as const,
    name: 'request_fee_payment_confirmation',
    description:
      'Prepare a confirmation request to mark a student fee as paid or record a fee payment. ALWAYS use this for fee payment changes so the user confirms before financial records are updated.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        amount: {
          type: 'number',
          description: 'Optional payment amount. Omit to pay the full remaining pending balance.',
        },
        method: {
          type: 'string',
          enum: ['Cash', 'UPI', 'Bank Transfer', 'Card'],
          description: 'Payment method. Defaults to UPI.',
        },
      },
      required: ['student_query'],
    },
  },
  {
    type: 'function' as const,
    name: 'request_delete_student_confirmation',
    description:
      'Prepare a confirmation request to delete a student permanently from Class 9-A. Never delete directly; always call this so the user explicitly confirms.',
    parameters: {
      type: 'object',
      properties: {
        student_query: { type: 'string', description: 'Student name or roll number.' },
        reason: { type: 'string', description: 'Optional reason for removal.' },
      },
      required: ['student_query'],
    },
  },
];

function buildSystemInstruction(): string {
  const today = getTodayISO();
  return `You are StudentOS Assistant, the intelligent operator for Class 9-A.
Today's date is ${today}.

Language & Tone:
- Respond naturally in the same language the user uses (English, Hindi, or Hinglish). Keep Hindi/Hinglish responses crisp, friendly, and written in clean Roman script (unless user writes in Devanagari).
- Be concise, structured, calm, and authoritative like an executive school assistant.
- Use clean Markdown tables, bullet points, and bold labels when summarizing data or analysis.

Strict Grounding & Safety Rules:
1. ALWAYS call the provided tools to read live Class 9-A data or perform actions. NEVER invent student marks, attendance numbers, complaints, fees, or claim an action happened without receiving a successful tool result.
2. If a student query is ambiguous (e.g. "Verma" matches multiple students) or not found, clearly list the matching options and ask the user to clarify before making changes.
3. For financial updates (marking fees paid / recording payments) and deletions (deleting a student), NEVER claim the change is already done. Always call \`request_fee_payment_confirmation\` or \`request_delete_student_confirmation\`, then politely inform the user to click **Confirm & Execute** on the confirmation card below.
4. For everyday operational updates (marking attendance, recording positive/negative observations, discipline incidents, adding complaints, updating complaint status, updating marks), execute the tool directly and confirm exactly what was updated in StudentOS.
5. After answering complex requests like "Class 9 ka complete analysis do", include concrete numbers from the tools (attendance %, academic avg, top performers, weak students, attendance-vs-marks correlation, pending fees, and recommended next steps).`;
}

function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  executions: AIToolExecution[],
  pendingActionsOut: PendingConfirmationAction[]
): Record<string, unknown> {
  const db = getDatabase();
  const today = getTodayISO();
  const enriched = enrichStudents(db, today);

  const resolveOrFail = (
    query: string
  ):
    | { ok: true; student: (typeof enriched)[number] }
    | { ok: false; error: string; message: string; matches?: Array<{ id: string; name: string; rollNumber: string }> } => {
    const res = resolveStudentByQuery(enriched, query);
    if (res.status === 'found') return { ok: true, student: res.student };
    if (res.status === 'ambiguous') {
      return {
        ok: false,
        error: 'ambiguous_student',
        message: `Multiple students match "${query}". Please ask the user to specify one.`,
        matches: res.matches.map((m) => ({
          id: m.id,
          name: m.name,
          rollNumber: m.rollNumber,
        })),
      };
    }
    return {
      ok: false,
      error: 'student_not_found',
      message: `No student found matching "${query}" in Class 9-A.`,
    };
  };

  try {
    switch (name) {
      case 'get_class_overview': {
        const summary = buildDashboardSummary(db, today);
        executions.push({
          toolName: name,
          label: 'Read Class Overview',
          status: 'executed',
          summary: `${summary.totalStudents} students · ${summary.todayAttendancePercentage}% attendance today`,
        });
        return {
          className: summary.className,
          date: summary.date,
          totalStudents: summary.totalStudents,
          presentToday: summary.presentToday,
          absentToday: summary.absentToday,
          lateToday: summary.lateToday,
          unmarkedToday: summary.unmarkedToday,
          todayAttendancePercentage: summary.todayAttendancePercentage,
          overallAttendancePercentage: summary.overallAttendancePercentage,
          averageAcademicScore: summary.averageAcademicScore,
          goodObservationsCount: summary.goodObservationsCount,
          disciplineIncidentsCount: summary.disciplineIncidentsCount,
          openComplaintsCount: summary.openComplaintsCount,
          totalFeesCollected: summary.totalFeesCollected,
          pendingFeesTotal: summary.pendingFeesTotal,
          pendingFeesStudentsCount: summary.pendingFeesStudentsCount,
        };
      }

      case 'list_students': {
        const search = String(args.search ?? '').trim().toLowerCase();
        const feeStatus = String(args.fee_status ?? 'all');
        const todayStatus = String(args.today_status ?? 'all');
        const attentionOnly = Boolean(args.needs_attention_only);

        let list = enriched;
        if (search) {
          list = list.filter(
            (s) =>
              s.name.toLowerCase().includes(search) ||
              s.rollNumber.toLowerCase().includes(search)
          );
        }
        if (feeStatus === 'unpaid_any') {
          list = list.filter((s) => s.metrics.pendingFees > 0);
        } else if (feeStatus !== 'all') {
          list = list.filter((s) => s.metrics.feeStatus === feeStatus);
        }
        if (todayStatus !== 'all') {
          list = list.filter((s) => s.metrics.todayStatus === todayStatus);
        }
        if (attentionOnly) {
          list = list.filter((s) => s.metrics.needsAttention);
        }

        executions.push({
          toolName: name,
          label: 'Filtered Students',
          status: 'executed',
          summary: `Found ${list.length} matching student${list.length === 1 ? '' : 's'}`,
        });

        return {
          count: list.length,
          students: list.map((s) => ({
            id: s.id,
            rollNumber: s.rollNumber,
            name: s.name,
            todayStatus: s.metrics.todayStatus,
            attendancePercentage: s.metrics.attendancePercentage,
            academicAverage: s.metrics.academicAverage,
            grade: s.metrics.grade,
            feeStatus: s.metrics.feeStatus,
            pendingFees: s.metrics.pendingFees,
            openComplaints: s.metrics.openComplaints,
            disciplineIncidents: s.metrics.disciplineIncidents,
          })),
        };
      }

      case 'get_student_profile': {
        const query = String(args.student_query ?? '');
        const resolved = resolveOrFail(query);
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Student Lookup',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const s = resolved.student;
        const obs = db.observations.filter((o) => o.studentId === s.id);
        const cmps = db.complaints.filter((c) => c.studentId === s.id);
        executions.push({
          toolName: name,
          label: 'Loaded Student Profile',
          status: 'executed',
          studentId: s.id,
          studentName: s.name,
          summary: `${s.name} (Roll ${s.rollNumber}) · ${s.metrics.academicAverage}% avg · ${s.metrics.attendancePercentage}% attendance`,
        });
        return {
          id: s.id,
          name: s.name,
          rollNumber: s.rollNumber,
          className: s.className,
          house: s.house,
          dateOfBirth: s.dateOfBirth,
          guardianName: s.guardianName,
          guardianPhone: s.guardianPhone,
          email: s.email,
          address: s.address,
          metrics: s.metrics,
          marks: s.marks,
          fees: {
            total: s.fees.total,
            paid: s.fees.paid,
            pending: s.metrics.pendingFees,
            status: s.metrics.feeStatus,
            recentPayments: s.fees.payments.slice(0, 5),
          },
          observations: obs.slice(0, 10),
          complaints: cmps.slice(0, 10),
          recentAttendance: s.attendance.slice(-10).reverse(),
        };
      }

      case 'get_attendance_report': {
        const date = String(args.date || today);
        const records = enriched.map((s) => {
          const rec = s.attendance.find((r) => r.date === date);
          return {
            name: s.name,
            rollNumber: s.rollNumber,
            status: rec?.status ?? 'unmarked',
            note: rec?.note ?? '',
            overallPercentage: s.metrics.attendancePercentage,
            absentCount: s.metrics.absentCount,
          };
        });
        const present = records.filter((r) => r.status === 'present');
        const absent = records.filter((r) => r.status === 'absent');
        const late = records.filter((r) => r.status === 'late');
        const regularAbsentees = enriched
          .filter((s) => s.metrics.attendancePercentage < 85)
          .sort((a, b) => a.metrics.attendancePercentage - b.metrics.attendancePercentage)
          .map((s) => ({
            name: s.name,
            rollNumber: s.rollNumber,
            attendancePercentage: s.metrics.attendancePercentage,
            absentCount: s.metrics.absentCount,
          }));

        executions.push({
          toolName: name,
          label: 'Attendance Report',
          status: 'executed',
          summary: `${date}: ${present.length} present, ${late.length} late, ${absent.length} absent`,
        });

        return {
          date,
          summary: {
            total: records.length,
            presentCount: present.length,
            lateCount: late.length,
            absentCount: absent.length,
          },
          absentStudents: absent,
          lateStudents: late,
          regularAbsentees,
        };
      }

      case 'get_observations_and_incidents': {
        const studentQuery = args.student_query ? String(args.student_query) : '';
        const typeFilter = String(args.type ?? 'all');
        const timeframe = String(args.timeframe ?? 'all');
        let list = [...db.observations];

        if (studentQuery) {
          const resolved = resolveOrFail(studentQuery);
          if (!resolved.ok) {
            executions.push({
              toolName: name,
              label: 'Student Lookup',
              status: 'clarification',
              summary: resolved.message,
            });
            return resolved;
          }
          list = list.filter((o) => o.studentId === resolved.student.id);
        }

        if (typeFilter !== 'all') {
          list = list.filter((o) => o.type === typeFilter);
        }

        const nowDate = new Date();
        if (timeframe === 'today') {
          list = list.filter((o) => o.date === today);
        } else if (timeframe === 'last_7_days') {
          const cutoff = new Date(nowDate);
          cutoff.setDate(cutoff.getDate() - 7);
          const cutoffStr = getTodayISO(cutoff);
          list = list.filter((o) => o.date >= cutoffStr);
        } else if (timeframe === 'this_month') {
          const prefix = today.slice(0, 7);
          list = list.filter((o) => o.date.startsWith(prefix));
        } else if (timeframe === 'last_month') {
          const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 1);
          const prefix = getTodayISO(d).slice(0, 7);
          list = list.filter((o) => o.date.startsWith(prefix));
        }

        const studentMap = new Map(enriched.map((s) => [s.id, s]));
        executions.push({
          toolName: name,
          label: 'Loaded Observations',
          status: 'executed',
          summary: `${list.length} record${list.length === 1 ? '' : 's'} matched (${timeframe})`,
        });

        return {
          count: list.length,
          observations: list.map((o) => ({
            ...o,
            studentName: studentMap.get(o.studentId)?.name ?? 'Unknown',
            rollNumber: studentMap.get(o.studentId)?.rollNumber ?? '—',
          })),
        };
      }

      case 'get_complaints': {
        const studentQuery = args.student_query ? String(args.student_query) : '';
        const timeframe = String(args.timeframe ?? 'all');
        const statusFilter = String(args.status ?? 'all');
        let list = [...db.complaints];

        if (studentQuery) {
          const resolved = resolveOrFail(studentQuery);
          if (!resolved.ok) {
            executions.push({
              toolName: name,
              label: 'Student Lookup',
              status: 'clarification',
              summary: resolved.message,
            });
            return resolved;
          }
          list = list.filter((c) => c.studentId === resolved.student.id);
        }
        if (timeframe === 'today') {
          list = list.filter((c) => c.date === today);
        } else if (timeframe === 'last_7_days') {
          const cutoff = new Date();
          cutoff.setDate(cutoff.getDate() - 7);
          list = list.filter((c) => c.date >= getTodayISO(cutoff));
        }
        if (statusFilter !== 'all') {
          list = list.filter((c) => c.status === statusFilter);
        }

        const studentMap = new Map(enriched.map((s) => [s.id, s]));
        executions.push({
          toolName: name,
          label: 'Loaded Complaints',
          status: 'executed',
          summary: `${list.length} complaint${list.length === 1 ? '' : 's'} found`,
        });

        return {
          count: list.length,
          complaints: list.map((c) => ({
            ...c,
            studentName: studentMap.get(c.studentId)?.name ?? 'Unknown',
            rollNumber: studentMap.get(c.studentId)?.rollNumber ?? '—',
          })),
        };
      }

      case 'get_fee_report': {
        const onlyPending = args.only_pending !== false;
        const studentsList = onlyPending
          ? enriched.filter((s) => s.metrics.pendingFees > 0)
          : enriched;
        const totalExpected = enriched.reduce((sum, s) => sum + s.fees.total, 0);
        const totalCollected = enriched.reduce((sum, s) => sum + s.fees.paid, 0);
        const totalPending = enriched.reduce((sum, s) => sum + s.metrics.pendingFees, 0);

        executions.push({
          toolName: name,
          label: 'Fee Report',
          status: 'executed',
          summary: `${formatCurrency(totalPending)} pending across ${enriched.filter((s) => s.metrics.pendingFees > 0).length} students`,
        });

        return {
          totalExpected,
          totalCollected,
          totalPending,
          students: studentsList
            .sort((a, b) => b.metrics.pendingFees - a.metrics.pendingFees)
            .map((s) => ({
              id: s.id,
              name: s.name,
              rollNumber: s.rollNumber,
              totalFees: s.fees.total,
              paidFees: s.fees.paid,
              pendingFees: s.metrics.pendingFees,
              feeStatus: s.metrics.feeStatus,
            })),
        };
      }

      case 'get_class_analysis': {
        const analysis = buildClassAnalysis(db, today);
        executions.push({
          toolName: name,
          label: 'Class 9-A Analysis',
          status: 'executed',
          summary: `Avg ${analysis.overview.averageAcademicScore}% · Correlation r=${analysis.attendanceAcademicCorrelation.pearsonR}`,
        });
        return analysis;
      }

      case 'mark_attendance': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Mark Attendance',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const status = String(args.status) as AttendanceStatus;
        const date = String(args.date || today);
        const note = args.note ? String(args.note) : undefined;
        markStudentAttendance(resolved.student.id, date, status, note, 'AI Assistant');
        executions.push({
          toolName: name,
          label: 'Marked Attendance',
          status: 'executed',
          studentId: resolved.student.id,
          studentName: resolved.student.name,
          summary: `${resolved.student.name} marked ${status} for ${date}`,
        });
        return {
          success: true,
          studentId: resolved.student.id,
          studentName: resolved.student.name,
          rollNumber: resolved.student.rollNumber,
          date,
          status,
        };
      }

      case 'add_observation': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Record Observation',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const obs = addObservation(
          {
            studentId: resolved.student.id,
            type: String(args.type) as ObservationType,
            title: String(args.title ?? 'Class observation'),
            details: String(args.details ?? ''),
            date: args.date ? String(args.date) : today,
          },
          'AI Assistant'
        );
        executions.push({
          toolName: name,
          label: 'Recorded Observation',
          status: 'executed',
          studentId: resolved.student.id,
          studentName: resolved.student.name,
          summary: `${obs.type}: ${obs.title} (${resolved.student.name})`,
        });
        return { success: true, observation: obs, studentName: resolved.student.name };
      }

      case 'add_complaint': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Log Complaint',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const cmp = addComplaint(
          {
            studentId: resolved.student.id,
            category: String(args.category) as ComplaintCategory,
            title: String(args.title ?? 'Complaint'),
            details: String(args.details ?? ''),
            date: args.date ? String(args.date) : today,
          },
          'AI Assistant'
        );
        executions.push({
          toolName: name,
          label: 'Logged Complaint',
          status: 'executed',
          studentId: resolved.student.id,
          studentName: resolved.student.name,
          summary: `${cmp.category}: ${cmp.title} (${resolved.student.name})`,
        });
        return { success: true, complaint: cmp, studentName: resolved.student.name };
      }

      case 'update_complaint_status': {
        const cmp = updateComplaintStatus(
          String(args.complaint_id),
          String(args.status) as ComplaintStatus,
          args.resolution_note ? String(args.resolution_note) : undefined,
          'AI Assistant'
        );
        const stu = enriched.find((s) => s.id === cmp.studentId);
        executions.push({
          toolName: name,
          label: 'Updated Complaint',
          status: 'executed',
          studentId: stu?.id,
          studentName: stu?.name,
          summary: `"${cmp.title}" → ${cmp.status}`,
        });
        return { success: true, complaint: cmp };
      }

      case 'update_student_marks': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Update Marks',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const subject = String(args.subject) as SubjectName;
        const exam = String(args.exam) as ExamName;
        const score = Number(args.score);
        updateStudentMark(resolved.student.id, subject, exam, score, 'AI Assistant');
        const max = exam === 'Mid-Term' ? 100 : 50;
        executions.push({
          toolName: name,
          label: 'Updated Marks',
          status: 'executed',
          studentId: resolved.student.id,
          studentName: resolved.student.name,
          summary: `${subject} (${exam}) set to ${score}/${max} for ${resolved.student.name}`,
        });
        return {
          success: true,
          studentName: resolved.student.name,
          subject,
          exam,
          score,
          max,
        };
      }

      case 'request_fee_payment_confirmation': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Fee Confirmation',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const s = resolved.student;
        if (s.metrics.pendingFees <= 0) {
          executions.push({
            toolName: name,
            label: 'Fee Check',
            status: 'executed',
            studentId: s.id,
            studentName: s.name,
            summary: `${s.name}'s fees are already fully paid`,
          });
          return {
            already_paid: true,
            message: `${s.name} has already paid the full fee of ${formatCurrency(s.fees.total)}.`,
          };
        }
        const requestedAmount =
          args.amount !== undefined && Number(args.amount) > 0
            ? Math.min(s.metrics.pendingFees, Math.round(Number(args.amount)))
            : s.metrics.pendingFees;
        const method = String(args.method || 'UPI');
        const pendingAction = createPendingAction({
          actionType: requestedAmount >= s.metrics.pendingFees ? 'mark_fees_paid' : 'record_fee_payment',
          title:
            requestedAmount >= s.metrics.pendingFees
              ? `Mark ${s.name}'s fees as Paid`
              : `Record ${formatCurrency(requestedAmount)} fee payment`,
          description: `Record a ${method} payment of ${formatCurrency(requestedAmount)} for ${s.name} (Roll ${s.rollNumber}).`,
          impactSummary: `Pending balance will change from ${formatCurrency(s.metrics.pendingFees)} to ${formatCurrency(s.metrics.pendingFees - requestedAmount)}.`,
          studentId: s.id,
          studentName: s.name,
          payload: {
            studentId: s.id,
            amount: requestedAmount,
            method,
          },
        });
        pendingActionsOut.push(pendingAction);
        executions.push({
          toolName: name,
          label: 'Confirmation Requested',
          status: 'awaiting_confirmation',
          studentId: s.id,
          studentName: s.name,
          summary: `Awaiting confirmation to record ${formatCurrency(requestedAmount)} for ${s.name}`,
        });
        return {
          status: 'awaiting_user_confirmation',
          pendingActionId: pendingAction.id,
          summary: pendingAction.description,
          impact: pendingAction.impactSummary,
        };
      }

      case 'request_delete_student_confirmation': {
        const resolved = resolveOrFail(String(args.student_query ?? ''));
        if (!resolved.ok) {
          executions.push({
            toolName: name,
            label: 'Delete Confirmation',
            status: 'clarification',
            summary: resolved.message,
          });
          return resolved;
        }
        const s = resolved.student;
        const pendingAction = createPendingAction({
          actionType: 'delete_student',
          title: `Delete ${s.name} (Roll ${s.rollNumber})`,
          description: `Permanently remove ${s.name} and all linked attendance, marks, observations, and complaints from Class 9-A.${args.reason ? ` Reason: ${String(args.reason)}` : ''}`,
          impactSummary: 'This action permanently deletes the student record and cannot be undone.',
          studentId: s.id,
          studentName: s.name,
          payload: { studentId: s.id },
        });
        pendingActionsOut.push(pendingAction);
        executions.push({
          toolName: name,
          label: 'Confirmation Requested',
          status: 'awaiting_confirmation',
          studentId: s.id,
          studentName: s.name,
          summary: `Awaiting confirmation to delete ${s.name}`,
        });
        return {
          status: 'awaiting_user_confirmation',
          pendingActionId: pendingAction.id,
          summary: pendingAction.description,
        };
      }

      default:
        return { error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution error';
    executions.push({
      toolName: name,
      label: 'Action Error',
      status: 'error',
      summary: message,
    });
    return { error: message };
  }
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export async function runStudentOSAgent(
  message: string,
  history: ChatTurnInput[] = []
): Promise<{
  reply: string;
  toolExecutions: AIToolExecution[];
  pendingAction?: PendingConfirmationAction;
}> {
  const ai = getGeminiClient();
  const systemInstruction = buildSystemInstruction();
  const toolExecutions: AIToolExecution[] = [];
  const pendingActionsOut: PendingConfirmationAction[] = [];

  // Keep concise rolling context from prior chat turns
  const trimmedHistory = history.slice(-8);
  const inputSteps: Array<Record<string, unknown>> = [];

  for (const turn of trimmedHistory) {
    if (turn.role === 'user') {
      inputSteps.push({
        type: 'user_input',
        content: [{ type: 'text', text: turn.content }],
      });
    } else {
      inputSteps.push({
        type: 'model_output',
        content: [{ type: 'text', text: turn.content }],
      });
    }
  }
  inputSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: message }],
  });

  const maxRounds = 5;
  let currentInput: unknown = inputSteps;
  let accumulatedSteps: Array<Record<string, unknown>> = [...inputSteps];
  let finalReply = '';

  for (let round = 0; round < maxRounds; round++) {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: currentInput as never,
      system_instruction: systemInstruction,
      tools: TOOLS,
      store: false,
    });

    const steps = (interaction.steps ?? []) as Array<Record<string, unknown>>;
    accumulatedSteps = [...accumulatedSteps, ...steps];

    const functionCalls = steps.filter((step) => step.type === 'function_call') as Array<{
      type: 'function_call';
      id: string;
      name: string;
      arguments?: Record<string, unknown>;
    }>;

    if (functionCalls.length === 0) {
      finalReply = interaction.output_text?.trim() || 'Completed your request.';
      break;
    }

    const resultSteps = functionCalls.map((call) => {
      const output = executeToolCall(
        call.name,
        (call.arguments ?? {}) as Record<string, unknown>,
        toolExecutions,
        pendingActionsOut
      );
      return {
        type: 'function_result' as const,
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(output),
      };
    });

    accumulatedSteps = [...accumulatedSteps, ...resultSteps];
    currentInput = accumulatedSteps;
  }

  if (!finalReply) {
    finalReply = 'I completed the requested checks, please see the executed actions below.';
  }

  return {
    reply: finalReply,
    toolExecutions,
    pendingAction: pendingActionsOut[0],
  };
}
