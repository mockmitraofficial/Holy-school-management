import type {
  AIChatMessage,
  AIToolExecution,
  AttendanceStatus,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DashboardSummary,
  ExamName,
  FeePayment,
  Observation,
  ObservationType,
  PendingConfirmationAction,
  StudentWithMetrics,
  SubjectName,
} from '../../shared/types';

const TOKEN_STORAGE_KEY = 'studentos_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    const errMsg =
      (data as { error?: string }).error ||
      (!isJson && (res.status === 404 || res.status === 405)
        ? `Backend API not reachable (${res.status}). Ensure /api serverless routes are deployed.`
        : `Request failed (${res.status})`);
    const error = new Error(errMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  if (!isJson) {
    throw new Error('Backend API returned an unexpected non-JSON response. Please check deployment routing.');
  }
  return data as T;
}

export interface ReportsPayload {
  analysis: {
    overview: Record<string, number | string>;
    topPerformers: Array<{
      name: string;
      rollNumber: string;
      academicAverage: number;
      grade: string;
      attendancePercentage: number;
    }>;
    weakStudents: Array<{
      name: string;
      rollNumber: string;
      academicAverage: number;
      grade: string;
      attendancePercentage: number;
      weakestSubjects: Array<{ subject: string; pct: number }>;
    }>;
    regularAbsentees: Array<{
      name: string;
      rollNumber: string;
      attendancePercentage: number;
      absentCount: number;
      academicAverage: number;
    }>;
    subjectPerformance: Array<{
      subject: string;
      average: number;
      ut1Avg: number;
      midTermAvg: number;
      ut2Avg: number;
    }>;
    strongestSubject?: { subject: string; average: number };
    weakestSubject?: { subject: string; average: number };
    attendanceAcademicCorrelation: {
      pearsonR: number;
      highAttendance90Plus: { count: number; avgAcademicScore: number };
      moderateAttendance80to89: { count: number; avgAcademicScore: number };
      lowAttendanceBelow80: { count: number; avgAcademicScore: number };
    };
    pendingFeeStudents: Array<{
      name: string;
      rollNumber: string;
      paid: number;
      pending: number;
      status: string;
    }>;
  };
  summary: DashboardSummary;
  students: StudentWithMetrics[];
  observations: Array<Observation & { studentName: string; rollNumber: string }>;
  complaints: Array<Complaint & { studentName: string; rollNumber: string }>;
}

export interface AttendanceRosterItem {
  studentId: string;
  rollNumber: string;
  name: string;
  house: string;
  overallPercentage: number;
  absentCount: number;
  status: AttendanceStatus | 'unmarked';
  note: string;
}

export const api = {
  async login(accessCode: string) {
    const res = await request<{ ok: boolean; token: string; className: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ accessCode }),
      }
    );
    setStoredToken(res.token);
    return res;
  },

  async verifySession() {
    return request<{ authenticated: boolean }>('/api/auth/verify');
  },

  async logout() {
    try {
      await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
    }
  },

  getDashboard() {
    return request<DashboardSummary>('/api/dashboard');
  },

  getReports() {
    return request<ReportsPayload>('/api/reports');
  },

  getStudents() {
    return request<{ students: StudentWithMetrics[] }>('/api/students');
  },

  getStudentProfile(id: string) {
    return request<{
      student: StudentWithMetrics;
      observations: Observation[];
      complaints: Complaint[];
    }>(`/api/students/${encodeURIComponent(id)}`);
  },

  createStudent(payload: {
    name: string;
    rollNumber: string;
    gender: 'Male' | 'Female' | 'Other';
    dateOfBirth: string;
    guardianName: string;
    guardianPhone: string;
    email: string;
    address: string;
    house: 'Blue' | 'Green' | 'Red' | 'Yellow';
    totalFees: number;
    paidFees?: number;
  }) {
    return request<{ student: StudentWithMetrics }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStudent(
    id: string,
    payload: Partial<{
      name: string;
      rollNumber: string;
      gender: 'Male' | 'Female' | 'Other';
      dateOfBirth: string;
      guardianName: string;
      guardianPhone: string;
      email: string;
      address: string;
      house: 'Blue' | 'Green' | 'Red' | 'Yellow';
      totalFees: number;
    }>
  ) {
    return request<{ student: StudentWithMetrics }>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteStudent(id: string) {
    return request<{ ok: boolean; deletedId: string; name: string }>(
      `/api/students/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  getAttendance(date: string) {
    return request<{ date: string; roster: AttendanceRosterItem[] }>(
      `/api/attendance?date=${encodeURIComponent(date)}`
    );
  },

  markAttendance(payload: {
    studentId: string;
    date: string;
    status: AttendanceStatus;
    note?: string;
  }) {
    return request<{ ok: boolean; student: StudentWithMetrics }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  markBulkAttendance(payload: {
    date: string;
    status: AttendanceStatus;
    onlyUnmarked?: boolean;
  }) {
    return request<{ ok: boolean; updatedCount: number }>('/api/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSingleMark(
    studentId: string,
    payload: { subject: SubjectName; exam: ExamName; score: number }
  ) {
    return request<{ ok: boolean; student: StudentWithMetrics }>(
      `/api/students/${encodeURIComponent(studentId)}/marks/single`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  updateAllMarks(
    studentId: string,
    marks: Array<{ subject: SubjectName; ut1: number; midTerm: number; ut2: number }>
  ) {
    return request<{ ok: boolean; student: StudentWithMetrics }>(
      `/api/students/${encodeURIComponent(studentId)}/marks`,
      {
        method: 'PUT',
        body: JSON.stringify({ marks }),
      }
    );
  },

  addObservation(payload: {
    studentId: string;
    type: ObservationType;
    title: string;
    details: string;
    date?: string;
  }) {
    return request<{ observation: Observation }>('/api/observations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteObservation(id: string) {
    return request<{ ok: boolean }>(`/api/observations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  addComplaint(payload: {
    studentId: string;
    category: ComplaintCategory;
    title: string;
    details: string;
    date?: string;
    status?: ComplaintStatus;
  }) {
    return request<{ complaint: Complaint }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateComplaint(
    id: string,
    payload: { status: ComplaintStatus; resolutionNote?: string }
  ) {
    return request<{ complaint: Complaint }>(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteComplaint(id: string) {
    return request<{ ok: boolean }>(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  recordFeePayment(
    studentId: string,
    payload: { amount: number; method?: FeePayment['method']; reference?: string }
  ) {
    return request<{ ok: boolean; student: StudentWithMetrics }>(
      `/api/students/${encodeURIComponent(studentId)}/fees/pay`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  resetDemoData() {
    return request<{ ok: boolean; summary: DashboardSummary }>('/api/demo/reset', {
      method: 'POST',
    });
  },

  sendAIMessage(message: string, history: Array<Pick<AIChatMessage, 'role' | 'content'>>) {
    return request<{
      reply: string;
      toolExecutions: AIToolExecution[];
      pendingAction?: PendingConfirmationAction;
    }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    });
  },

  confirmAIAction(actionId: string, decision: 'confirm' | 'cancel') {
    return request<{ action: PendingConfirmationAction; message: string }>(
      '/api/ai/confirm',
      {
        method: 'POST',
        body: JSON.stringify({ actionId, decision }),
      }
    );
  },
};
