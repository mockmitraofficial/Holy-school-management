import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassAnalysis,
  buildDashboardSummary,
  computePearsonCorrelation,
  enrichStudents,
  resolveStudentByQuery,
} from './analytics';
import { createSeedDatabase } from './seed';

test('resolveStudentByQuery resolves exact first name, roll number, and detects ambiguity', () => {
  const db = createSeedDatabase();
  const students = enrichStudents(db);

  const rahul = resolveStudentByQuery(students, 'Rahul');
  assert.equal(rahul.status, 'found');
  if (rahul.status === 'found') {
    assert.equal(rahul.student.name, 'Rahul Sharma');
  }

  const byRoll = resolveStudentByQuery(students, '09-02');
  assert.equal(byRoll.status, 'found');
  if (byRoll.status === 'found') {
    assert.equal(byRoll.student.name, 'Aman Gupta');
  }

  const verma = resolveStudentByQuery(students, 'Verma');
  assert.equal(verma.status, 'ambiguous');
  if (verma.status === 'ambiguous') {
    assert.equal(verma.matches.length, 2);
  }

  const missing = resolveStudentByQuery(students, 'Zoya Khan');
  assert.equal(missing.status, 'not_found');
});

test('computePearsonCorrelation returns strong positive correlation for aligned data', () => {
  const r = computePearsonCorrelation([60, 70, 80, 90, 100], [50, 62, 74, 85, 96]);
  assert.ok(r > 0.99);
});

test('buildDashboardSummary reflects real counts from seed database', () => {
  const db = createSeedDatabase();
  const summary = buildDashboardSummary(db);
  assert.equal(summary.totalStudents, 16);
  assert.equal(
    summary.presentToday + summary.absentToday + summary.lateToday + summary.unmarkedToday,
    16
  );
  assert.ok(summary.averageAcademicScore > 50 && summary.averageAcademicScore < 95);
  assert.ok(summary.pendingFeesTotal > 0);
  assert.equal(summary.subjectAverages.length, 6);
});

test('buildClassAnalysis identifies top performers, weak students, and positive attendance correlation', () => {
  const db = createSeedDatabase();
  const analysis = buildClassAnalysis(db);
  assert.equal(analysis.topPerformers.length, 5);
  assert.ok(analysis.weakStudents.length >= 2);
  assert.ok(analysis.attendanceAcademicCorrelation.pearsonR > 0.6);
});
