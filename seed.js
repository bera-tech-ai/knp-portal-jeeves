'use strict';
// Seed data: real Kitale National Polytechnic structure (departments,
// programmes, levels, intakes, fees) + realistic demo records.
const DEPARTMENTS = [
  ['AGR', 'Agriculture'], ['BUS', 'Business Studies'], ['BCE', 'Building & Civil Engineering'],
  ['ICT', 'Computing & Informatics'], ['EEE', 'Electrical & Electronics Engineering'],
  ['MAE', 'Mechanical & Automotive Engineering'], ['MAS', 'Mathematics & Applied Sciences'],
  ['HIM', 'Hospitality & Institutional Management'], ['LIB', 'Liberal Studies'],
  ['HSC', 'Health Sciences'], ['FDC', 'Fashion Design & Cosmetology'],
].map(([code, name], i) => ({ id: 'dept' + (i + 1), code, name, hod: '' }));

const deptId = (code) => DEPARTMENTS.find((d) => d.code === code).id;
// [code, name, dept, level, entry, modules, examBody]
const PROGRAMMES = [
  ['CS6', 'Computer Science', 'ICT', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['ICT6', 'Information Communication Technology', 'ICT', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['ICT5', 'Information Communication Technology', 'ICT', 5, 'KCSE D plain and above', 4, 'CDACC'],
  ['EE6', 'Electrical Engineering (Power Option)', 'EEE', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['SPV5', 'Solar PV Installation', 'EEE', 5, 'KCSE D plain and above', 4, 'CDACC'],
  ['SPV4', 'Solar PV Installation', 'EEE', 4, 'KCSE E and above', 2, 'CDACC'],
  ['BM6', 'Business Management', 'BUS', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['HRM6', 'Human Resource Management', 'BUS', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['SCM6', 'Supply Chain Management', 'BUS', 6, 'KCSE C- and above', 7, 'CDACC'],
  ['ACC6', 'Accountancy', 'BUS', 6, 'KCSE C- and above', 6, 'KASNEB'],
  ['OA5', 'Office Administrator', 'BUS', 5, 'KCSE D plain and above', 4, 'CDACC'],
  ['GA6', 'General Agriculture', 'AGR', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['CE6', 'Civil Engineering', 'BCE', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['BT6', 'Building Technology', 'BCE', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['PLB5', 'Plumbing Technology', 'BCE', 5, 'KCSE D plain and above', 4, 'CDACC'],
  ['AE6', 'Automotive Engineering', 'MAE', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['SLT5', 'Science Laboratory Technology', 'MAS', 5, 'KCSE D plain and above', 4, 'KNEC'],
  ['AB6', 'Applied Biology', 'MAS', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['AC6', 'Analytical Chemistry', 'MAS', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['FPT6', 'Food Science & Processing Technology', 'MAS', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['HM6', 'Hospitality Management', 'HIM', 6, 'KCSE C- and above', 6, 'KNEC'],
  ['CH6', 'Community Health', 'HSC', 6, 'KCSE C- and above', 6, 'CDACC'],
  ['CH5', 'Community Health (Dual)', 'HSC', 5, 'KCSE D plain and above', 4, 'CDACC'],
  ['FD5', 'Fashion Design', 'FDC', 5, 'KCSE D plain and above', 4, 'CDACC'],
].map(([code, name, dept, level, entry, modules, examBody], i) => ({
  id: 'prog' + (i + 1), code, name, deptId: deptId(dept), level, entry, modules, examBody,
  intakes: ['January', 'May', 'September'], feePerYear: level === 6 ? 56420 : level === 5 ? 48420 : 38420,
}));
const progId = (code) => PROGRAMMES.find((p) => p.code === code).id;

const UNIT_NAMES = {
  CS6: ['Computer Applications', 'Programming Fundamentals', 'Database Systems', 'Web Development', 'Operating Systems', 'Data Structures', 'Computer Networks', 'Software Engineering', 'Mobile App Development', 'Cyber Security', 'Systems Analysis & Design', 'Final Year Project'],
  EE6: ['Electrical Principles', 'Engineering Mathematics', 'Electrical Installation', 'Power Systems', 'Electrical Machines', 'Electronics', 'Control Systems', 'Solar PV Systems', 'Instrumentation', 'Industrial Attachment', 'Project', 'Entrepreneurship'],
  BM6: ['Principles of Management', 'Business Communication', 'Financial Accounting', 'Marketing Management', 'Human Resource Management', 'Business Law', 'Entrepreneurship', 'Strategic Management', 'Operations Management', 'Research Methods', 'Project', 'Customer Relations'],
};
function buildUnits() {
  const units = []; let n = 0;
  for (const p of PROGRAMMES) {
    const names = UNIT_NAMES[p.code] || null;
    const count = names ? names.length : 8;
    for (let i = 0; i < count; i++) {
      n++;
      units.push({
        id: 'unit' + n, programmeId: p.id, module: Math.floor(i / 2) + 1,
        code: p.code + '-' + String(101 + i),
        name: names ? names[i] : p.name + ' Unit ' + (i + 1),
        lecturerId: '',
      });
    }
  }
  return units;
}

const STAFF = [
  // [staffNumber, name, dept, staffRole, title, username, password]
  ['KNP/ST/001', 'Dr. Peter Wafula', 'ICT', 'hod', 'Head of Department, Computing & Informatics', 'hod.ict', 'hod123'],
  ['KNP/ST/002', 'Jane Mwangi', 'ICT', 'lecturer', 'Lecturer, Computer Science', 'j.mwangi', 'staff123'],
  ['KNP/ST/003', 'David Kiprop', 'ICT', 'lecturer', 'Lecturer, ICT', 'd.kiprop', 'staff123'],
  ['KNP/ST/004', 'Eng. Samuel Barasa', 'EEE', 'hod', 'Head of Department, Electrical & Electronics', 'hod.eee', 'hod123'],
  ['KNP/ST/005', 'Mary Nekesa', 'EEE', 'lecturer', 'Lecturer, Electrical Engineering', 'm.nekesa', 'staff123'],
  ['KNP/ST/006', 'Grace Achieng', 'BUS', 'lecturer', 'Lecturer, Business Management', 'g.achieng', 'staff123'],
  ['KNP/ST/007', 'John Simiyu', 'AGR', 'lecturer', 'Lecturer, General Agriculture', 'j.simiyu', 'staff123'],
  ['KNP/ST/008', 'Agnes Wanjiru', 'LIB', 'registrar', 'Registrar', 'registrar', 'reg123'],
  ['KNP/ST/009', 'Paul Otieno', 'BUS', 'finance', 'Finance Officer', 'finance', 'fin123'],
  ['KNP/ST/010', 'Faith Chebet', 'ICT', 'ict', 'ICT Officer', 'ict', 'ict123'],
].map(([staffNumber, name, dept, staffRole, title, username, password], i) => ({
  id: 'staff' + (i + 1), staffNumber, name, deptId: deptId(dept), staffRole, title,
  email: username + '@kitalenationalpolytechnic.ac.ke', phone: '07' + String(10000000 + i * 137913).slice(0, 8),
  username, password,
}));

const STUDENT_NAMES = [
  ['Brian', 'Wekesa'], ['Sharon', 'Naliaka'], ['Kevin', 'Kiptoo'], ['Mercy', 'Auma'],
  ['Dennis', 'Wanjala'], ['Cynthia', 'Chepngeno'], ['Brian', 'Ochieng'], ['Faith', 'Nasimiyu'],
  ['Victor', 'Kibet'], ['Lucy', 'Wafula'], ['George', 'Maina'], ['Ann', 'Chebet'],
  ['Collins', 'Barasa'], ['Irene', 'Wanjiku'], ['Felix', 'Kipchirchir'], ['Rose', 'Atieno'],
  ['Patrick', 'Simiyu'], ['Diana', 'Moraa'], ['Evans', 'Karanja'], ['Winnie', 'Nekesa'],
  ['Stephen', 'Onyango'], ['Caroline', 'Wambui'], ['Allan', 'Kiptanui'], ['Millicent', 'Akeyo'],
];
const STUDENT_PROGS = ['CS6', 'CS6', 'EE6', 'BM6', 'CS6', 'EE6', 'GA6', 'CS6', 'AE6', 'CH6', 'CE6', 'BM6',
  'ICT6', 'HRM6', 'SPV5', 'SLT5', 'GA6', 'FPT6', 'EE6', 'CS6', 'ACC6', 'OA5', 'PLB5', 'HM6'];

function buildStudents() {
  return STUDENT_NAMES.map(([first, last], i) => {
    const p = PROGRAMMES.find((x) => x.id === progId(STUDENT_PROGS[i]));
    const dept = DEPARTMENTS.find((d) => d.id === p.deptId);
    const seq = 25280 + i;
    return {
      id: 'stu' + (i + 1), name: first + ' ' + last,
      admissionNumber: dept.code + '-' + p.code + '/' + seq + '/24',
      email: (first + '.' + last).toLowerCase() + '@students.knp.ac.ke',
      phone: '07' + String(20000000 + i * 271828).slice(0, 8),
      programmeId: p.id, deptId: p.deptId, level: p.level,
      intake: ['September 2024', 'January 2025', 'May 2025'][i % 3],
      currentModule: (i % 3) + 2, status: 'active',
      guardian: 'Parent/Guardian of ' + first + ' ' + last,
      kcseGrade: ['B-', 'C+', 'C', 'C-', 'B', 'C+'][i % 6],
      gender: i % 2 ? 'Female' : 'Male',
    };
  });
}

function buildSeed() {
  const units = buildUnits();
  const students = buildStudents();
  // Assign lecturers to demo units.
  const lecturerFor = { CS6: 'staff2', ICT6: 'staff3', ICT5: 'staff3', EE6: 'staff5', SPV5: 'staff5', BM6: 'staff6', GA6: 'staff7' };
  for (const u of units) {
    const p = PROGRAMMES.find((x) => x.id === u.programmeId);
    if (lecturerFor[p.code]) u.lecturerId = lecturerFor[p.code];
  }
  DEPARTMENTS.find((d) => d.code === 'ICT').hod = 'staff1';
  DEPARTMENTS.find((d) => d.code === 'EEE').hod = 'staff4';

  const ledger = []; let ln = 0;
  const entry = (studentId, date, description, debit, credit, method, ref) =>
    ledger.push({ id: 'led' + (++ln), studentId, date, description, debit: debit || 0, credit: credit || 0, method: method || '', ref: ref || '' });
  students.forEach((s, i) => {
    const p = PROGRAMMES.find((x) => x.id === s.programmeId);
    entry(s.id, '2025-09-02', 'Tuition & fees 2025/26 Term 1', Math.round(p.feePerYear / 3), 0);
    entry(s.id, '2025-09-05', 'Government capitation', 0, 10000, 'Capitation', 'CAP-2025');
    if (i % 3 !== 2) entry(s.id, '2025-09-10', 'HELB loan disbursement', 0, 6000, 'HELB', 'HELB-8841');
    if (i % 4 !== 3) entry(s.id, '2025-09-15', 'M-Pesa payment', 0, 5000 + (i % 5) * 1000, 'M-Pesa Paybill 277758', 'QK' + (1000000 + i * 7919));
  });
  // Demo student (stu1) gets a healthy balance below exam-card threshold after one more payment.
  entry('stu1', '2025-10-03', 'M-Pesa payment', 0, 4000, 'M-Pesa Paybill 277758', 'QK7788123');

  const registrations = []; let rn = 0;
  for (const s of students) {
    const mine = units.filter((u) => u.programmeId === s.programmeId && u.module <= s.currentModule);
    for (const u of mine) registrations.push({ id: 'reg' + (++rn), studentId: s.id, unitId: u.id, term: '2025/26 Term 1' });
  }
  const marks = []; let mn = 0;
  for (const s of students.slice(0, 12)) {
    const prev = units.filter((u) => u.programmeId === s.programmeId && u.module === Math.max(1, s.currentModule - 1));
    prev.forEach((u, j) => {
      const cat = 18 + ((s.id.charCodeAt(3) + j * 7) % 13);
      const exam = 38 + ((s.id.charCodeAt(3) * 3 + j * 11) % 28);
      marks.push({ id: 'mk' + (++mn), studentId: s.id, unitId: u.id, cat, exam, status: 'published', term: '2024/25 Term 3' });
    });
  }
  // Some draft marks awaiting HOD approval (CS6 current module).
  const csUnits = units.filter((u) => u.programmeId === progId('CS6') && u.module === 2);
  students.filter((s) => s.programmeId === progId('CS6')).forEach((s, i) => {
    csUnits.forEach((u, j) => marks.push({
      id: 'mk' + (++mn), studentId: s.id, unitId: u.id,
      cat: 15 + ((i * 5 + j * 3) % 14), exam: 35 + ((i * 7 + j * 9) % 30),
      status: 'submitted', term: '2025/26 Term 1',
    }));
  });

  const applications = [
    ['Kevin', 'Wamalwa', 'CS6', 'B-', 'KUCCPS'], ['Brenda', 'Chepkoech', 'EE6', 'C+', 'Direct'],
    ['Tom', 'Odhiambo', 'BM6', 'C', 'Direct'], ['Sarah', 'Njeri', 'CH6', 'B', 'KUCCPS'],
    ['Peter', 'Koech', 'GA6', 'C-', 'Direct'], ['Jane', 'Achieng', 'SPV5', 'D+', 'Direct'],
  ].map(([first, last, code, grade, route], i) => ({
    id: 'app' + (i + 1), name: first + ' ' + last,
    email: (first + '.' + last).toLowerCase() + '@gmail.com',
    phone: '07' + String(30000000 + i * 314159).slice(0, 8),
    idNumber: String(34000000 + i * 123457), kcseGrade: grade,
    programmeId: progId(code), intake: 'January 2026', route,
    status: 'pending', appliedAt: '2025-11-' + String(10 + i), admissionNumber: '',
  }));

  const hostels = [
    { id: 'hos1', name: 'Elgon Hall (Male)', gender: 'Male', rooms: Array.from({ length: 6 }, (_, i) => ({ id: 'r1-' + i, number: 'E' + (101 + i), beds: 4, occupants: [] })) },
    { id: 'hos2', name: 'Cherangany Hall (Female)', gender: 'Female', rooms: Array.from({ length: 6 }, (_, i) => ({ id: 'r2-' + i, number: 'C' + (101 + i), beds: 4, occupants: [] })) },
  ];
  students.slice(0, 10).forEach((s, i) => {
    const h = s.gender === 'Male' ? hostels[0] : hostels[1];
    h.rooms[Math.floor(i / 2) % 6].occupants.push(s.id);
  });

  return {
    seq: 25310,
    settings: { currentTerm: '2025/26 Term 1', examCardMaxBalance: 5000, paybill: '277758', bank: 'Absa Bank, Kitale Branch' },
    departments: DEPARTMENTS, programmes: PROGRAMMES, units,
    terms: [
      { id: 'term1', name: '2024/25 Term 3', current: false },
      { id: 'term2', name: '2025/26 Term 1', current: true },
      { id: 'term3', name: '2025/26 Term 2', current: false },
    ],
    intakes: ['January 2026', 'May 2026', 'September 2026'],
    staff: STAFF.map(({ username, password, ...s }) => s),
    students, applications, ledger, registrations, marks, hostels,
    attendance: [], materials: [
      { id: 'mat1', unitId: units.find((u) => u.code === 'CS6-103').id, title: 'Database Normalisation Notes', body: '1NF, 2NF, 3NF explained with worked examples. Read before CAT 1.', by: 'Jane Mwangi', at: '2025-09-20' },
      { id: 'mat2', unitId: units.find((u) => u.code === 'CS6-104').id, title: 'Web Development Lab Guide', body: 'HTML, CSS and JavaScript exercises for Module 2 practicals.', by: 'Jane Mwangi', at: '2025-09-22' },
    ],
    messages: [],
    announcements: [
      { id: 'ann1', title: 'January 2026 Intake Now Open', body: 'Applications for the January 2026 intake are open for Level 4, 5 and 6 programmes. Apply via KUCCPS or directly through this portal.', audience: 'all', at: '2025-11-15', by: 'Registrar' },
      { id: 'ann2', title: 'HELB Loan Applications', body: 'Continuing students are reminded to apply for HELB loans and government scholarships through the Higher Education Financing portal before the deadline.', audience: 'students', at: '2025-11-20', by: 'Finance Office' },
      { id: 'ann3', title: 'End of Term Examinations', body: 'End of term examinations begin on 8 December 2025. Ensure your fee balance is cleared to download your exam card.', audience: 'all', at: '2025-11-25', by: 'Registrar' },
    ],
    audit: [{ id: 'aud1', at: new Date().toISOString(), actor: 'system', action: 'System seeded with KNP departments, programmes and demo records' }],
    users: [
      { id: 'usr-admin', username: 'admin', password: 'admin123', role: 'admin', staffRole: 'admin', refId: '', name: 'System Administrator', active: true },
      ...STAFF.map((s) => ({ id: 'usr-' + s.id, username: s.username, password: s.password, role: 'staff', staffRole: s.staffRole, refId: s.id, name: s.name, active: true })),
      ...students.map((s) => ({ id: 'usr-' + s.id, username: s.admissionNumber, password: 'student123', role: 'student', staffRole: '', refId: s.id, name: s.name, active: true })),
    ],
  };
}
module.exports = { buildSeed };
