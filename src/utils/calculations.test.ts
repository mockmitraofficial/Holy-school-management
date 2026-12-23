import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAcademicAverage,
  computeAttendanceStats,
  computeFeeStatus,
  computeStudentMetrics,
  computeSubjectPercentage,
  escapeCSVField,
  getGradeLetter,
} from './calculations';
import type { Student } from '../../shared/types';

test('computeSubjectPercentage calculates percentage out of 200', () => {
  assert.equal(
    computeSubjectPercentage({ subject: 'Mathematics', ut1: 45, midTerm: 85, ut2: 40 }),
    85
  );
  assert.equal(
    computeSubjectPercentage({ subject: 'Science', ut1: 50, midTerm: 100, ut2: 50 }),
    100
  );
});

test('computeAcademicAverage averages across subjects', () => {
  const avg = computeAcademicAverage([
    { subject: 'Mathematics', ut1: 40, midTerm: 80, ut2: 40 }, // 80%
    { subject: 'Science', ut1: 30, midTerm: 60, ut2: 30 }, // 60%
  ]);
  assert.equal(avg, 70);
});

test('getGradeLetter maps percentages accurately', () => {
  assert.equal(getGradeLetter(92), 'A+');
  assert.equal(getGradeLetter(81), 'A');
  assert.equal(getGradeLetter(73), 'B+');
  assert.equal(getGradeLetter(62), 'B');
  assert.equal(getGradeLetter(51), 'C');
  assert.equal(getGradeLetter(41), 'D');
  assert.equal(getGradeLetter(35), 'E');
});

test('computeAttendanceStats counts present, absent, late and today status', () => {
  const stats = computeAttendanceStats(
    [
      { date: '2026-12-20', status: 'present' },
      { date: '2026-12-21', status: 'late' },
      { date: '2026-12-22', status: 'absent' },
      { date: '2026-12-23', status: 'absent' },
    ],
    '2026-12-23'
  );
  assert.equal(stats.presentCount, 1);
  assert.equal(stats.lateCount, 1);
  assert.equal(stats.absentCount, 2);
  assert.equal(stats.attendancePercentage, 50);
  assert.equal(stats.todayStatus, 'absent');
});

test('computeFeeStatus handles Paid, Partial, and Pending states', () => {
  assert.deepEqual(
    computeFeeStatus({ total: 48000, paid: 48000, dueDate: '2026-12-31', payments: [] }),
    { pendingFees: 0, feeStatus: 'Paid' }
  );
  assert.deepEqual(
    computeFeeStatus({ total: 48000, paid: 24000, dueDate: '2026-12-31', payments: [] }),
    { pendingFees: 24000, feeStatus: 'Partial' }
  );
  assert.deepEqual(
    computeFeeStatus({ total: 48000, paid: 0, dueDate: '2026-12-31', payments: [] }),
    { pendingFees: 48000, feeStatus: 'Pending' }
  );
});

test('computeStudentMetrics flags students needing attention properly', () => {
  const student: Student = {
    id: 's1',
    rollNumber: '09-01',
    name: 'Test Student',
    className: '9-A',
    gender: 'Male',
    dateOfBirth: '2012-01-01',
    guardianName: 'Parent',
    guardianPhone: '9000000000',
    email: 'test@example.com',
    address: 'Block A',
    house: 'Blue',
    marks: [{ subject: 'Mathematics', ut1: 20, midTerm: 40, ut2: 20 }], // 40%
    attendance: [
      { date: '2026-12-22', status: 'absent' },
      { date: '2026-12-23', status: 'present' },
    ], // 50%
    fees: { total: 48000, paid: 20000, dueDate: '2026-12-31', payments: [] },
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
  };
  const metrics = computeStudentMetrics(student, [], [], '2026-12-23');
  assert.equal(metrics.needsAttention, true);
  assert.equal(metrics.academicAverage, 40);
  assert.equal(metrics.attendancePercentage, 50);
  assert.equal(metrics.pendingFees, 28000);
});

test('escapeCSVField escapes commas, quotes, and newlines', () => {
  assert.equal(escapeCSVField('Rahul Sharma'), 'Rahul Sharma');
  assert.equal(escapeCSVField('Low marks, late'), '"Low marks, late"');
  assert.equal(escapeCSVField('He said "hi"'), '"He said ""hi"""');
});
