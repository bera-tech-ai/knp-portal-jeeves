'use strict';
// End-to-end test against a running instance. Usage: BASE=http://localhost:3100 node test-e2e.js
const BASE = process.env.BASE || 'http://localhost:3100';
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra || ''); }
}
async function req(path, { method = 'GET', body, cookie } = {}) {
  const r = await fetch(BASE + path, {
    method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch (e) { j = { text }; }
  return { status: r.status, j, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
}
(async () => {
  // Public
  let r = await req('/api/public');
  check('public catalogue', r.status === 200 && r.j.programmes.length >= 20 && r.j.departments.length === 11);
  const cs6 = r.j.programmes.find((p) => p.code === 'CS6');
  // Apply
  const email = 'test.applicant.' + Date.now() + '@gmail.com';
  r = await req('/api/apply', { method: 'POST', body: { name: 'Test Applicant', email, phone: '0712345678', idNumber: '12345678', kcseGrade: 'B-', programmeId: cs6.id, intake: 'January 2026', route: 'Direct' } });
  check('apply as student', r.status === 200 && r.j.ok, JSON.stringify(r.j));
  // Admin login + approve
  r = await req('/api/login', { method: 'POST', body: { username: 'admin', password: 'admin123' } });
  check('admin login', r.status === 200 && r.j.user.role === 'admin');
  const admin = r.cookie;
  r = await req('/api/admin/dashboard', { cookie: admin });
  check('admin dashboard', r.status === 200 && r.j.students >= 24 && r.j.pendingApplications >= 1);
  r = await req('/api/admin/applications', { cookie: admin });
  const appRec = r.j.find((a) => a.email === email);
  check('application listed', !!appRec);
  r = await req('/api/admin/applications/' + appRec.id + '/decision', { method: 'POST', cookie: admin, body: { decision: 'approve' } });
  check('approve + admission number', r.status === 200 && /ICT-CS6\/\d+\/\d\d/.test(r.j.admissionNumber || ''), JSON.stringify(r.j));
  const newAdm = r.j.admissionNumber;
  // New student login, register units, exam card blocked (full term fee, no payments)
  r = await req('/api/login', { method: 'POST', body: { username: newAdm, password: 'student123' } });
  check('new student login', r.status === 200 && r.j.user.role === 'student');
  const newStu = r.cookie;
  r = await req('/api/student/units', { cookie: newStu });
  const mod1 = r.j.available.filter((u) => u.module === 1).map((u) => u.id);
  r = await req('/api/student/units/register', { method: 'POST', cookie: newStu, body: { unitIds: mod1 } });
  check('register units', r.status === 200 && r.j.ok, JSON.stringify(r.j));
  r = await req('/api/student/exam-card', { cookie: newStu });
  check('exam card blocked on high balance', r.status === 403 && /blocked/i.test(r.j.error || ''), JSON.stringify(r.j));
  // Role isolation
  r = await req('/api/admin/dashboard', { cookie: newStu });
  check('student denied admin API', r.status === 403);
  r = await req('/api/staff/dashboard', { cookie: newStu });
  check('student denied staff API', r.status === 403);
  r = await req('/api/student/fees', { cookie: admin });
  check('admin denied student API', r.status === 403);
  r = await req('/api/admin/dashboard');
  check('anonymous denied admin API', r.status === 401);
  // Finance records payment -> balance drops -> exam card allowed
  r = await req('/api/login', { method: 'POST', body: { username: 'finance', password: 'fin123' } });
  const fin = r.cookie;
  check('finance login', r.status === 200 && r.j.user.staffRole === 'finance');
  r = await req('/api/finance/payments', { method: 'POST', cookie: fin, body: { admissionNumber: newAdm, amount: 15000, method: 'M-Pesa Paybill 277758', ref: 'TEST123' } });
  check('record payment', r.status === 200 && r.j.balance < 5000, JSON.stringify(r.j));
  r = await req('/api/student/exam-card', { cookie: newStu });
  check('exam card allowed after payment', r.status === 200 && r.j.units.length >= 2, JSON.stringify(r.j).slice(0, 200));
  r = await req('/api/student/fees', { cookie: newStu });
  check('fee statement shows payment', r.j.entries.some((e) => e.ref === 'TEST123'));
  // Hostel booking
  r = await req('/api/student/hostels', { cookie: newStu });
  const hos = r.j[0]; const room = hos.rooms.find((x) => x.free > 0);
  r = await req('/api/student/hostels/book', { method: 'POST', cookie: newStu, body: { hostelId: hos.id, roomId: room.id } });
  check('hostel booking', r.status === 200 && r.j.ok, JSON.stringify(r.j));
  r = await req('/api/student/hostels/book', { method: 'POST', cookie: newStu, body: { hostelId: hos.id, roomId: room.id } });
  check('double booking rejected', r.status === 400);
  // Lecturer marks -> submit -> HOD approve -> student sees results
  r = await req('/api/login', { method: 'POST', body: { username: 'ICT-CS6/25280/24', password: 'student123' } });
  const demoStu = r.cookie;
  check('demo student login', r.status === 200);
  r = await req('/api/student/results', { cookie: demoStu });
  const before = r.j.results.length;
  check('demo student has published results', before >= 2, 'count=' + before);
  r = await req('/api/login', { method: 'POST', body: { username: 'j.mwangi', password: 'staff123' } });
  const lec = r.cookie;
  check('lecturer login', r.status === 200 && r.j.user.staffRole === 'lecturer');
  r = await req('/api/staff/dashboard', { cookie: lec });
  check('lecturer has units', r.j.units.length >= 10, 'units=' + r.j.units.length);
  const unit103 = r.j.units.find((u) => u.code === 'CS6-103');
  r = await req('/api/staff/units/' + unit103.id + '/classlist', { cookie: lec });
  check('class list', r.status === 200 && r.j.students.length >= 3, 'n=' + (r.j.students || []).length);
  const entries = r.j.students.map((s) => ({ studentId: s.studentId, cat: 24, exam: 55 }));
  r = await req('/api/staff/units/' + unit103.id + '/attendance', { method: 'POST', cookie: lec, body: { present: r.j.students.map((s) => s.studentId) } });
  check('attendance saved', r.status === 200);
  r = await req('/api/staff/units/' + unit103.id + '/marks', { method: 'POST', cookie: lec, body: { entries, submit: true } });
  check('marks submitted', r.status === 200, JSON.stringify(r.j));
  r = await req('/api/student/results', { cookie: demoStu });
  check('submitted marks not yet visible', r.j.results.length === before);
  r = await req('/api/login', { method: 'POST', body: { username: 'hod.ict', password: 'hod123' } });
  const hod = r.cookie;
  r = await req('/api/staff/marks/pending', { cookie: hod });
  check('HOD sees pending marks', r.status === 200 && r.j.some((g) => g.unit.code === 'CS6-103'));
  r = await req('/api/staff/marks/' + unit103.id + '/approve', { method: 'POST', cookie: hod, body: {} });
  check('HOD approves/publishes', r.status === 200, JSON.stringify(r.j));
  r = await req('/api/student/results', { cookie: demoStu });
  const cs103 = r.j.results.find((x) => x.unitCode === 'CS6-103');
  check('student sees published result', !!cs103 && cs103.total === 79 && cs103.grade === 'A', JSON.stringify(cs103));
  // Lecturer cannot approve (role isolation within staff)
  r = await req('/api/staff/marks/' + unit103.id + '/approve', { method: 'POST', cookie: lec, body: {} });
  check('lecturer denied HOD approval', r.status === 403);
  // CSV export + audit
  r = await req('/api/admin/finance/export.csv', { cookie: admin });
  check('CSV export', r.status === 200 && (r.j.text || '').includes('Admission Number'));
  r = await req('/api/admin/audit', { cookie: admin });
  check('audit log populated', r.j.length >= 5);
  // Wrong password
  r = await req('/api/login', { method: 'POST', body: { username: 'admin', password: 'wrong' } });
  check('wrong password rejected', r.status === 401);
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('E2E crashed:', e); process.exit(1); });
