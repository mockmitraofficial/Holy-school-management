import express from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { SUBJECTS } from '../shared/types';
import { getTodayISO } from '../src/utils/calculations';
import { buildClassAnalysis, buildDashboardSummary, enrichStudents } from './analytics';
import {
  addComplaint,
  addObservation,
  createStudent,
  deleteComplaint,
  deleteObservation,
  deleteStudentById,
  executePendingAction,
  getDatabase,
  markBulkAttendance,
  markStudentAttendance,
  recordFeePayment,
  resetDatabaseToSeed,
  updateComplaintStatus,
  updateStudentAllMarks,
  updateStudentDetails,
  updateStudentMark,
} from './db';
import { runStudentOSAgent } from './aiAgent';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getDemoAccessCode(): string {
  return (process.env.DEMO_ACCESS_CODE || 'CLASS9')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .toUpperCase();
}

function getSessionSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured) return configured;
  // Deterministic fallback derived from access code so stateless HMAC tokens
  // remain valid across Vercel serverless cold starts and concurrent instances.
  return crypto
    .createHash('sha256')
    .update(`studentos:${getDemoAccessCode()}:session-v1`)
    .digest('hex');
}

function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ cls: '9-A', exp: Date.now() + SESSION_TTL_MS }),
    'utf-8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      exp?: number;
      cls?: string;
    };
    return typeof decoded.exp === 'number' && decoded.exp > Date.now() && decoded.cls === '9-A';
  } catch {
    return false;
  }
}

function extractBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export function createApiApp(): express.Express {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  // Initialize seed database on startup
  getDatabase();

  // Auth middleware for protected /api routes
  function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
    const token = extractBearerToken(req);
    if (!verifySessionToken(token)) {
      res.status(401).json({ error: 'Authentication required. Please enter the demo access code.' });
      return;
    }
    next();
  }

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, className: 'Class 9-A' });
  });

  // Login with simple access code
  const loginSchema = z.object({
    accessCode: z.string().min(1, 'Access code is required'),
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter the access code.' });
      return;
    }
    const entered = parsed.data.accessCode.trim().toUpperCase();
    if (entered !== getDemoAccessCode()) {
      res.status(401).json({ error: 'Incorrect access code. Use the demo code shown below.' });
      return;
    }
    const token = createSessionToken();
    res.json({ ok: true, token, className: 'Class 9-A' });
  });

  app.get('/api/auth/verify', (req, res) => {
    const token = extractBearerToken(req);
    res.json({ authenticated: verifySessionToken(token) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Protected API Routes ---
  app.use('/api', (req, res, next) => {
    if (
      req.path === '/health' ||
      req.path === '/auth/login' ||
      req.path === '/auth/verify' ||
      req.path === '/auth/logout'
    ) {
      next();
      return;
    }
    requireAuth(req, res, next);
  });

  // Dashboard summary
  app.get('/api/dashboard', (_req, res) => {
    const db = getDatabase();
    res.json(buildDashboardSummary(db));
  });

  // Reports & full class analysis
  app.get('/api/reports', (_req, res) => {
    const db = getDatabase();
    const today = getTodayISO();
    const students = enrichStudents(db, today);
    const analysis = buildClassAnalysis(db, today);
    const studentMap = new Map(students.map((s) => [s.id, s]));

    const observations = db.observations.map((o) => ({
      ...o,
      studentName: studentMap.get(o.studentId)?.name ?? 'Unknown',
      rollNumber: studentMap.get(o.studentId)?.rollNumber ?? '—',
    }));
    const complaints = db.complaints.map((c) => ({
      ...c,
      studentName: studentMap.get(c.studentId)?.name ?? 'Unknown',
      rollNumber: studentMap.get(c.studentId)?.rollNumber ?? '—',
    }));

    res.json({
      analysis,
      summary: buildDashboardSummary(db, today),
      students,
      observations,
      complaints,
    });
  });

  // Students list
  app.get('/api/students', (_req, res) => {
    const db = getDatabase();
    res.json({ students: enrichStudents(db) });
  });

  // Single student profile with observations and complaints
  app.get('/api/students/:id', (req, res) => {
    const db = getDatabase();
    const students = enrichStudents(db);
    const student = students.find((s) => s.id === req.params.id);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const observations = db.observations.filter((o) => o.studentId === student.id);
    const complaints = db.complaints.filter((c) => c.studentId === student.id);
    res.json({ student, observations, complaints });
  });

  const createStudentSchema = z.object({
    name: z.string().min(2, 'Name is required').max(80),
    rollNumber: z.string().min(1, 'Roll number is required').max(20),
    gender: z.enum(['Male', 'Female', 'Other']),
    dateOfBirth: z.string().min(4),
    guardianName: z.string().min(2, 'Guardian name is required').max(80),
    guardianPhone: z.string().min(5, 'Phone is required').max(30),
    email: z.string().email('Valid email is required'),
    address: z.string().min(2, 'Address is required').max(160),
    house: z.enum(['Blue', 'Green', 'Red', 'Yellow']),
    totalFees: z.number().min(0).max(500000),
    paidFees: z.number().min(0).max(500000).optional(),
  });

  app.post('/api/students', (req, res) => {
    const parsed = createStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student data.' });
      return;
    }
    try {
      const created = createStudent(parsed.data, 'Manual');
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === created.id);
      res.status(201).json({ student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create student.' });
    }
  });

  const updateStudentSchema = createStudentSchema.partial().omit({ paidFees: true });

  app.put('/api/students/:id', (req, res) => {
    const parsed = updateStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
      return;
    }
    try {
      const updated = updateStudentDetails(req.params.id, parsed.data, 'Manual');
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === updated.id);
      res.json({ student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update student.' });
    }
  });

  app.delete('/api/students/:id', (req, res) => {
    try {
      const removed = deleteStudentById(req.params.id, 'Manual');
      res.json({ ok: true, deletedId: removed.id, name: removed.name });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Failed to delete student.' });
    }
  });

  // Attendance endpoints
  app.get('/api/attendance', (req, res) => {
    const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : getTodayISO();
    const db = getDatabase();
    const students = enrichStudents(db);
    const roster = students.map((s) => {
      const rec = s.attendance.find((r) => r.date === date);
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: s.name,
        house: s.house,
        overallPercentage: s.metrics.attendancePercentage,
        absentCount: s.metrics.absentCount,
        status: rec?.status ?? 'unmarked',
        note: rec?.note ?? '',
      };
    });
    res.json({ date, roster });
  });

  const attendanceSchema = z.object({
    studentId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['present', 'absent', 'late']),
    note: z.string().max(200).optional(),
  });

  app.post('/api/attendance', (req, res) => {
    const parsed = attendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance payload.' });
      return;
    }
    try {
      markStudentAttendance(
        parsed.data.studentId,
        parsed.data.date,
        parsed.data.status,
        parsed.data.note,
        'Manual'
      );
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === parsed.data.studentId);
      res.json({ ok: true, student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to mark attendance.' });
    }
  });

  const bulkAttendanceSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['present', 'absent', 'late']),
    onlyUnmarked: z.boolean().optional(),
  });

  app.post('/api/attendance/bulk', (req, res) => {
    const parsed = bulkAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk attendance payload.' });
      return;
    }
    const updatedCount = markBulkAttendance(
      parsed.data.date,
      parsed.data.status,
      parsed.data.onlyUnmarked ?? false,
      'Manual'
    );
    res.json({ ok: true, updatedCount });
  });

  // Marks update
  const singleMarkSchema = z.object({
    subject: z.enum(SUBJECTS),
    exam: z.enum(['Unit Test 1', 'Mid-Term', 'Unit Test 2']),
    score: z.number().min(0).max(100),
  });

  app.put('/api/students/:id/marks/single', (req, res) => {
    const parsed = singleMarkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marks data.' });
      return;
    }
    try {
      updateStudentMark(req.params.id, parsed.data.subject, parsed.data.exam, parsed.data.score, 'Manual');
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === req.params.id);
      res.json({ ok: true, student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update marks.' });
    }
  });

  const allMarksSchema = z.object({
    marks: z.array(
      z.object({
        subject: z.enum(SUBJECTS),
        ut1: z.number().min(0).max(50),
        midTerm: z.number().min(0).max(100),
        ut2: z.number().min(0).max(50),
      })
    ),
  });

  app.put('/api/students/:id/marks', (req, res) => {
    const parsed = allMarksSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marks sheet payload.' });
      return;
    }
    try {
      updateStudentAllMarks(req.params.id, parsed.data.marks, 'Manual');
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === req.params.id);
      res.json({ ok: true, student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save marks.' });
    }
  });

  // Observations
  const observationSchema = z.object({
    studentId: z.string().min(1),
    type: z.enum(['positive', 'negative', 'feedback', 'discipline', 'achievement', 'improvement']),
    title: z.string().min(2).max(120),
    details: z.string().min(2).max(600),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });

  app.post('/api/observations', (req, res) => {
    const parsed = observationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid observation.' });
      return;
    }
    try {
      const observation = addObservation(parsed.data, 'Manual');
      res.status(201).json({ observation });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add observation.' });
    }
  });

  app.delete('/api/observations/:id', (req, res) => {
    try {
      const removed = deleteObservation(req.params.id, 'Manual');
      res.json({ ok: true, deletedId: removed.id });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Observation not found.' });
    }
  });

  // Complaints
  const complaintSchema = z.object({
    studentId: z.string().min(1),
    category: z.enum(['Discipline', 'Homework', 'Attendance', 'Peer Conduct', 'Uniform', 'Academic', 'Other']),
    title: z.string().min(2).max(120),
    details: z.string().min(2).max(600),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    status: z.enum(['Open', 'Under Review', 'Resolved']).optional(),
  });

  app.post('/api/complaints', (req, res) => {
    const parsed = complaintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid complaint.' });
      return;
    }
    try {
      const complaint = addComplaint(parsed.data, 'Manual');
      res.status(201).json({ complaint });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to log complaint.' });
    }
  });

  const updateComplaintSchema = z.object({
    status: z.enum(['Open', 'Under Review', 'Resolved']),
    resolutionNote: z.string().max(400).optional(),
  });

  app.put('/api/complaints/:id', (req, res) => {
    const parsed = updateComplaintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid complaint status.' });
      return;
    }
    try {
      const complaint = updateComplaintStatus(
        req.params.id,
        parsed.data.status,
        parsed.data.resolutionNote,
        'Manual'
      );
      res.json({ complaint });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Complaint not found.' });
    }
  });

  app.delete('/api/complaints/:id', (req, res) => {
    try {
      const removed = deleteComplaint(req.params.id, 'Manual');
      res.json({ ok: true, deletedId: removed.id });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Complaint not found.' });
    }
  });

  // Fees
  const feePaymentSchema = z.object({
    amount: z.number().positive('Amount must be greater than 0'),
    method: z.enum(['Cash', 'UPI', 'Bank Transfer', 'Card']).optional(),
    reference: z.string().max(60).optional(),
  });

  app.post('/api/students/:id/fees/pay', (req, res) => {
    const parsed = feePaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment.' });
      return;
    }
    try {
      recordFeePayment(
        req.params.id,
        parsed.data.amount,
        parsed.data.method ?? 'UPI',
        parsed.data.reference,
        'Manual'
      );
      const enriched = enrichStudents(getDatabase()).find((s) => s.id === req.params.id);
      res.json({ ok: true, student: enriched });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record payment.' });
    }
  });

  // Reset demo database
  app.post('/api/demo/reset', (_req, res) => {
    const seeded = resetDatabaseToSeed();
    res.json({ ok: true, summary: buildDashboardSummary(seeded) });
  });

  // Activity feed
  app.get('/api/activity', (_req, res) => {
    const db = getDatabase();
    res.json({ activities: db.activities.slice(0, 30) });
  });

  // AI Assistant endpoints
  const aiChatSchema = z.object({
    message: z.string().min(1, 'Please enter a message').max(2000),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string(),
        })
      )
      .optional(),
  });

  app.post('/api/ai/chat', async (req, res) => {
    const parsed = aiChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prompt.' });
      return;
    }
    try {
      const result = await runStudentOSAgent(parsed.data.message, parsed.data.history ?? []);
      res.json(result);
    } catch (err) {
      console.error('AI agent error:', err);
      const msg = err instanceof Error ? err.message : 'AI request failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  const aiConfirmSchema = z.object({
    actionId: z.string().min(1),
    decision: z.enum(['confirm', 'cancel']),
  });

  app.post('/api/ai/confirm', (req, res) => {
    const parsed = aiConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid confirmation payload.' });
      return;
    }
    try {
      const result = executePendingAction(parsed.data.actionId, parsed.data.decision);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Confirmation failed.' });
    }
  });

  // JSON 404 fallback for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
