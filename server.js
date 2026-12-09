'use strict';
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { buildSeed } = require('./seed');

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '1mb' }));
let ready = false;
app.use((req, res, next) => {
  if (!ready && req.path.startsWith('/api/')) return res.status(503).json({ error: 'System starting, try again in a few seconds.' });
  next();
});

// ---------- Persistence: Neon Postgres JSONB document, file fallback ----------
let db = null; // in-memory state
let pgPool = null;
const DATA_FILE = path.join(__dirname, 'data.json');
let saveTimer = null;

async function loadState() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3, connectionTimeoutMillis: 15000 });
    await pgPool.query('CREATE SCHEMA IF NOT EXISTS knp_portal');
    await pgPool.query('CREATE TABLE IF NOT EXISTS knp_portal.state (id int PRIMARY KEY, doc jsonb NOT NULL, updated_at timestamptz DEFAULT now())');
    const r = await pgPool.query('SELECT doc FROM knp_portal.state WHERE id = 1');
    if (r.rows.length) { db = r.rows[0].doc; console.log('[knp] state loaded from Postgres'); return; }
    db = seedWithHashes();
    await persistNow();
    console.log('[knp] seeded fresh state into Postgres');
    return;
  }
  if (fs.existsSync(DATA_FILE)) { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); console.log('[knp] state loaded from data.json'); return; }
  db = seedWithHashes();
  await persistNow();
  console.log('[knp] seeded fresh state into data.json');
}
async function persistNow() {
  if (pgPool) {
    await pgPool.query(
      'INSERT INTO knp_portal.state (id, doc, updated_at) VALUES (1, $1, now()) ON CONFLICT (id) DO UPDATE SET doc = $1, updated_at = now()',
      [JSON.stringify(db)]);
  } else {
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DATA_FILE);
  }
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persistNow().catch((e) => console.error('[knp] persist failed:', e.message)), 150);
}

// ---------- Auth ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return salt + ':' + hash;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(String(pw), salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}
function seedWithHashes() {
  const s = buildSeed();
  for (const u of s.users) { u.passHash = hashPassword(u.password); delete u.password; }
  return s;
}
const sessions = new Map(); // token -> {userId, expires}
function makeSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId, expires: Date.now() + 1000 * 60 * 60 * 12 });
  return token;
}
function currentUser(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/(?:^|;\s*)knp_session=([a-f0-9]+)/);
  if (!m) return null;
  const s = sessions.get(m[1]);
  if (!s || s.expires < Date.now()) return null;
  return db.users.find((u) => u.id === s.userId && u.active) || null;
}
function requireRole(...roles) {
  return (req, res, next) => {
    const u = currentUser(req);
    if (!u) return res.status(401).json({ error: 'Please log in first.' });
    if (roles.length && !roles.includes(u.role)) return res.status(403).json({ error: 'Access denied for your role.' });
    req.user = u; next();
  };
}
const staffOnly = (...staffRoles) => (req, res, next) => {
  const u = currentUser(req);
  if (!u) return res.status(401).json({ error: 'Please log in first.' });
  if (u.role === 'admin') { req.user = u; return next(); }
  if (u.role !== 'staff' || (staffRoles.length && !staffRoles.includes(u.staffRole)))
    return res.status(403).json({ error: 'Access denied for your role.' });
  req.user = u; next();
};

// ---------- Helpers ----------
const uid = (p) => p + crypto.randomBytes(6).toString('hex');
const today = () => new Date().toISOString().slice(0, 10);
const deptOf = (id) => db.departments.find((d) => d.id === id);
const progOf = (id) => db.programmes.find((p) => p.id === id);
const studentOf = (id) => db.students.find((s) => s.id === id);
const staffOf = (id) => db.staff.find((s) => s.id === id);
const unitOf = (id) => db.units.find((u) => u.id === id);
function balanceOf(studentId) {
  return db.ledger.filter((e) => e.studentId === studentId)
    .reduce((sum, e) => sum + (e.debit || 0) - (e.credit || 0), 0);
}
function gradeOf(total) {
  if (total >= 70) return 'A'; if (total >= 60) return 'B'; if (total >= 50) return 'C';
  if (total >= 40) return 'D'; return 'E';
}
function audit(actor, action) {
  db.audit.unshift({ id: uid('aud'), at: new Date().toISOString(), actor, action });
  db.audit = db.audit.slice(0, 300);
}
function publicUser(u) {
  return { id: u.id, username: u.username, role: u.role, staffRole: u.staffRole, name: u.name, refId: u.refId };
}
function enrichStudent(s) {
  const p = progOf(s.programmeId); const d = deptOf(s.deptId);
  return { ...s, programmeName: p ? p.name : '', programmeCode: p ? p.code : '', deptName: d ? d.name : '', balance: balanceOf(s.id) };
}
function enrichUnit(u) {
  const p = progOf(u.programmeId); const l = u.lecturerId ? staffOf(u.lecturerId) : null;
  return { ...u, programmeName: p ? p.name : '', lecturerName: l ? l.name : 'Not assigned' };
}
const bad = (res, msg) => res.status(400).json({ error: msg });

// ---------- Public ----------
app.get('/api/public', (req, res) => {
  res.json({
    departments: db.departments,
    programmes: db.programmes.map((p) => ({ ...p, deptName: deptOf(p.deptId)?.name || '' })),
    announcements: db.announcements.filter((a) => a.audience === 'all'),
    settings: db.settings, intakes: db.intakes,
  });
});
app.post('/api/apply', (req, res) => {
  const { name, email, phone, idNumber, kcseGrade, programmeId, intake, route } = req.body || {};
  if (!name || !email || !phone || !programmeId || !intake) return bad(res, 'Please fill in name, email, phone, programme and intake.');
  if (!progOf(programmeId)) return bad(res, 'Selected programme does not exist.');
  if (db.applications.some((a) => a.email === email && a.status === 'pending'))
    return bad(res, 'An application with this email is already pending.');
  const appRec = {
    id: uid('app'), name: String(name).trim(), email: String(email).trim(), phone: String(phone).trim(),
    idNumber: String(idNumber || ''), kcseGrade: String(kcseGrade || ''), programmeId, intake,
    route: route === 'KUCCPS' ? 'KUCCPS' : 'Direct', status: 'pending', appliedAt: today(), admissionNumber: '',
  };
  db.applications.unshift(appRec); save();
  res.json({ ok: true, message: 'Application received. The Registrar will review it and issue an admission letter if approved.', id: appRec.id });
});

// ---------- Auth routes ----------
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = db.users.find((x) => x.username.toLowerCase() === String(username || '').trim().toLowerCase());
  if (!u || !u.active || !verifyPassword(password || '', u.passHash))
    return res.status(401).json({ error: 'Invalid username or password.' });
  const token = makeSession(u.id);
  res.setHeader('Set-Cookie', 'knp_session=' + token + '; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200');
  res.json({ ok: true, user: publicUser(u) });
});
app.post('/api/logout', (req, res) => {
  const m = (req.headers.cookie || '').match(/knp_session=([a-f0-9]+)/);
  if (m) sessions.delete(m[1]);
  res.setHeader('Set-Cookie', 'knp_session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/me', requireRole(), (req, res) => res.json({ user: publicUser(req.user) }));
app.post('/api/change-password', requireRole(), (req, res) => {
  const { current, next } = req.body || {};
  if (!verifyPassword(current || '', req.user.passHash)) return bad(res, 'Current password is wrong.');
  if (!next || String(next).length < 6) return bad(res, 'New password must be at least 6 characters.');
  req.user.passHash = hashPassword(next); save();
  res.json({ ok: true, message: 'Password changed.' });
});

// ---------- Admin ----------
const admin = requireRole('admin');
app.get('/api/admin/dashboard', admin, (req, res) => {
  const collected = db.ledger.reduce((s, e) => s + (e.credit || 0), 0);
  const charged = db.ledger.reduce((s, e) => s + (e.debit || 0), 0);
  res.json({
    students: db.students.filter((s) => s.status === 'active').length,
    staff: db.staff.length, departments: db.departments.length, programmes: db.programmes.length,
    pendingApplications: db.applications.filter((a) => a.status === 'pending').length,
    feesCharged: charged, feesCollected: collected, outstanding: charged - collected,
    hostelBeds: db.hostels.reduce((s, h) => s + h.rooms.reduce((a, r) => a + r.beds, 0), 0),
    hostelOccupied: db.hostels.reduce((s, h) => s + h.rooms.reduce((a, r) => a + r.occupants.length, 0), 0),
    recentAudit: db.audit.slice(0, 8),
    byDepartment: db.departments.map((d) => ({
      name: d.name, students: db.students.filter((s) => s.deptId === d.id && s.status === 'active').length,
    })),
  });
});
app.get('/api/admin/applications', admin, (req, res) => {
  res.json(db.applications.map((a) => {
    const p = progOf(a.programmeId);
    return { ...a, programmeName: p ? p.name : '', deptName: p ? deptOf(p.deptId)?.name : '', level: p ? p.level : '' };
  }));
});
app.post('/api/admin/applications/:id/decision', admin, (req, res) => {
  const a = db.applications.find((x) => x.id === req.params.id);
  if (!a) return bad(res, 'Application not found.');
  if (a.status !== 'pending') return bad(res, 'Application already decided.');
  const { decision } = req.body || {};
  if (decision === 'reject') {
    a.status = 'rejected'; audit(req.user.name, 'Rejected application from ' + a.name); save();
    return res.json({ ok: true, message: 'Application rejected.' });
  }
  if (decision !== 'approve') return bad(res, 'Decision must be approve or reject.');
  const p = progOf(a.programmeId); const d = deptOf(p.deptId);
  const seq = ++db.seq;
  const adm = d.code + '-' + p.code + '/' + seq + '/' + String(new Date().getFullYear()).slice(2);
  const student = {
    id: uid('stu'), name: a.name, admissionNumber: adm, email: a.email, phone: a.phone,
    programmeId: p.id, deptId: p.deptId, level: p.level, intake: a.intake,
    currentModule: 1, status: 'active', guardian: '', kcseGrade: a.kcseGrade, gender: '',
  };
  db.students.push(student);
  db.users.push({
    id: uid('usr'), username: adm, passHash: hashPassword('student123'),
    role: 'student', staffRole: '', refId: student.id, name: a.name, active: true,
  });
  db.ledger.push({
    id: uid('led'), studentId: student.id, date: today(),
    description: 'Tuition & fees ' + db.settings.currentTerm,
    debit: Math.round(p.feePerYear / 3), credit: 0, method: '', ref: '',
  });
  a.status = 'approved'; a.admissionNumber = adm;
  audit(req.user.name, 'Approved application: ' + a.name + ' admitted as ' + adm);
  save();
  res.json({ ok: true, message: a.name + ' admitted. Admission number: ' + adm + ' (initial password: student123)', admissionNumber: adm });
});
app.get('/api/admin/students', admin, (req, res) => {
  const { q, deptId, programmeId, level, status } = req.query;
  let list = db.students.map(enrichStudent);
  if (q) list = list.filter((s) => (s.name + s.admissionNumber).toLowerCase().includes(String(q).toLowerCase()));
  if (deptId) list = list.filter((s) => s.deptId === deptId);
  if (programmeId) list = list.filter((s) => s.programmeId === programmeId);
  if (level) list = list.filter((s) => String(s.level) === String(level));
  if (status) list = list.filter((s) => s.status === status);
  res.json(list);
});
app.post('/api/admin/students/:id', admin, (req, res) => {
  const s = studentOf(req.params.id);
  if (!s) return bad(res, 'Student not found.');
  const { name, email, phone, status, currentModule } = req.body || {};
  if (name) s.name = name; if (email) s.email = email; if (phone) s.phone = phone;
  if (status && ['active', 'suspended', 'graduated'].includes(status)) s.status = status;
  if (currentModule) s.currentModule = Number(currentModule);
  audit(req.user.name, 'Updated student ' + s.admissionNumber + ' (' + s.status + ')');
  save(); res.json({ ok: true, student: enrichStudent(s) });
});
app.get('/api/admin/staff', admin, (req, res) =>
  res.json(db.staff.map((s) => ({ ...s, deptName: deptOf(s.deptId)?.name || '' }))));
app.post('/api/admin/staff', admin, (req, res) => {
  const { name, deptId, staffRole, title, email, phone, username, password } = req.body || {};
  if (!name || !deptId || !staffRole || !username) return bad(res, 'Name, department, role and username are required.');
  if (db.users.some((u) => u.username.toLowerCase() === String(username).toLowerCase())) return bad(res, 'Username already taken.');
  const staff = {
    id: uid('staff'), staffNumber: 'KNP/ST/' + String(db.staff.length + 1).padStart(3, '0'),
    name, deptId, staffRole, title: title || staffRole, email: email || '', phone: phone || '',
  };
  db.staff.push(staff);
  db.users.push({
    id: uid('usr'), username, passHash: hashPassword(password || 'staff123'),
    role: 'staff', staffRole, refId: staff.id, name, active: true,
  });
  audit(req.user.name, 'Added staff ' + name + ' (' + staffRole + ')');
  save(); res.json({ ok: true, staff });
});
app.post('/api/admin/staff/:id', admin, (req, res) => {
  const s = staffOf(req.params.id);
  if (!s) return bad(res, 'Staff not found.');
  const { name, deptId, staffRole, title, email, phone } = req.body || {};
  Object.assign(s, { name: name || s.name, deptId: deptId || s.deptId, staffRole: staffRole || s.staffRole, title: title || s.title, email: email || s.email, phone: phone || s.phone });
  const u = db.users.find((x) => x.refId === s.id);
  if (u) { u.staffRole = s.staffRole; u.name = s.name; }
  audit(req.user.name, 'Updated staff ' + s.name); save();
  res.json({ ok: true, staff: s });
});
app.get('/api/admin/academics', admin, (req, res) => res.json({
  departments: db.departments, programmes: db.programmes.map((p) => ({ ...p, deptName: deptOf(p.deptId)?.name || '' })),
  units: db.units.map(enrichUnit), terms: db.terms, intakes: db.intakes, settings: db.settings,
  staff: db.staff.map((s) => ({ id: s.id, name: s.name, staffRole: s.staffRole })),
}));
app.post('/api/admin/departments', admin, (req, res) => {
  const { code, name } = req.body || {};
  if (!code || !name) return bad(res, 'Code and name required.');
  const d = { id: uid('dept'), code: String(code).toUpperCase(), name, hod: '' };
  db.departments.push(d); audit(req.user.name, 'Added department ' + name); save();
  res.json({ ok: true, department: d });
});
app.post('/api/admin/programmes', admin, (req, res) => {
  const { code, name, deptId, level, entry, modules, examBody, feePerYear } = req.body || {};
  if (!code || !name || !deptId) return bad(res, 'Code, name and department required.');
  const p = {
    id: uid('prog'), code: String(code).toUpperCase(), name, deptId, level: Number(level) || 6,
    entry: entry || '', modules: Number(modules) || 6, examBody: examBody || 'CDACC',
    intakes: ['January', 'May', 'September'], feePerYear: Number(feePerYear) || 56420,
  };
  db.programmes.push(p); audit(req.user.name, 'Added programme ' + name); save();
  res.json({ ok: true, programme: p });
});
app.post('/api/admin/units', admin, (req, res) => {
  const { code, name, programmeId, module, lecturerId } = req.body || {};
  if (!code || !name || !programmeId) return bad(res, 'Code, name and programme required.');
  const u = { id: uid('unit'), code, name, programmeId, module: Number(module) || 1, lecturerId: lecturerId || '' };
  db.units.push(u); audit(req.user.name, 'Added unit ' + code); save();
  res.json({ ok: true, unit: enrichUnit(u) });
});
app.post('/api/admin/units/:id/lecturer', admin, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u) return bad(res, 'Unit not found.');
  u.lecturerId = (req.body || {}).lecturerId || '';
  audit(req.user.name, 'Assigned lecturer to ' + u.code); save();
  res.json({ ok: true, unit: enrichUnit(u) });
});
app.post('/api/admin/settings', admin, (req, res) => {
  const { currentTerm, examCardMaxBalance, paybill } = req.body || {};
  if (currentTerm) { db.settings.currentTerm = currentTerm; db.terms.forEach((t) => { t.current = t.name === currentTerm; }); }
  if (examCardMaxBalance !== undefined) db.settings.examCardMaxBalance = Number(examCardMaxBalance);
  if (paybill) db.settings.paybill = String(paybill);
  audit(req.user.name, 'Updated system settings'); save();
  res.json({ ok: true, settings: db.settings });
});
app.get('/api/admin/finance', admin, (req, res) => {
  const students = db.students.map(enrichStudent);
  res.json({
    feeStructures: db.programmes.map((p) => ({ programme: p.name, code: p.code, level: p.level, feePerYear: p.feePerYear, capitation: 30000, studentPays: p.feePerYear - 30000 })),
    defaulters: students.filter((s) => s.balance > 0).sort((a, b) => b.balance - a.balance),
    recentPayments: db.ledger.filter((e) => e.credit > 0).slice(-20).reverse()
      .map((e) => ({ ...e, studentName: studentOf(e.studentId)?.name || '', admissionNumber: studentOf(e.studentId)?.admissionNumber || '' })),
    totals: {
      charged: db.ledger.reduce((s, e) => s + (e.debit || 0), 0),
      collected: db.ledger.reduce((s, e) => s + (e.credit || 0), 0),
      capitation: db.ledger.filter((e) => e.method === 'Capitation').reduce((s, e) => s + e.credit, 0),
      helb: db.ledger.filter((e) => e.method === 'HELB').reduce((s, e) => s + e.credit, 0),
    },
  });
});
function recordPayment(req, res) {
  const { admissionNumber, amount, method, ref, description } = req.body || {};
  const s = db.students.find((x) => x.admissionNumber.toLowerCase() === String(admissionNumber || '').trim().toLowerCase());
  if (!s) return bad(res, 'No student with admission number ' + admissionNumber);
  const amt = Number(amount);
  if (!amt || amt <= 0) return bad(res, 'Enter a valid amount.');
  const e = {
    id: uid('led'), studentId: s.id, date: today(),
    description: description || 'Fee payment', debit: 0, credit: amt,
    method: method || 'M-Pesa Paybill ' + db.settings.paybill, ref: ref || '',
  };
  db.ledger.push(e);
  audit(req.user.name, 'Recorded KES ' + amt + ' payment for ' + s.admissionNumber);
  save();
  res.json({ ok: true, message: 'Payment recorded for ' + s.name + '. New balance: KES ' + balanceOf(s.id).toLocaleString(), balance: balanceOf(s.id) });
}
app.post('/api/admin/payments', admin, recordPayment);
app.post('/api/finance/payments', staffOnly('finance', 'registrar'), recordPayment);
app.get('/api/admin/finance/export.csv', admin, (req, res) => {
  const rows = [['Admission Number', 'Name', 'Programme', 'Department', 'Level', 'Balance KES']];
  for (const s of db.students.map(enrichStudent))
    rows.push([s.admissionNumber, s.name, s.programmeName, s.deptName, s.level, s.balance]);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="knp-fee-balances.csv"');
  res.send(rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'));
});
app.get('/api/admin/hostels', admin, (req, res) => res.json(db.hostels.map((h) => ({
  ...h, rooms: h.rooms.map((r) => ({ ...r, occupantNames: r.occupants.map((id) => studentOf(id)?.name || id) })),
}))));
app.post('/api/admin/hostels', admin, (req, res) => {
  const { name, gender, rooms, bedsPerRoom } = req.body || {};
  if (!name) return bad(res, 'Hostel name required.');
  const h = {
    id: uid('hos'), name, gender: gender || 'Mixed',
    rooms: Array.from({ length: Number(rooms) || 4 }, (_, i) => ({ id: uid('room'), number: String(101 + i), beds: Number(bedsPerRoom) || 4, occupants: [] })),
  };
  db.hostels.push(h); audit(req.user.name, 'Added hostel ' + name); save();
  res.json({ ok: true, hostel: h });
});
app.post('/api/admin/announcements', admin, (req, res) => {
  const { title, body, audience } = req.body || {};
  if (!title || !body) return bad(res, 'Title and body required.');
  const a = { id: uid('ann'), title, body, audience: audience || 'all', at: today(), by: req.user.name };
  db.announcements.unshift(a); audit(req.user.name, 'Published announcement: ' + title); save();
  res.json({ ok: true, announcement: a });
});
app.get('/api/admin/audit', admin, (req, res) => res.json(db.audit));
app.get('/api/admin/users', admin, (req, res) =>
  res.json(db.users.map((u) => ({ id: u.id, username: u.username, role: u.role, staffRole: u.staffRole, name: u.name, active: u.active }))));
app.post('/api/admin/users/:id/toggle', admin, (req, res) => {
  const u = db.users.find((x) => x.id === req.params.id);
  if (!u) return bad(res, 'User not found.');
  if (u.username === 'admin') return bad(res, 'The main admin account cannot be disabled.');
  u.active = !u.active; audit(req.user.name, (u.active ? 'Enabled' : 'Disabled') + ' user ' + u.username); save();
  res.json({ ok: true, active: u.active });
});
app.get('/api/admin/admission-letter/:studentId', admin, (req, res) => {
  const s = studentOf(req.params.studentId);
  if (!s) return bad(res, 'Student not found.');
  res.json({ student: enrichStudent(s), settings: db.settings });
});

// ---------- Staff ----------
const staff = staffOnly();
function myUnits(user) {
  if (user.role === 'admin') return db.units;
  const me = staffOf(user.refId);
  if (!me) return [];
  if (user.staffRole === 'hod') {
    const deptProgs = db.programmes.filter((p) => p.deptId === me.deptId).map((p) => p.id);
    return db.units.filter((u) => deptProgs.includes(u.programmeId));
  }
  return db.units.filter((u) => u.lecturerId === me.id);
}
app.get('/api/staff/dashboard', staff, (req, res) => {
  const me = staffOf(req.user.refId);
  const units = myUnits(req.user);
  const studentIds = new Set(db.registrations.filter((r) => units.some((u) => u.id === r.unitId)).map((r) => r.studentId));
  res.json({
    me: me ? { ...me, deptName: deptOf(me.deptId)?.name || '' } : { name: req.user.name, staffRole: 'admin' },
    units: units.map(enrichUnit), studentCount: studentIds.size,
    pendingMarks: db.marks.filter((m) => m.status === 'submitted' && units.some((u) => u.id === m.unitId)).length,
    announcements: db.announcements.filter((a) => a.audience === 'all' || a.audience === 'staff'),
    settings: db.settings,
  });
});
app.get('/api/staff/units/:id/classlist', staff, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u) return bad(res, 'Unit not found.');
  if (!myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'This unit is not assigned to you.' });
  const regs = db.registrations.filter((r) => r.unitId === u.id);
  res.json({
    unit: enrichUnit(u),
    students: regs.map((r) => {
      const s = studentOf(r.studentId);
      const m = db.marks.find((x) => x.unitId === u.id && x.studentId === r.studentId && x.term === db.settings.currentTerm);
      return { studentId: r.studentId, name: s?.name || '', admissionNumber: s?.admissionNumber || '', mark: m || null };
    }),
    attendance: db.attendance.filter((a) => a.unitId === u.id).slice(-10).reverse(),
    materials: db.materials.filter((m) => m.unitId === u.id),
  });
});
app.post('/api/staff/units/:id/attendance', staff, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u || !myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'Unit not assigned to you.' });
  const { date, present } = req.body || {};
  const rec = { id: uid('att'), unitId: u.id, date: date || today(), present: Array.isArray(present) ? present : [], by: req.user.name };
  db.attendance.push(rec); save();
  res.json({ ok: true, message: 'Attendance saved: ' + rec.present.length + ' present on ' + rec.date });
});
app.post('/api/staff/units/:id/marks', staff, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u || !myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'Unit not assigned to you.' });
  const { entries, submit } = req.body || {};
  if (!Array.isArray(entries)) return bad(res, 'Entries required.');
  for (const e of entries) {
    const cat = Number(e.cat); const exam = Number(e.exam);
    if (isNaN(cat) || isNaN(exam) || cat < 0 || cat > 30 || exam < 0 || exam > 70)
      return bad(res, 'CAT must be 0-30 and exam 0-70.');
    let m = db.marks.find((x) => x.unitId === u.id && x.studentId === e.studentId && x.term === db.settings.currentTerm);
    if (!m) { m = { id: uid('mk'), unitId: u.id, studentId: e.studentId, term: db.settings.currentTerm }; db.marks.push(m); }
    if (m.status === 'published') return bad(res, 'Results already published for this unit.');
    m.cat = cat; m.exam = exam; m.status = submit ? 'submitted' : 'draft';
  }
  audit(req.user.name, (submit ? 'Submitted' : 'Saved draft') + ' marks for ' + u.code);
  save();
  res.json({ ok: true, message: submit ? 'Marks submitted for HOD approval.' : 'Draft marks saved.' });
});
app.get('/api/staff/marks/pending', staffOnly('hod'), (req, res) => {
  const units = myUnits(req.user);
  const pending = db.marks.filter((m) => m.status === 'submitted' && units.some((u) => u.id === m.unitId));
  const byUnit = {};
  for (const m of pending) {
    const u = unitOf(m.unitId);
    byUnit[u.id] = byUnit[u.id] || { unit: enrichUnit(u), entries: [] };
    const s = studentOf(m.studentId);
    byUnit[u.id].entries.push({ ...m, total: m.cat + m.exam, grade: gradeOf(m.cat + m.exam), studentName: s?.name || '', admissionNumber: s?.admissionNumber || '' });
  }
  res.json(Object.values(byUnit));
});
app.post('/api/staff/marks/:unitId/approve', staffOnly('hod'), (req, res) => {
  const u = unitOf(req.params.unitId);
  if (!u || !myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'Unit not in your department.' });
  let n = 0;
  for (const m of db.marks.filter((x) => x.unitId === u.id && x.status === 'submitted')) { m.status = 'published'; n++; }
  audit(req.user.name, 'Approved & published ' + n + ' results for ' + u.code);
  save();
  res.json({ ok: true, message: n + ' results published for ' + u.code + '. Students can now see them.' });
});
app.post('/api/staff/units/:id/materials', staff, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u || !myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'Unit not assigned to you.' });
  const { title, body } = req.body || {};
  if (!title || !body) return bad(res, 'Title and content required.');
  const m = { id: uid('mat'), unitId: u.id, title, body, by: req.user.name, at: today() };
  db.materials.unshift(m); save();
  res.json({ ok: true, material: m });
});
app.post('/api/staff/units/:id/message', staff, (req, res) => {
  const u = unitOf(req.params.id);
  if (!u || !myUnits(req.user).some((x) => x.id === u.id)) return res.status(403).json({ error: 'Unit not assigned to you.' });
  const { body } = req.body || {};
  if (!body) return bad(res, 'Message required.');
  const m = { id: uid('msg'), unitId: u.id, from: req.user.name, body, at: today() };
  db.messages.unshift(m); save();
  res.json({ ok: true, message: 'Message sent to ' + u.code + ' class.' });
});
app.get('/api/staff/registrar', staffOnly('registrar', 'hod'), (req, res) => res.json({
  applications: db.applications.map((a) => ({ ...a, programmeName: progOf(a.programmeId)?.name || '' })),
  students: db.students.map(enrichStudent),
}));
app.get('/api/staff/finance', staffOnly('finance'), (req, res) => res.json({
  students: db.students.map(enrichStudent).sort((a, b) => b.balance - a.balance),
  recentPayments: db.ledger.filter((e) => e.credit > 0).slice(-20).reverse()
    .map((e) => ({ ...e, studentName: studentOf(e.studentId)?.name || '', admissionNumber: studentOf(e.studentId)?.admissionNumber || '' })),
}));
app.get('/api/staff/timetable', staff, (req, res) => {
  const units = myUnits(req.user).slice(0, 10);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  res.json(units.map((u, i) => ({
    day: days[i % 5], time: ['08:00-10:00', '10:30-12:30', '14:00-16:00'][i % 3],
    unit: enrichUnit(u), venue: 'Room ' + (10 + (i % 8)),
  })));
});

// ---------- Student ----------
const student = requireRole('student');
function meStudent(req) { return studentOf(req.user.refId); }
app.get('/api/student/dashboard', student, (req, res) => {
  const s = meStudent(req);
  const myUnitIds = db.registrations.filter((r) => r.studentId === s.id).map((r) => r.unitId);
  res.json({
    student: enrichStudent(s), settings: db.settings,
    registeredUnits: myUnitIds.map((id) => enrichUnit(unitOf(id))).filter(Boolean),
    announcements: db.announcements.filter((a) => a.audience === 'all' || a.audience === 'students'),
    messages: db.messages.filter((m) => myUnitIds.includes(m.unitId)).slice(0, 10),
    hostel: (() => {
      for (const h of db.hostels) for (const r of h.rooms)
        if (r.occupants.includes(s.id)) return { hostel: h.name, room: r.number };
      return null;
    })(),
  });
});
app.get('/api/student/fees', student, (req, res) => {
  const s = meStudent(req);
  const p = progOf(s.programmeId);
  res.json({
    entries: db.ledger.filter((e) => e.studentId === s.id),
    balance: balanceOf(s.id), settings: db.settings,
    feeStructure: { feePerYear: p.feePerYear, capitation: 30000, studentPays: p.feePerYear - 30000, programme: p.name, level: p.level },
    admissionNumber: s.admissionNumber,
  });
});
app.get('/api/student/units', student, (req, res) => {
  const s = meStudent(req);
  const registered = new Set(db.registrations.filter((r) => r.studentId === s.id).map((r) => r.unitId));
  res.json({
    available: db.units.filter((u) => u.programmeId === s.programmeId)
      .map((u) => ({ ...enrichUnit(u), registered: registered.has(u.id) })),
    currentModule: s.currentModule,
  });
});
app.post('/api/student/units/register', student, (req, res) => {
  const s = meStudent(req);
  const { unitIds } = req.body || {};
  if (!Array.isArray(unitIds) || !unitIds.length) return bad(res, 'Select at least one unit.');
  let added = 0;
  for (const id of unitIds) {
    const u = unitOf(id);
    if (!u || u.programmeId !== s.programmeId) return bad(res, 'Unit does not belong to your programme.');
    if (!db.registrations.some((r) => r.studentId === s.id && r.unitId === id)) {
      db.registrations.push({ id: uid('reg'), studentId: s.id, unitId: id, term: db.settings.currentTerm });
      added++;
    }
  }
  save();
  res.json({ ok: true, message: added + ' unit(s) registered for ' + db.settings.currentTerm + '.' });
});
app.get('/api/student/results', student, (req, res) => {
  const s = meStudent(req);
  const results = db.marks.filter((m) => m.studentId === s.id && m.status === 'published')
    .map((m) => {
      const u = unitOf(m.unitId);
      return { ...m, unitCode: u?.code || '', unitName: u?.name || '', module: u?.module || '', total: m.cat + m.exam, grade: gradeOf(m.cat + m.exam) };
    });
  res.json({ student: enrichStudent(s), results });
});
app.get('/api/student/timetable', student, (req, res) => {
  const s = meStudent(req);
  const units = db.registrations.filter((r) => r.studentId === s.id)
    .map((r) => unitOf(r.unitId)).filter(Boolean).slice(0, 10);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  res.json(units.map((u, i) => ({
    day: days[i % 5], time: ['08:00-10:00', '10:30-12:30', '14:00-16:00'][i % 3],
    unit: enrichUnit(u), venue: 'Room ' + (10 + (i % 8)),
  })));
});
app.get('/api/student/hostels', student, (req, res) => {
  const s = meStudent(req);
  res.json(db.hostels.map((h) => ({
    id: h.id, name: h.name, gender: h.gender,
    rooms: h.rooms.map((r) => ({
      id: r.id, number: r.number, beds: r.beds, taken: r.occupants.length,
      free: r.beds - r.occupants.length, mine: r.occupants.includes(s.id),
    })),
  })));
});
app.post('/api/student/hostels/book', student, (req, res) => {
  const s = meStudent(req);
  const { hostelId, roomId } = req.body || {};
  for (const h of db.hostels) for (const r of h.rooms)
    if (r.occupants.includes(s.id)) return bad(res, 'You already have a bed in ' + h.name + ', Room ' + r.number + '.');
  const h = db.hostels.find((x) => x.id === hostelId);
  const room = h && h.rooms.find((r) => r.id === roomId);
  if (!room) return bad(res, 'Room not found.');
  if (room.occupants.length >= room.beds) return bad(res, 'That room is full. Choose another.');
  room.occupants.push(s.id); save();
  res.json({ ok: true, message: 'Bed booked: ' + h.name + ', Room ' + room.number + '.' });
});
app.get('/api/student/materials', student, (req, res) => {
  const s = meStudent(req);
  const myUnitIds = db.registrations.filter((r) => r.studentId === s.id).map((r) => r.unitId);
  res.json(db.materials.filter((m) => myUnitIds.includes(m.unitId))
    .map((m) => ({ ...m, unitCode: unitOf(m.unitId)?.code || '' })));
});
app.get('/api/student/exam-card', student, (req, res) => {
  const s = meStudent(req);
  const balance = balanceOf(s.id);
  if (balance > db.settings.examCardMaxBalance)
    return res.status(403).json({
      error: 'Exam card blocked: your fee balance is KES ' + balance.toLocaleString() +
        ', above the allowed KES ' + db.settings.examCardMaxBalance.toLocaleString() +
        '. Pay via M-Pesa Paybill ' + db.settings.paybill + ' using admission number ' + s.admissionNumber + ', then try again.',
      balance,
    });
  res.json({
    student: enrichStudent(s), settings: db.settings, balance,
    units: db.registrations.filter((r) => r.studentId === s.id).map((r) => enrichUnit(unitOf(r.unitId))).filter(Boolean),
  });
});
app.get('/api/student/admission-letter', student, (req, res) =>
  res.json({ student: enrichStudent(meStudent(req)), settings: db.settings }));

// ---------- Static + boot ----------
app.use((err, req, res, next) => {
  console.error('[knp] error', req.method, req.path, err && err.stack || err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Internal server error' });
});
app.use(express.static(path.join(__dirname, 'webroot')));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'webroot', 'index.html'));
});
app.listen(PORT, '0.0.0.0', () => console.log('[knp] Kitale National Polytechnic Portal on port ' + PORT));
(async () => {
  for (let attempt = 1; ; attempt++) {
    try { await loadState(); ready = true; console.log('[knp] ready'); break; }
    catch (e) {
      console.error('[knp] state load attempt ' + attempt + ' failed:', e.message);
      if (pgPool) { try { await pgPool.end(); } catch (x) {} pgPool = null; }
      await new Promise((r) => setTimeout(r, Math.min(30000, attempt * 5000)));
    }
  }
})();
