import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  SUBJECTS,
  type ActivityItem,
  type AttendanceStatus,
  type Complaint,
  type ComplaintCategory,
  type ComplaintStatus,
  type ExamName,
  type FeePayment,
  type Observation,
  type ObservationType,
  type PendingConfirmationAction,
  type Student,
  type StudentOSDatabase,
  type SubjectName,
} from '../shared/types';
import { formatCurrency, getTodayISO } from '../src/utils/calculations';
import { createSeedDatabase } from './seed';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'studentos-data')
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'studentos.json');

let memoryDb: StudentOSDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function persist(db: StudentOSDatabase) {
  db.lastUpdated = new Date().toISOString();
  try {
    ensureDir();
    const tempPath = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  } catch (err) {
    console.warn('Database disk persist skipped (in-memory copy updated):', err);
  }
}

export function getDatabase(): StudentOSDatabase {
  if (memoryDb) return memoryDb;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StudentOSDatabase;
      if (parsed && Array.isArray(parsed.students)) {
        memoryDb = {
          ...parsed,
          pendingActions: Array.isArray(parsed.pendingActions) ? parsed.pendingActions : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          observations: Array.isArray(parsed.observations) ? parsed.observations : [],
          complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
        };
        return memoryDb;
      }
    } catch (err) {
      console.error('Failed to read existing database, reseeding:', err);
    }
  }
  const seeded = createSeedDatabase();
  memoryDb = seeded;
  persist(seeded);
  return seeded;
}

export function resetDatabaseToSeed(): StudentOSDatabase {
  const seeded = createSeedDatabase();
  memoryDb = seeded;
  persist(seeded);
  return seeded;
}

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export function logActivity(
  db: StudentOSDatabase,
  entry: Omit<ActivityItem, 'id' | 'timestamp'>
) {
  const item: ActivityItem = {
    id: uid('act'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.activities.unshift(item);
  if (db.activities.length > 80) {
    db.activities = db.activities.slice(0, 80);
  }
}

export interface CreateStudentInput {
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
}

export function createStudent(input: CreateStudentInput, actor: 'Manual' | 'AI Assistant' = 'Manual'): Student {
  const db = getDatabase();
  const duplicateRoll = db.students.find(
    (s) => s.rollNumber.toLowerCase() === input.rollNumber.trim().toLowerCase()
  );
  if (duplicateRoll) {
    throw new Error(`Roll number ${input.rollNumber} is already assigned to ${duplicateRoll.name}.`);
  }
  const now = new Date().toISOString();
  const today = getTodayISO();
  const paid = Math.max(0, Math.min(input.totalFees, input.paidFees ?? 0));
  const student: Student = {
    id: uid('stu'),
    rollNumber: input.rollNumber.trim(),
    name: input.name.trim(),
    className: '9-A',
    gender: input.gender,
    dateOfBirth: input.dateOfBirth,
    guardianName: input.guardianName.trim(),
    guardianPhone: input.guardianPhone.trim(),
    email: input.email.trim(),
    address: input.address.trim(),
    house: input.house,
    marks: SUBJECTS.map((subject) => ({ subject, ut1: 35, midTerm: 70, ut2: 36 })),
    attendance: [{ date: today, status: 'present' }],
    fees: {
      total: input.totalFees,
      paid,
      dueDate: today,
      payments:
        paid > 0
          ? [
              {
                id: uid('pay'),
                amount: paid,
                date: today,
                method: 'Bank Transfer',
                reference: `INIT-${Date.now().toString().slice(-6)}`,
                recordedBy: actor,
              },
            ]
          : [],
    },
    createdAt: now,
    updatedAt: now,
  };
  db.students.push(student);
  logActivity(db, {
    type: 'student',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Added new student ${student.name} (Roll ${student.rollNumber}) to Class 9-A.`,
  });
  persist(db);
  return student;
}

export function updateStudentDetails(
  studentId: string,
  updates: Partial<{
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
  }>,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error('Student not found.');

  if (updates.rollNumber && updates.rollNumber.trim().toLowerCase() !== student.rollNumber.toLowerCase()) {
    const clash = db.students.find(
      (s) => s.id !== studentId && s.rollNumber.toLowerCase() === updates.rollNumber!.trim().toLowerCase()
    );
    if (clash) {
      throw new Error(`Roll number ${updates.rollNumber} is already used by ${clash.name}.`);
    }
    student.rollNumber = updates.rollNumber.trim();
  }
  if (updates.name !== undefined) student.name = updates.name.trim();
  if (updates.gender !== undefined) student.gender = updates.gender;
  if (updates.dateOfBirth !== undefined) student.dateOfBirth = updates.dateOfBirth;
  if (updates.guardianName !== undefined) student.guardianName = updates.guardianName.trim();
  if (updates.guardianPhone !== undefined) student.guardianPhone = updates.guardianPhone.trim();
  if (updates.email !== undefined) student.email = updates.email.trim();
  if (updates.address !== undefined) student.address = updates.address.trim();
  if (updates.house !== undefined) student.house = updates.house;
  if (updates.totalFees !== undefined && updates.totalFees >= 0) {
    student.fees.total = updates.totalFees;
    if (student.fees.paid > student.fees.total) {
      student.fees.paid = student.fees.total;
    }
  }
  student.updatedAt = new Date().toISOString();

  logActivity(db, {
    type: 'student',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Updated profile details for ${student.name}.`,
  });
  persist(db);
  return student;
}

export function deleteStudentById(
  studentId: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const idx = db.students.findIndex((s) => s.id === studentId);
  if (idx === -1) throw new Error('Student not found.');
  const [removed] = db.students.splice(idx, 1);
  db.observations = db.observations.filter((o) => o.studentId !== studentId);
  db.complaints = db.complaints.filter((c) => c.studentId !== studentId);
  logActivity(db, {
    type: 'student',
    actor,
    studentName: removed.name,
    summary: `Removed ${removed.name} (Roll ${removed.rollNumber}) from Class 9-A.`,
  });
  persist(db);
  return removed;
}

export function markStudentAttendance(
  studentId: string,
  date: string,
  status: AttendanceStatus,
  note?: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error('Student not found.');

  const existing = student.attendance.find((r) => r.date === date);
  if (existing) {
    existing.status = status;
    existing.note = note?.trim() || undefined;
  } else {
    student.attendance.push({
      date,
      status,
      note: note?.trim() || undefined,
    });
    student.attendance.sort((a, b) => a.date.localeCompare(b.date));
  }
  student.updatedAt = new Date().toISOString();

  logActivity(db, {
    type: 'attendance',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Marked ${student.name} ${status} for ${date}${note ? ` (${note})` : ''}.`,
  });
  persist(db);
  return student;
}

export function markBulkAttendance(
  date: string,
  status: AttendanceStatus,
  onlyUnmarked = false,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): number {
  const db = getDatabase();
  let updatedCount = 0;
  for (const student of db.students) {
    const existing = student.attendance.find((r) => r.date === date);
    if (onlyUnmarked && existing) continue;
    if (existing) {
      existing.status = status;
    } else {
      student.attendance.push({ date, status });
      student.attendance.sort((a, b) => a.date.localeCompare(b.date));
    }
    student.updatedAt = new Date().toISOString();
    updatedCount++;
  }
  if (updatedCount > 0) {
    logActivity(db, {
      type: 'attendance',
      actor,
      summary: `Bulk marked ${updatedCount} students ${status} for ${date}.`,
    });
    persist(db);
  }
  return updatedCount;
}

export function updateStudentMark(
  studentId: string,
  subject: SubjectName,
  exam: ExamName,
  score: number,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error('Student not found.');
  let entry = student.marks.find((m) => m.subject === subject);
  if (!entry) {
    entry = { subject, ut1: 0, midTerm: 0, ut2: 0 };
    student.marks.push(entry);
  }
  const max = exam === 'Mid-Term' ? 100 : 50;
  const clamped = Math.max(0, Math.min(max, Math.round(score)));
  if (exam === 'Unit Test 1') entry.ut1 = clamped;
  else if (exam === 'Mid-Term') entry.midTerm = clamped;
  else entry.ut2 = clamped;
  student.updatedAt = new Date().toISOString();

  logActivity(db, {
    type: 'academic',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Updated ${student.name}'s ${subject} (${exam}) score to ${clamped}/${max}.`,
  });
  persist(db);
  return student;
}

export function updateStudentAllMarks(
  studentId: string,
  marks: Array<{ subject: SubjectName; ut1: number; midTerm: number; ut2: number }>,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error('Student not found.');
  student.marks = marks.map((m) => ({
    subject: m.subject,
    ut1: Math.max(0, Math.min(50, Math.round(m.ut1))),
    midTerm: Math.max(0, Math.min(100, Math.round(m.midTerm))),
    ut2: Math.max(0, Math.min(50, Math.round(m.ut2))),
  }));
  student.updatedAt = new Date().toISOString();
  logActivity(db, {
    type: 'academic',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Updated academic marks sheet for ${student.name}.`,
  });
  persist(db);
  return student;
}

export function addObservation(
  input: {
    studentId: string;
    type: ObservationType;
    title: string;
    details: string;
    date?: string;
  },
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Observation {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === input.studentId);
  if (!student) throw new Error('Student not found.');
  const obs: Observation = {
    id: uid('obs'),
    studentId: student.id,
    type: input.type,
    title: input.title.trim(),
    details: input.details.trim(),
    date: input.date || getTodayISO(),
    recordedBy: actor,
  };
  db.observations.unshift(obs);
  logActivity(db, {
    type: 'observation',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Recorded ${input.type} observation for ${student.name}: ${obs.title}.`,
  });
  persist(db);
  return obs;
}

export function deleteObservation(
  observationId: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Observation {
  const db = getDatabase();
  const idx = db.observations.findIndex((o) => o.id === observationId);
  if (idx === -1) throw new Error('Observation not found.');
  const [removed] = db.observations.splice(idx, 1);
  const student = db.students.find((s) => s.id === removed.studentId);
  logActivity(db, {
    type: 'observation',
    actor,
    studentId: student?.id,
    studentName: student?.name,
    summary: `Deleted observation "${removed.title}"${student ? ` for ${student.name}` : ''}.`,
  });
  persist(db);
  return removed;
}

export function addComplaint(
  input: {
    studentId: string;
    category: ComplaintCategory;
    title: string;
    details: string;
    date?: string;
    status?: ComplaintStatus;
  },
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Complaint {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === input.studentId);
  if (!student) throw new Error('Student not found.');
  const complaint: Complaint = {
    id: uid('cmp'),
    studentId: student.id,
    category: input.category,
    title: input.title.trim(),
    details: input.details.trim(),
    date: input.date || getTodayISO(),
    status: input.status || 'Open',
    recordedBy: actor,
  };
  db.complaints.unshift(complaint);
  logActivity(db, {
    type: 'complaint',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Logged ${complaint.category.toLowerCase()} complaint for ${student.name}: ${complaint.title}.`,
  });
  persist(db);
  return complaint;
}

export function updateComplaintStatus(
  complaintId: string,
  status: ComplaintStatus,
  resolutionNote?: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Complaint {
  const db = getDatabase();
  const complaint = db.complaints.find((c) => c.id === complaintId);
  if (!complaint) throw new Error('Complaint not found.');
  complaint.status = status;
  if (resolutionNote !== undefined) complaint.resolutionNote = resolutionNote.trim();
  const student = db.students.find((s) => s.id === complaint.studentId);
  logActivity(db, {
    type: 'complaint',
    actor,
    studentId: student?.id,
    studentName: student?.name,
    summary: `Updated complaint "${complaint.title}" to ${status}${student ? ` (${student.name})` : ''}.`,
  });
  persist(db);
  return complaint;
}

export function deleteComplaint(
  complaintId: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Complaint {
  const db = getDatabase();
  const idx = db.complaints.findIndex((c) => c.id === complaintId);
  if (idx === -1) throw new Error('Complaint not found.');
  const [removed] = db.complaints.splice(idx, 1);
  const student = db.students.find((s) => s.id === removed.studentId);
  logActivity(db, {
    type: 'complaint',
    actor,
    studentId: student?.id,
    studentName: student?.name,
    summary: `Removed complaint "${removed.title}"${student ? ` for ${student.name}` : ''}.`,
  });
  persist(db);
  return removed;
}

export function recordFeePayment(
  studentId: string,
  amount: number,
  method: FeePayment['method'] = 'UPI',
  reference?: string,
  actor: 'Manual' | 'AI Assistant' = 'Manual'
): Student {
  const db = getDatabase();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error('Student not found.');
  const pending = Math.max(0, student.fees.total - student.fees.paid);
  if (pending <= 0) {
    throw new Error(`${student.name}'s fees are already fully paid.`);
  }
  const applied = Math.max(1, Math.min(pending, Math.round(amount)));
  const payment: FeePayment = {
    id: uid('pay'),
    amount: applied,
    date: getTodayISO(),
    method,
    reference: reference?.trim() || `PAY-${Date.now().toString().slice(-6)}`,
    recordedBy: actor,
  };
  student.fees.paid += applied;
  student.fees.payments.unshift(payment);
  student.updatedAt = new Date().toISOString();

  const remaining = Math.max(0, student.fees.total - student.fees.paid);
  logActivity(db, {
    type: 'fee',
    actor,
    studentId: student.id,
    studentName: student.name,
    summary: `Recorded ${formatCurrency(applied)} fee payment for ${student.name} (${remaining === 0 ? 'fully paid' : `${formatCurrency(remaining)} remaining`}).`,
  });
  persist(db);
  return student;
}

export function createPendingAction(
  input: Omit<PendingConfirmationAction, 'id' | 'createdAt' | 'status'>
): PendingConfirmationAction {
  const db = getDatabase();
  const action: PendingConfirmationAction = {
    id: uid('pnd'),
    ...input,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
  db.pendingActions.unshift(action);
  if (db.pendingActions.length > 30) {
    db.pendingActions = db.pendingActions.slice(0, 30);
  }
  persist(db);
  return action;
}

export function executePendingAction(
  actionId: string,
  decision: 'confirm' | 'cancel'
): { action: PendingConfirmationAction; message: string } {
  const db = getDatabase();
  const action = db.pendingActions.find((a) => a.id === actionId);
  if (!action) throw new Error('Pending action not found or expired.');
  if (action.status !== 'pending') {
    throw new Error(`This action was already ${action.status}.`);
  }

  if (decision === 'cancel') {
    action.status = 'cancelled';
    persist(db);
    return { action, message: `Cancelled: ${action.title}. No changes were made.` };
  }

  let message = '';
  if (action.actionType === 'delete_student') {
    const removed = deleteStudentById(String(action.payload.studentId), 'AI Assistant');
    message = `Confirmed and deleted ${removed.name} (Roll ${removed.rollNumber}) and their linked records from Class 9-A.`;
  } else if (action.actionType === 'mark_fees_paid' || action.actionType === 'record_fee_payment') {
    const studentId = String(action.payload.studentId);
    const amount = Number(action.payload.amount);
    const method = (action.payload.method as FeePayment['method']) || 'UPI';
    const updated = recordFeePayment(
      studentId,
      amount,
      method,
      `AI-${Date.now().toString().slice(-6)}`,
      'AI Assistant'
    );
    const remaining = Math.max(0, updated.fees.total - updated.fees.paid);
    message = `Confirmed and recorded ${formatCurrency(amount)} payment for ${updated.name}. Pending balance is now ${formatCurrency(remaining)}.`;
  } else if (action.actionType === 'delete_complaint') {
    const removed = deleteComplaint(String(action.payload.complaintId), 'AI Assistant');
    message = `Confirmed and deleted complaint "${removed.title}".`;
  } else if (action.actionType === 'delete_observation') {
    const removed = deleteObservation(String(action.payload.observationId), 'AI Assistant');
    message = `Confirmed and deleted observation "${removed.title}".`;
  }

  // Re-fetch action ref in case nested helpers persisted
  const latest = db.pendingActions.find((a) => a.id === actionId);
  if (latest) latest.status = 'confirmed';
  persist(db);
  return { action: latest ?? action, message };
}
