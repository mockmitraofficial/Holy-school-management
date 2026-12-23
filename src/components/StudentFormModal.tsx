import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StudentWithMetrics } from '../../shared/types';

interface StudentFormModalProps {
  open: boolean;
  initialStudent?: StudentWithMetrics | null;
  onClose: () => void;
  onSave: (payload: {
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
  }) => Promise<void>;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  open,
  initialStudent,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('2012-01-15');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [house, setHouse] = useState<'Blue' | 'Green' | 'Red' | 'Yellow'>('Blue');
  const [totalFees, setTotalFees] = useState('48000');
  const [paidFees, setPaidFees] = useState('0');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialStudent) {
      setName(initialStudent.name);
      setRollNumber(initialStudent.rollNumber);
      setGender(initialStudent.gender);
      setDateOfBirth(initialStudent.dateOfBirth);
      setGuardianName(initialStudent.guardianName);
      setGuardianPhone(initialStudent.guardianPhone);
      setEmail(initialStudent.email);
      setAddress(initialStudent.address);
      setHouse(initialStudent.house);
      setTotalFees(String(initialStudent.fees.total));
      setPaidFees(String(initialStudent.fees.paid));
    } else {
      setName('');
      setRollNumber('');
      setGender('Male');
      setDateOfBirth('2012-05-10');
      setGuardianName('');
      setGuardianPhone('+91 98201 ');
      setEmail('');
      setAddress('');
      setHouse('Blue');
      setTotalFees('48000');
      setPaidFees('0');
    }
    setError('');
  }, [open, initialStudent]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !rollNumber.trim() || !guardianName.trim() || !email.trim()) {
      setError('Please complete all required student fields.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        gender,
        dateOfBirth,
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        email: email.trim(),
        address: address.trim(),
        house,
        totalFees: Number(totalFees) || 0,
        ...(initialStudent ? {} : { paidFees: Number(paidFees) || 0 }),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#D6DBE4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-[#323846] dark:bg-[#14161B] dark:text-[#F1F3F7]';
  const labelCls = 'mb-1 block text-xs font-medium text-[#525B6B] dark:text-[#A4ACBA]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E3E6EC] bg-white p-6 shadow-xl dark:border-[#2D323E] dark:bg-[#1C1F26]">
        <div className="flex items-center justify-between border-b border-[#ECEEF2] pb-4 dark:border-[#262B35]">
          <div>
            <h2 id="student-form-title" className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F3F7]">
              {initialStudent ? `Edit ${initialStudent.name}` : 'Add New Student'}
            </h2>
            <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">Class 9-A student record</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#6B7485] hover:bg-[#F0F2F5] dark:hover:bg-[#242832]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="stu-name" className={labelCls}>Full Name *</label>
              <input id="stu-name" required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="e.g. Aarav Nair" />
            </div>
            <div>
              <label htmlFor="stu-roll" className={labelCls}>Roll Number *</label>
              <input id="stu-roll" required value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} className={inputCls} placeholder="e.g. 09-17" />
            </div>
            <div>
              <label htmlFor="stu-gender" className={labelCls}>Gender</label>
              <select id="stu-gender" value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')} className={inputCls}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="stu-dob" className={labelCls}>Date of Birth</label>
              <input id="stu-dob" type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="stu-guardian" className={labelCls}>Guardian Name *</label>
              <input id="stu-guardian" required value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inputCls} placeholder="e.g. Mohan Nair" />
            </div>
            <div>
              <label htmlFor="stu-phone" className={labelCls}>Guardian Phone *</label>
              <input id="stu-phone" required value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="stu-email" className={labelCls}>Email *</label>
              <input id="stu-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="student@studentos.demo" />
            </div>
            <div>
              <label htmlFor="stu-house" className={labelCls}>House</label>
              <select id="stu-house" value={house} onChange={(e) => setHouse(e.target.value as 'Blue' | 'Green' | 'Red' | 'Yellow')} className={inputCls}>
                <option value="Blue">Blue</option>
                <option value="Green">Green</option>
                <option value="Red">Red</option>
                <option value="Yellow">Yellow</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="stu-address" className={labelCls}>Address *</label>
              <input id="stu-address" required value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} placeholder="e.g. 22 Parkview Lane, Sector 8" />
            </div>
            <div>
              <label htmlFor="stu-total-fees" className={labelCls}>Total Annual Fees (₹)</label>
              <input id="stu-total-fees" type="number" min={0} value={totalFees} onChange={(e) => setTotalFees(e.target.value)} className={inputCls} />
            </div>
            {!initialStudent && (
              <div>
                <label htmlFor="stu-paid-fees" className={labelCls}>Initial Paid Fees (₹)</label>
                <input id="stu-paid-fees" type="number" min={0} value={paidFees} onChange={(e) => setPaidFees(e.target.value)} className={inputCls} />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#ECEEF2] pt-4 dark:border-[#262B35]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E3E6EC] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:text-[#D1D5DB] dark:hover:bg-[#242832]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
