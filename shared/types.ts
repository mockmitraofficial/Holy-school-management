export type AttendanceStatus = 'present' | 'absent' | 'late';

export type ObservationType =
  | 'positive'
  | 'negative'
  | 'feedback'
  | 'discipline'
  | 'achievement'
  | 'improvement';

export type ComplaintCategory =
  | 'Discipline'
  | 'Homework'
  | 'Attendance'
  | 'Peer Conduct'
  | 'Uniform'
  | 'Academic'
  | 'Other';

export type ComplaintStatus = 'Open' | 'Under Review' | 'Resolved';

export type FeeStatus = 'Paid' | 'Partial' | 'Pending';

export type ExamName = 'Unit Test 1' | 'Mid-Term' | 'Unit Test 2';

export const SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Social Studies',
  'Hindi',
  'Computer Science',
] as const;

export type SubjectName = (typeof SUBJECTS)[number];

export interface SubjectMarks {
  subject: SubjectName;
  ut1: number; // out of 50
  midTerm: number; // out of 100
  ut2: number; // out of 50
}

export interface AttendanceRecord {
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note?: string;
}

export interface Observation {
  id: string;
  studentId: string;
  type: ObservationType;
  title: string;
  details: string;
  date: string; // YYYY-MM-DD
  recordedBy: 'Manual' | 'AI Assistant';
}

export interface Complaint {
  id: string;
  studentId: string;
  category: ComplaintCategory;
  title: string;
  details: string;
  date: string; // YYYY-MM-DD
  status: ComplaintStatus;
  resolutionNote?: string;
  recordedBy: 'Manual' | 'AI Assistant';
}

export interface FeePayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: 'Cash' | 'UPI' | 'Bank Transfer' | 'Card';
  reference: string;
  recordedBy: 'Manual' | 'AI Assistant';
}

export interface FeeInfo {
  total: number;
  paid: number;
  dueDate: string; // YYYY-MM-DD
  payments: FeePayment[];
}

export interface Student {
  id: string;
  rollNumber: string;
  name: string;
  className: string; // Always "9-A"
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  guardianName: string;
  guardianPhone: string;
  email: string;
  address: string;
  house: 'Blue' | 'Green' | 'Red' | 'Yellow';
  marks: SubjectMarks[];
  attendance: AttendanceRecord[];
  fees: FeeInfo;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  timestamp: string; // ISO string
  type:
    | 'attendance'
    | 'academic'
    | 'observation'
    | 'complaint'
    | 'fee'
    | 'student';
  actor: 'Manual' | 'AI Assistant';
  studentId?: string;
  studentName?: string;
  summary: string;
}

export interface PendingConfirmationAction {
  id: string;
  actionType: 'delete_student' | 'mark_fees_paid' | 'record_fee_payment' | 'delete_complaint' | 'delete_observation';
  title: string;
  description: string;
  impactSummary: string;
  studentId?: string;
  studentName?: string;
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'cancelled';
}

export interface StudentOSDatabase {
  version: number;
  lastUpdated: string;
  className: string;
  academicYear: string;
  students: Student[];
  observations: Observation[];
  complaints: Complaint[];
  activities: ActivityItem[];
  pendingActions: PendingConfirmationAction[];
}

export interface ComputedStudentMetrics {
  attendancePercentage: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  totalDays: number;
  todayStatus: AttendanceStatus | 'unmarked';
  academicAverage: number; // 0-100
  grade: string;
  pendingFees: number;
  feeStatus: FeeStatus;
  positiveObservations: number;
  negativeObservations: number;
  disciplineIncidents: number;
  achievements: number;
  openComplaints: number;
  totalComplaints: number;
  needsAttention: boolean;
  attentionReasons: string[];
}

export interface StudentWithMetrics extends Student {
  metrics: ComputedStudentMetrics;
}

export interface DashboardSummary {
  date: string;
  className: string;
  academicYear: string;
  totalStudents: number;
  presentToday: number;
  absentToday: number;
  lateToday: number;
  unmarkedToday: number;
  todayAttendancePercentage: number;
  overallAttendancePercentage: number;
  averageAcademicScore: number;
  goodObservationsCount: number;
  disciplineIncidentsCount: number;
  openComplaintsCount: number;
  totalFeesCollected: number;
  totalFeesExpected: number;
  pendingFeesTotal: number;
  pendingFeesStudentsCount: number;
  attendanceTrend: Array<{
    date: string;
    label: string;
    present: number;
    absent: number;
    late: number;
    rate: number;
  }>;
  subjectAverages: Array<{
    subject: string;
    average: number;
    ut1Avg: number;
    midTermAvg: number;
    ut2Avg: number;
  }>;
  recentActivities: ActivityItem[];
  recentComplaints: Array<Complaint & { studentName: string; rollNumber: string }>;
  attentionStudents: Array<{
    id: string;
    name: string;
    rollNumber: string;
    academicAverage: number;
    attendancePercentage: number;
    pendingFees: number;
    openComplaints: number;
    reasons: string[];
  }>;
}

export interface AIToolExecution {
  toolName: string;
  label: string;
  status: 'executed' | 'awaiting_confirmation' | 'clarification' | 'error';
  studentId?: string;
  studentName?: string;
  summary: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolExecutions?: AIToolExecution[];
  pendingAction?: PendingConfirmationAction;
  error?: boolean;
}
