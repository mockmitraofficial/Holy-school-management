import {
  SUBJECTS,
  type ActivityItem,
  type AttendanceRecord,
  type AttendanceStatus,
  type Complaint,
  type Observation,
  type Student,
  type StudentOSDatabase,
  type SubjectMarks,
} from '../shared/types';
import { getTodayISO } from '../src/utils/calculations';

function getRecentSchoolDates(count: number, endDate: Date = new Date()): string[] {
  const dates: string[] = [];
  const cursor = new Date(endDate);
  // Ensure today is included if weekday, otherwise step back to Friday for latest school day?
  // For demo clarity, ALWAYS include today as the final date so "today's attendance" works seamlessly!
  dates.push(getTodayISO(cursor));
  while (dates.length < count) {
    cursor.setDate(cursor.getDate() - 1);
    const day = cursor.getDay();
    if (day !== 0) {
      // Skip Sundays (Mon-Sat school schedule common in India)
      dates.unshift(getTodayISO(cursor));
    }
  }
  return dates;
}

function makeDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getTodayISO(d);
}

function makeIsoOffset(hoursAgo: number): string {
  const d = new Date();
  d.setHours(d.getHours() - hoursAgo);
  return d.toISOString();
}

function buildMarks(base: number, adjustments: number[]): SubjectMarks[] {
  return SUBJECTS.map((subject, idx) => {
    const pct = Math.max(32, Math.min(98, base + (adjustments[idx] ?? 0)));
    const ut1 = Math.max(14, Math.min(50, Math.round((pct - 2 + (idx % 3) * 1.5) * 0.5)));
    const midTerm = Math.max(30, Math.min(99, Math.round(pct + (idx % 2 === 0 ? 1 : -2))));
    const ut2 = Math.max(15, Math.min(50, Math.round((pct + 2 - (idx % 2) * 1.2) * 0.5)));
    return { subject, ut1, midTerm, ut2 };
  });
}

function buildAttendance(
  schoolDates: string[],
  absentOffsets: number[],
  lateOffsets: number[],
  todayStatus: AttendanceStatus
): AttendanceRecord[] {
  const len = schoolDates.length;
  return schoolDates.map((date, idx) => {
    if (idx === len - 1) {
      return {
        date,
        status: todayStatus,
        ...(todayStatus === 'late' ? { note: 'Arrived 10 mins after morning assembly' } : {}),
      };
    }
    const revIdx = len - 1 - idx;
    if (absentOffsets.includes(revIdx)) {
      return { date, status: 'absent', note: 'Parent informed — away' };
    }
    if (lateOffsets.includes(revIdx)) {
      return { date, status: 'late', note: 'Late arrival' };
    }
    return { date, status: 'present' };
  });
}

export function createSeedDatabase(): StudentOSDatabase {
  const schoolDates = getRecentSchoolDates(20);
  const today = schoolDates[schoolDates.length - 1];
  const createdAt = makeIsoOffset(24 * 60);

  const studentDefs: Array<{
    id: string;
    rollNumber: string;
    name: string;
    gender: 'Male' | 'Female';
    dob: string;
    guardianName: string;
    guardianPhone: string;
    email: string;
    address: string;
    house: 'Blue' | 'Green' | 'Red' | 'Yellow';
    baseScore: number;
    adj: number[];
    absentOffsets: number[];
    lateOffsets: number[];
    todayStatus: AttendanceStatus;
    paid: number;
    payments: Array<{ amount: number; daysAgo: number; method: 'Cash' | 'UPI' | 'Bank Transfer' | 'Card'; ref: string }>;
  }> = [
    {
      id: 'stu-01',
      rollNumber: '09-01',
      name: 'Rahul Sharma',
      gender: 'Male',
      dob: '2012-03-14',
      guardianName: 'Rajesh Sharma',
      guardianPhone: '+91 98201 11401',
      email: 'rahul.sharma@studentos.demo',
      address: '14 Lotus Enclave, Sector 12',
      house: 'Blue',
      baseScore: 76,
      adj: [4, 2, 5, -1, 0, 8],
      absentOffsets: [3, 9, 14],
      lateOffsets: [6],
      todayStatus: 'present',
      paid: 32000,
      payments: [
        { amount: 16000, daysAgo: 180, method: 'UPI', ref: 'UPI-260614-RS01' },
        { amount: 16000, daysAgo: 90, method: 'Bank Transfer', ref: 'NEFT-260912-RS02' },
      ],
    },
    {
      id: 'stu-02',
      rollNumber: '09-02',
      name: 'Aman Gupta',
      gender: 'Male',
      dob: '2012-01-22',
      guardianName: 'Sandeep Gupta',
      guardianPhone: '+91 98201 11402',
      email: 'aman.gupta@studentos.demo',
      address: '82 Maple Court, Sector 7',
      house: 'Green',
      baseScore: 86,
      adj: [6, 5, 2, 1, -2, 7],
      absentOffsets: [12],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 30000,
      payments: [
        { amount: 30000, daysAgo: 175, method: 'Bank Transfer', ref: 'NEFT-260620-AG01' },
      ],
    },
    {
      id: 'stu-03',
      rollNumber: '09-03',
      name: 'Rohan Mehta',
      gender: 'Male',
      dob: '2011-11-08',
      guardianName: 'Prakash Mehta',
      guardianPhone: '+91 98201 11403',
      email: 'rohan.mehta@studentos.demo',
      address: '5 Gulmohar Lane, Sector 4',
      house: 'Red',
      baseScore: 54,
      adj: [-8, -5, 4, -2, 3, -4],
      absentOffsets: [1, 4, 6, 10, 15, 17],
      lateOffsets: [2, 8],
      todayStatus: 'present',
      paid: 24000,
      payments: [
        { amount: 24000, daysAgo: 150, method: 'Cash', ref: 'RCPT-260715-RM01' },
      ],
    },
    {
      id: 'stu-04',
      rollNumber: '09-04',
      name: 'Ananya Verma',
      gender: 'Female',
      dob: '2012-05-19',
      guardianName: 'Kavita Verma',
      guardianPhone: '+91 98201 11404',
      email: 'ananya.verma@studentos.demo',
      address: '29 Rosewood Residency, Sector 9',
      house: 'Yellow',
      baseScore: 92,
      adj: [3, 4, 5, 2, 1, 4],
      absentOffsets: [],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 24000, daysAgo: 190, method: 'UPI', ref: 'UPI-260605-AV01' },
        { amount: 24000, daysAgo: 70, method: 'UPI', ref: 'UPI-261001-AV02' },
      ],
    },
    {
      id: 'stu-05',
      rollNumber: '09-05',
      name: 'Kabir Verma',
      gender: 'Male',
      dob: '2012-02-09',
      guardianName: 'Deepak Verma',
      guardianPhone: '+91 98201 11405',
      email: 'kabir.verma@studentos.demo',
      address: '108 Banyan Heights, Sector 11',
      house: 'Blue',
      baseScore: 69,
      adj: [2, -3, 1, 0, -4, 6],
      absentOffsets: [5, 11],
      lateOffsets: [3],
      todayStatus: 'late',
      paid: 48000,
      payments: [
        { amount: 48000, daysAgo: 165, method: 'Bank Transfer', ref: 'NEFT-260630-KV01' },
      ],
    },
    {
      id: 'stu-06',
      rollNumber: '09-06',
      name: 'Priya Nair',
      gender: 'Female',
      dob: '2012-07-30',
      guardianName: 'Suresh Nair',
      guardianPhone: '+91 98201 11406',
      email: 'priya.nair@studentos.demo',
      address: '61 Cedar Avenue, Sector 3',
      house: 'Green',
      baseScore: 90,
      adj: [5, 4, 3, 2, -1, 6],
      absentOffsets: [16],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 24000, daysAgo: 185, method: 'Card', ref: 'CARD-260610-PN01' },
        { amount: 24000, daysAgo: 65, method: 'Card', ref: 'CARD-261006-PN02' },
      ],
    },
    {
      id: 'stu-07',
      rollNumber: '09-07',
      name: 'Vikram Singh',
      gender: 'Male',
      dob: '2011-12-17',
      guardianName: 'Harish Singh',
      guardianPhone: '+91 98201 11407',
      email: 'vikram.singh@studentos.demo',
      address: '7 Silver Oak Park, Sector 14',
      house: 'Red',
      baseScore: 51,
      adj: [-6, -7, -2, -1, 4, -5],
      absentOffsets: [2, 5, 7, 9, 13, 16, 18],
      lateOffsets: [4],
      todayStatus: 'absent',
      paid: 16000,
      payments: [
        { amount: 16000, daysAgo: 140, method: 'Cash', ref: 'RCPT-260725-VS01' },
      ],
    },
    {
      id: 'stu-08',
      rollNumber: '09-08',
      name: 'Neha Patel',
      gender: 'Female',
      dob: '2012-04-04',
      guardianName: 'Manish Patel',
      guardianPhone: '+91 98201 11408',
      email: 'neha.patel@studentos.demo',
      address: '43 Jasmine Row, Sector 8',
      house: 'Yellow',
      baseScore: 81,
      adj: [1, 4, 6, 3, 2, 0],
      absentOffsets: [8],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 48000, daysAgo: 170, method: 'UPI', ref: 'UPI-260625-NP01' },
      ],
    },
    {
      id: 'stu-09',
      rollNumber: '09-09',
      name: 'Arjun Reddy',
      gender: 'Male',
      dob: '2012-06-21',
      guardianName: 'Venkat Reddy',
      guardianPhone: '+91 98201 11409',
      email: 'arjun.reddy@studentos.demo',
      address: '19 Pinecrest Villa, Sector 6',
      house: 'Blue',
      baseScore: 88,
      adj: [7, 6, -1, 0, -3, 8],
      absentOffsets: [14],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 24000, daysAgo: 180, method: 'Bank Transfer', ref: 'NEFT-260615-AR01' },
        { amount: 24000, daysAgo: 62, method: 'Bank Transfer', ref: 'NEFT-261010-AR02' },
      ],
    },
    {
      id: 'stu-10',
      rollNumber: '09-10',
      name: 'Meera Iyer',
      gender: 'Female',
      dob: '2012-08-11',
      guardianName: 'Ramesh Iyer',
      guardianPhone: '+91 98201 11410',
      email: 'meera.iyer@studentos.demo',
      address: '56 Magnolia Street, Sector 5',
      house: 'Green',
      baseScore: 84,
      adj: [-2, 3, 7, 5, 6, 1],
      absentOffsets: [10],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 36000,
      payments: [
        { amount: 36000, daysAgo: 120, method: 'UPI', ref: 'UPI-260814-MI01' },
      ],
    },
    {
      id: 'stu-11',
      rollNumber: '09-11',
      name: 'Siddharth Joshi',
      gender: 'Male',
      dob: '2011-10-29',
      guardianName: 'Alok Joshi',
      guardianPhone: '+91 98201 11411',
      email: 'siddharth.joshi@studentos.demo',
      address: '72 Deodar Enclave, Sector 10',
      house: 'Red',
      baseScore: 63,
      adj: [-5, -2, 2, 1, 3, 4],
      absentOffsets: [4, 12, 15],
      lateOffsets: [1],
      todayStatus: 'present',
      paid: 0,
      payments: [],
    },
    {
      id: 'stu-12',
      rollNumber: '09-12',
      name: 'Ishita Das',
      gender: 'Female',
      dob: '2012-02-27',
      guardianName: 'Subrata Das',
      guardianPhone: '+91 98201 11412',
      email: 'ishita.das@studentos.demo',
      address: '11 Orchid Gardens, Sector 2',
      house: 'Yellow',
      baseScore: 79,
      adj: [0, 2, 4, 3, 5, -1],
      absentOffsets: [7],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 48000, daysAgo: 178, method: 'Card', ref: 'CARD-260617-ID01' },
      ],
    },
    {
      id: 'stu-13',
      rollNumber: '09-13',
      name: 'Karan Malhotra',
      gender: 'Male',
      dob: '2011-09-15',
      guardianName: 'Nitin Malhotra',
      guardianPhone: '+91 98201 11413',
      email: 'karan.malhotra@studentos.demo',
      address: '94 Crestview Lane, Sector 15',
      house: 'Blue',
      baseScore: 57,
      adj: [-7, -4, 0, -3, -2, 5],
      absentOffsets: [3, 6, 8, 11, 14],
      lateOffsets: [5, 13],
      todayStatus: 'absent',
      paid: 24000,
      payments: [
        { amount: 24000, daysAgo: 130, method: 'UPI', ref: 'UPI-260804-KM01' },
      ],
    },
    {
      id: 'stu-14',
      rollNumber: '09-14',
      name: 'Diya Kulkarni',
      gender: 'Female',
      dob: '2012-04-18',
      guardianName: 'Ajay Kulkarni',
      guardianPhone: '+91 98201 11414',
      email: 'diya.kulkarni@studentos.demo',
      address: '38 Willow Walk, Sector 1',
      house: 'Green',
      baseScore: 74,
      adj: [2, 1, 3, -2, 4, 0],
      absentOffsets: [13],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 48000, daysAgo: 160, method: 'Bank Transfer', ref: 'NEFT-260705-DK01' },
      ],
    },
    {
      id: 'stu-15',
      rollNumber: '09-15',
      name: 'Devansh Tiwari',
      gender: 'Male',
      dob: '2012-01-06',
      guardianName: 'Rakesh Tiwari',
      guardianPhone: '+91 98201 11415',
      email: 'devansh.tiwari@studentos.demo',
      address: '65 Ashoka Terrace, Sector 12',
      house: 'Red',
      baseScore: 67,
      adj: [1, -2, -1, 3, 5, 2],
      absentOffsets: [9, 17],
      lateOffsets: [7],
      todayStatus: 'present',
      paid: 32000,
      payments: [
        { amount: 32000, daysAgo: 100, method: 'UPI', ref: 'UPI-260903-DT01' },
      ],
    },
    {
      id: 'stu-16',
      rollNumber: '09-16',
      name: 'Sneha Rao',
      gender: 'Female',
      dob: '2012-06-03',
      guardianName: 'Prasad Rao',
      guardianPhone: '+91 98201 11416',
      email: 'sneha.rao@studentos.demo',
      address: '21 Camellia Court, Sector 7',
      house: 'Yellow',
      baseScore: 83,
      adj: [3, 5, 1, 2, -1, 4],
      absentOffsets: [18],
      lateOffsets: [],
      todayStatus: 'present',
      paid: 48000,
      payments: [
        { amount: 48000, daysAgo: 172, method: 'UPI', ref: 'UPI-260623-SR01' },
      ],
    },
  ];

  const students: Student[] = studentDefs.map((d) => ({
    id: d.id,
    rollNumber: d.rollNumber,
    name: d.name,
    className: '9-A',
    gender: d.gender,
    dateOfBirth: d.dob,
    guardianName: d.guardianName,
    guardianPhone: d.guardianPhone,
    email: d.email,
    address: d.address,
    house: d.house,
    marks: buildMarks(d.baseScore, d.adj),
    attendance: buildAttendance(schoolDates, d.absentOffsets, d.lateOffsets, d.todayStatus),
    fees: {
      total: 48000,
      paid: d.paid,
      dueDate: makeDateOffset(-14),
      payments: d.payments.map((p, idx) => ({
        id: `pay-${d.id}-${idx + 1}`,
        amount: p.amount,
        date: makeDateOffset(p.daysAgo),
        method: p.method,
        reference: p.ref,
        recordedBy: 'Manual',
      })),
    },
    createdAt,
    updatedAt: makeIsoOffset(4),
  }));

  const observations: Observation[] = [
    {
      id: 'obs-01',
      studentId: 'stu-04',
      type: 'achievement',
      title: 'Inter-School Science Olympiad Finalist',
      details: 'Secured 1st position in the district-level Science quiz and represented Class 9-A.',
      date: makeDateOffset(3),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-02',
      studentId: 'stu-02',
      type: 'positive',
      title: 'Helpful Lab Partner',
      details: 'Assisted two classmates with microscope calibration during the biology practical.',
      date: makeDateOffset(2),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-03',
      studentId: 'stu-01',
      type: 'improvement',
      title: 'Stronger Geometry Practice',
      details: 'Rahul improved by 8 marks between UT1 and UT2 in Mathematics after attending review sessions.',
      date: makeDateOffset(5),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-04',
      studentId: 'stu-03',
      type: 'discipline',
      title: 'Disrupted Computer Lab Session',
      details: 'Repeatedly talked over instructions during the Python basics exercise and needed reassignment.',
      date: makeDateOffset(2),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-05',
      studentId: 'stu-07',
      type: 'negative',
      title: 'Unprepared for Science Quiz',
      details: 'Arrived without the lab journal or textbook for the second consecutive week.',
      date: makeDateOffset(4),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-06',
      studentId: 'stu-06',
      type: 'positive',
      title: 'Class Debate Leadership',
      details: 'Delivered a well-structured opening argument on renewable energy during assembly.',
      date: makeDateOffset(32),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-07',
      studentId: 'stu-09',
      type: 'achievement',
      title: 'Coding Club Showcase Winner',
      details: 'Built a simple arithmetic tutor app presented at the school technology exhibition.',
      date: makeDateOffset(35),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-08',
      studentId: 'stu-08',
      type: 'positive',
      title: 'Consistent Homework Quality',
      details: 'Maintained neat, complete notebooks across English and Social Studies all month.',
      date: makeDateOffset(38),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-09',
      studentId: 'stu-13',
      type: 'discipline',
      title: 'Corridor Conduct Warning',
      details: 'Found running and disturbing adjacent classrooms during the third period transition.',
      date: makeDateOffset(6),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-10',
      studentId: 'stu-10',
      type: 'feedback',
      title: 'Balanced Class Participation',
      details: 'Shows strong analytical thinking in essays; encouraged to speak up more in group discussions.',
      date: makeDateOffset(12),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-11',
      studentId: 'stu-05',
      type: 'improvement',
      title: 'Steady Attendance Recovery',
      details: 'No unexcused absences over the past week after guardian follow-up.',
      date: makeDateOffset(8),
      recordedBy: 'Manual',
    },
    {
      id: 'obs-12',
      studentId: 'stu-16',
      type: 'positive',
      title: 'Organized Library Volunteer',
      details: 'Helped catalog new reference books for Class 9th exam preparation.',
      date: makeDateOffset(1),
      recordedBy: 'Manual',
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 'cmp-01',
      studentId: 'stu-03',
      category: 'Discipline',
      title: 'Talking during morning assessment',
      details: 'Invigilator reported repeated conversation during the Mathematics practice quiz.',
      date: today,
      status: 'Open',
      recordedBy: 'Manual',
    },
    {
      id: 'cmp-02',
      studentId: 'stu-01',
      category: 'Homework',
      title: 'Pending Science worksheet',
      details: 'Did not submit the Force and Motion numerical worksheet on the due date.',
      date: today,
      status: 'Under Review',
      recordedBy: 'Manual',
    },
    {
      id: 'cmp-03',
      studentId: 'stu-07',
      category: 'Attendance',
      title: 'Frequent mid-week absences',
      details: 'Absent 7 times in the last 20 school days without medical documentation.',
      date: makeDateOffset(2),
      status: 'Open',
      recordedBy: 'Manual',
    },
    {
      id: 'cmp-04',
      studentId: 'stu-13',
      category: 'Peer Conduct',
      title: 'Argument on sports field',
      details: 'Minor verbal altercation during PT period; counsellor follow-up scheduled.',
      date: makeDateOffset(3),
      status: 'Under Review',
      recordedBy: 'Manual',
    },
    {
      id: 'cmp-05',
      studentId: 'stu-11',
      category: 'Uniform',
      title: 'Incomplete sports uniform',
      details: 'Attended Wednesday assembly without house tie; resolved after parent call.',
      date: makeDateOffset(9),
      status: 'Resolved',
      resolutionNote: 'Parent acknowledged and student complied the following week.',
      recordedBy: 'Manual',
    },
  ];

  const activities: ActivityItem[] = [
    {
      id: 'act-01',
      timestamp: makeIsoOffset(1),
      type: 'attendance',
      actor: 'Manual',
      summary: 'Daily attendance recorded for Class 9-A (14 present/late, 2 absent).',
    },
    {
      id: 'act-02',
      timestamp: makeIsoOffset(2),
      type: 'complaint',
      actor: 'Manual',
      studentId: 'stu-03',
      studentName: 'Rohan Mehta',
      summary: 'Logged discipline complaint for talking during morning assessment.',
    },
    {
      id: 'act-03',
      timestamp: makeIsoOffset(3),
      type: 'complaint',
      actor: 'Manual',
      studentId: 'stu-01',
      studentName: 'Rahul Sharma',
      summary: 'Added homework complaint regarding pending Science worksheet.',
    },
    {
      id: 'act-04',
      timestamp: makeIsoOffset(18),
      type: 'observation',
      actor: 'Manual',
      studentId: 'stu-16',
      studentName: 'Sneha Rao',
      summary: 'Recorded positive observation: Organized Library Volunteer.',
    },
    {
      id: 'act-05',
      timestamp: makeIsoOffset(30),
      type: 'observation',
      actor: 'Manual',
      studentId: 'stu-02',
      studentName: 'Aman Gupta',
      summary: 'Recorded positive observation: Helpful Lab Partner.',
    },
    {
      id: 'act-06',
      timestamp: makeIsoOffset(54),
      type: 'observation',
      actor: 'Manual',
      studentId: 'stu-04',
      studentName: 'Ananya Verma',
      summary: 'Recorded achievement: Inter-School Science Olympiad Finalist.',
    },
  ];

  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    className: 'Class 9-A',
    academicYear: '2026–27',
    students,
    observations,
    complaints,
    activities,
    pendingActions: [],
  };
}
