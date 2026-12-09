'use strict';
const $ = (s, el) => (el || document).querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kes = (n) => 'KES ' + Number(n || 0).toLocaleString('en-KE');
let ME = null; let PUB = null;

async function api(path, opts) {
  const r = await fetch(path, {
    method: (opts && opts.method) || 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: opts && opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
  return j;
}
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (isErr ? ' err' : '');
  setTimeout(() => { t.className = ''; }, 4200);
}
function topbar() {
  const nav = ME
    ? '<button onclick="goHome()">My Portal</button><button onclick="logout()">Logout (' + esc(ME.name.split(' ')[0]) + ')</button>'
    : '<a href="#apply">Apply Now</a><a href="#login">Portal Login</a>';
  return '<header class="topbar"><div class="crest">KNP</div><div><h1>Kitale National Polytechnic</h1>' +
    '<div class="motto">Skills for Life, Training for Industry</div></div><nav>' +
    '<a href="#home">Home</a>' + nav + '</nav></header>';
}
function footer() {
  return '<footer class="footer"><b>Kitale National Polytechnic</b> · P.O. Box 2162-30200, Kitale, Trans Nzoia County<br>' +
    'info@kitalenationalpolytechnic.ac.ke · 0721 379304 / 0780 379304<br>' +
    'Fees: M-Pesa Paybill 277758, account = your full admission number. No cash payments.</footer>';
}
function shell(html) { $('#app').innerHTML = topbar() + html + footer(); window.scrollTo(0, 0); }
async function goHome() {
  if (!ME) return renderLanding();
  if (ME.role === 'admin') return renderAdmin('dashboard');
  if (ME.role === 'staff') return renderStaff('dashboard');
  return renderStudent('dashboard');
}
async function logout() { await api('api/logout', { method: 'POST' }).catch(() => {}); ME = null; location.hash = '#home'; renderLanding(); }

// ---------------- Landing ----------------
async function renderLanding() {
  if (!PUB) PUB = await api('api/public');
  const progs = PUB.programmes.map((p) =>
    '<div class="card"><h3>' + esc(p.name) + '</h3>' +
    '<span class="tag gold">Level ' + p.level + '</span><span class="tag">' + esc(p.examBody) + '</span>' +
    '<p style="color:var(--muted);font-size:.92rem">' + esc(p.deptName) + '<br>Entry: ' + esc(p.entry) +
    '<br>Duration: ' + p.modules + ' modules · Intakes: Jan / May / Sep<br>Fees: ' + kes(p.feePerYear) + '/year</p></div>').join('');
  const depts = PUB.departments.map((d) => '<div class="card"><h3>' + esc(d.name) + '</h3><span class="tag">' + esc(d.code) + '</span></div>').join('');
  const news = PUB.announcements.map((a) =>
    '<div class="card"><h3>' + esc(a.title) + '</h3><p>' + esc(a.body) + '</p><p style="color:var(--muted);font-size:.85rem;margin-top:8px">' + esc(a.at) + ' · ' + esc(a.by) + '</p></div>').join('');
  shell(
    '<section class="hero"><div class="intakes">January · May · September Intakes</div>' +
    '<h2>A Polytechnic of Excellence in Competency Based Education, Training and Research</h2>' +
    '<p>Artisan (Level 4), Craft Certificate (Level 5) and Diploma (Level 6) programmes across 11 departments in Kitale, Trans Nzoia County.</p>' +
    '<div class="cta"><a class="btn gold" href="#apply">Apply Now</a><a class="btn ghost" style="color:#fff;border-color:#fff" href="#login">Portal Login</a></div></section>' +
    '<div class="wrap">' +
    '<h2 class="section-title">Our Departments</h2><p class="section-sub">Eleven academic departments offering CBET modular programmes examined by CDACC, KNEC, KASNEB and NITA.</p><div class="grid">' + depts + '</div>' +
    '<h2 class="section-title">Programmes</h2><p class="section-sub">Level 6 (Diploma): KCSE C- and above · Level 5 (Craft): KCSE D plain and above · Level 4 (Artisan): KCSE E and above.</p><div class="grid">' + progs + '</div>' +
    '<h2 class="section-title">Admissions</h2><div class="grid">' +
    '<div class="card"><h3>Through KUCCPS</h3><p>KCSE candidates choose Kitale National Polytechnic courses during the KUCCPS application window. Once placed, download your admission letter and report on the date given. Government scholarships and HELB loans are available through the Higher Education Financing portal.</p></div>' +
    '<div class="card"><h3>Direct Application</h3><p>Apply directly through this portal for the January, May or September intake. You will need your KCSE/KCPE result slip, birth certificate or ID, a passport photo and a medical form.</p><p style="margin-top:12px"><a class="btn" href="#apply">Start Application</a></p></div>' +
    '<div class="card"><h3>Fees &amp; Funding</h3><p>Tuition is about <b>' + kes(56420) + ' per year</b> for diploma programmes. Government capitation covers ' + kes(30000) + '; the student pays the balance, with HELB loans available. Pay by M-Pesa <b>Paybill 277758</b> using your full admission number (e.g. GA-CGA/25286/24). Cash is not accepted.</p></div>' +
    '</div>' +
    '<h2 class="section-title">News &amp; Announcements</h2><div class="grid">' + news + '</div>' +
    '</div>');
}

// ---------------- Login / Apply ----------------
function renderLogin() {
  shell('<div class="loginbox"><h2>Portal Login</h2><p class="sub">Admin, staff and students sign in here.<br>Students: username is your admission number.</p>' +
    '<form id="loginForm"><label>Username / Admission Number</label><input name="username" required autocomplete="username">' +
    '<label>Password</label><input name="password" type="password" required autocomplete="current-password">' +
    '<div id="loginErr"></div><button class="btn" style="width:100%;margin-top:18px">Sign In</button></form>' +
    '<div class="demo"><b>Demo accounts</b><br>Admin: <b>admin</b> / admin123<br>' +
    'HOD (ICT): <b>hod.ict</b> / hod123 · Lecturer: <b>j.mwangi</b> / staff123<br>' +
    'Registrar: <b>registrar</b> / reg123 · Finance: <b>finance</b> / fin123<br>' +
    'Student: <b>ICT-CS6/25280/24</b> / student123</div></div>');
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const r = await api('api/login', { method: 'POST', body: { username: f.get('username'), password: f.get('password') } });
      ME = r.user; toast('Welcome, ' + ME.name); goHome();
    } catch (err) { $('#loginErr').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  };
}
async function renderApply() {
  if (!PUB) PUB = await api('api/public');
  const opts = PUB.programmes.map((p) => '<option value="' + p.id + '">' + esc(p.name) + ' — Level ' + p.level + ' (' + esc(p.deptName) + ')</option>').join('');
  const intakes = PUB.intakes.map((i) => '<option>' + esc(i) + '</option>').join('');
  shell('<div class="wrap" style="max-width:640px"><h2 class="section-title">Apply for Admission</h2>' +
    '<p class="section-sub">Direct application to Kitale National Polytechnic. KUCCPS-placed students should report with their placement letter.</p>' +
    '<form id="applyForm" class="card"><label>Full Name</label><input name="name" required>' +
    '<label>Email</label><input name="email" type="email" required>' +
    '<label>Phone</label><input name="phone" required placeholder="07XX XXX XXX">' +
    '<label>ID / Birth Certificate Number</label><input name="idNumber">' +
    '<label>KCSE Mean Grade</label><select name="kcseGrade"><option>A</option><option>B+</option><option>B</option><option>B-</option><option>C+</option><option>C</option><option selected>C-</option><option>D+</option><option>D</option><option>D-</option><option>E</option></select>' +
    '<label>Programme</label><select name="programmeId">' + opts + '</select>' +
    '<label>Intake</label><select name="intake">' + intakes + '</select>' +
    '<label>Route</label><select name="route"><option>Direct</option><option>KUCCPS</option></select>' +
    '<div id="applyMsg"></div><button class="btn gold" style="width:100%;margin-top:18px">Submit Application</button></form></div>');
  $('#applyForm').onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    try {
      const r = await api('api/apply', { method: 'POST', body });
      $('#applyMsg').innerHTML = '<div class="alert ok">' + esc(r.message) + '</div>';
      e.target.reset();
    } catch (err) { $('#applyMsg').innerHTML = '<div class="alert err">' + esc(err.message) + '</div>'; }
  };
}
function sidebar(items, active, fn) {
  return '<aside class="sidebar"><div class="who"><b>' + esc(ME.name) + '</b><span>' +
    esc(ME.role === 'staff' ? ME.staffRole : ME.role) + ' portal</span></div>' +
    items.map(([key, label]) => '<button class="' + (key === active ? 'active' : '') + '" onclick="' + fn + '(\'' + key + '\')">' + label + '</button>').join('') +
    '</aside>';
}
function portalShell(items, active, fn, content) {
  shell('<div class="wrap"><div class="layout">' + sidebar(items, active, fn) + '<main>' + content + '</main></div></div>');
}
const table = (heads, rows) => '<div class="tablewrap"><table><thead><tr>' +
  heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
  (rows.length ? rows.join('') : '<tr><td colspan="' + heads.length + '">No records.</td></tr>') + '</tbody></table></div>';

// ---------------- Admin Portal ----------------
const ADMIN_MENU = [['dashboard', 'Dashboard'], ['admissions', 'Admissions'], ['students', 'Students'],
  ['staff', 'Staff'], ['academics', 'Academics'], ['finance', 'Finance'], ['hostels', 'Hostels'],
  ['announce', 'Announcements'], ['users', 'Users & Roles'], ['audit', 'Audit Log']];
async function renderAdmin(view) {
  try {
    if (view === 'dashboard') {
      const d = await api('api/admin/dashboard');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Admin Dashboard</h2><div class="stats">' +
        [['Active Students', d.students], ['Staff', d.staff], ['Departments', d.departments], ['Programmes', d.programmes],
         ['Pending Applications', d.pendingApplications], ['Fees Collected', kes(d.feesCollected)],
         ['Outstanding', kes(d.outstanding)], ['Hostel Occupancy', d.hostelOccupied + '/' + d.hostelBeds]]
          .map(([l, n]) => '<div class="stat"><div class="num">' + n + '</div><div class="lbl">' + l + '</div></div>').join('') + '</div>' +
        '<h3 style="color:var(--green);margin:16px 0 10px">Students by Department</h3>' +
        table(['Department', 'Active Students'], d.byDepartment.map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + x.students + '</td></tr>')) +
        '<h3 style="color:var(--green);margin:22px 0 10px">Recent Activity</h3>' +
        table(['When', 'Actor', 'Action'], d.recentAudit.map((a) => '<tr><td>' + esc(a.at.slice(0, 16).replace('T', ' ')) + '</td><td>' + esc(a.actor) + '</td><td>' + esc(a.action) + '</td></tr>')));
    } else if (view === 'admissions') {
      const apps = await api('api/admin/applications');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Admissions</h2><p class="section-sub">Approve to generate an admission number and student account (initial password: student123).</p>' +
        table(['Applicant', 'Programme', 'Grade', 'Route', 'Intake', 'Status', 'Action'], apps.map((a) =>
          '<tr><td><b>' + esc(a.name) + '</b><br><small>' + esc(a.email) + ' · ' + esc(a.phone) + '</small></td>' +
          '<td>' + esc(a.programmeName) + ' L' + a.level + '<br><small>' + esc(a.deptName) + '</small></td>' +
          '<td>' + esc(a.kcseGrade) + '</td><td>' + esc(a.route) + '</td><td>' + esc(a.intake) + '</td>' +
          '<td><span class="tag' + (a.status === 'approved' ? '' : a.status === 'rejected' ? ' red' : ' gold') + '">' + a.status + '</span>' +
          (a.admissionNumber ? '<br><small>' + esc(a.admissionNumber) + '</small>' : '') + '</td>' +
          '<td>' + (a.status === 'pending'
            ? '<button class="btn small" onclick="decideApp(\'' + a.id + '\',\'approve\')">Approve</button> <button class="btn small danger" onclick="decideApp(\'' + a.id + '\',\'reject\')">Reject</button>'
            : a.admissionNumber ? '<button class="btn small ghost" onclick="printLetterByAdm(\'' + esc(a.admissionNumber) + '\')">Admission Letter</button>' : '') + '</td></tr>')));
    } else if (view === 'students') {
      if (!PUB) PUB = await api('api/public');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Student Register</h2>' +
        '<div class="toolbar"><input id="stuQ" placeholder="Search name or admission number…" oninput="loadStudents()">' +
        '<select id="stuDept" onchange="loadStudents()"><option value="">All Departments</option>' +
        PUB.departments.map((d) => '<option value="' + d.id + '">' + esc(d.name) + '</option>').join('') + '</select>' +
        '<select id="stuStatus" onchange="loadStudents()"><option value="">All Statuses</option><option>active</option><option>suspended</option><option>graduated</option></select></div>' +
        '<div id="stuList">Loading…</div>');
      loadStudents();
    } else if (view === 'staff') {
      const list = await api('api/admin/staff');
      if (!PUB) PUB = await api('api/public');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Staff</h2>' +
        table(['Staff No', 'Name', 'Department', 'Role', 'Title', 'Contact'], list.map((s) =>
          '<tr><td>' + esc(s.staffNumber) + '</td><td><b>' + esc(s.name) + '</b></td><td>' + esc(s.deptName) + '</td>' +
          '<td><span class="tag">' + esc(s.staffRole) + '</span></td><td>' + esc(s.title) + '</td><td>' + esc(s.email) + '<br>' + esc(s.phone) + '</td></tr>')) +
        '<h3 style="color:var(--green);margin:24px 0 6px">Add Staff</h3><form id="staffForm" class="card">' +
        '<label>Full Name</label><input name="name" required><label>Department</label><select name="deptId">' +
        PUB.departments.map((d) => '<option value="' + d.id + '">' + esc(d.name) + '</option>').join('') + '</select>' +
        '<label>Role</label><select name="staffRole"><option>lecturer</option><option>hod</option><option>registrar</option><option>finance</option><option>ict</option></select>' +
        '<label>Title</label><input name="title"><label>Email</label><input name="email" type="email"><label>Phone</label><input name="phone">' +
        '<label>Username</label><input name="username" required><label>Initial Password</label><input name="password" value="staff123">' +
        '<button class="btn" style="margin-top:16px">Add Staff</button></form>');
      $('#staffForm').onsubmit = async (e) => {
        e.preventDefault();
        try { await api('api/admin/staff', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast('Staff added'); renderAdmin('staff'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'academics') {
      const a = await api('api/admin/academics');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Academics</h2><p class="section-sub">Current term: <b>' + esc(a.settings.currentTerm) + '</b> · Exam card max balance: ' + kes(a.settings.examCardMaxBalance) + ' · Paybill: ' + esc(a.settings.paybill) + '</p>' +
        '<form id="setForm" class="card"><h3>System Settings</h3><label>Current Term</label><select name="currentTerm">' +
        a.terms.map((t) => '<option' + (t.current ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select>' +
        '<label>Exam Card Maximum Balance (KES)</label><input name="examCardMaxBalance" type="number" value="' + a.settings.examCardMaxBalance + '">' +
        '<label>M-Pesa Paybill</label><input name="paybill" value="' + esc(a.settings.paybill) + '">' +
        '<button class="btn" style="margin-top:14px">Save Settings</button></form>' +
        '<h3 style="color:var(--green);margin:24px 0 10px">Programmes (' + a.programmes.length + ')</h3>' +
        table(['Code', 'Programme', 'Department', 'Level', 'Modules', 'Exam Body', 'Fees/Year'], a.programmes.map((p) =>
          '<tr><td>' + esc(p.code) + '</td><td><b>' + esc(p.name) + '</b></td><td>' + esc(p.deptName) + '</td><td>' + p.level + '</td><td>' + p.modules + '</td><td>' + esc(p.examBody) + '</td><td>' + kes(p.feePerYear) + '</td></tr>')) +
        '<h3 style="color:var(--green);margin:24px 0 10px">Units (' + a.units.length + ')</h3>' +
        table(['Code', 'Unit', 'Programme', 'Module', 'Lecturer'], a.units.slice(0, 60).map((u) =>
          '<tr><td>' + esc(u.code) + '</td><td>' + esc(u.name) + '</td><td>' + esc(u.programmeName) + '</td><td>' + u.module + '</td><td>' + esc(u.lecturerName) + '</td></tr>')));
      $('#setForm').onsubmit = async (e) => {
        e.preventDefault();
        try { await api('api/admin/settings', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast('Settings saved'); renderAdmin('academics'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'finance') {
      const f = await api('api/admin/finance');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Finance</h2><div class="stats">' +
        [['Charged', kes(f.totals.charged)], ['Collected', kes(f.totals.collected)], ['Capitation', kes(f.totals.capitation)], ['HELB', kes(f.totals.helb)]]
          .map(([l, n]) => '<div class="stat"><div class="num">' + n + '</div><div class="lbl">' + l + '</div></div>').join('') + '</div>' +
        '<form id="payForm" class="card"><h3>Record Payment</h3><label>Admission Number</label><input name="admissionNumber" required placeholder="ICT-CS6/25280/24">' +
        '<label>Amount (KES)</label><input name="amount" type="number" min="1" required>' +
        '<label>Method</label><select name="method"><option>M-Pesa Paybill 277758</option><option>Bank (Absa Kitale)</option><option>HELB</option><option>Capitation</option></select>' +
        '<label>Reference</label><input name="ref" placeholder="M-Pesa code"><button class="btn" style="margin-top:14px">Record Payment</button> ' +
        '<a class="btn ghost" href="api/admin/finance/export.csv">Export Balances CSV</a></form>' +
        '<h3 style="color:var(--green);margin:24px 0 10px">Fee Structures</h3>' +
        table(['Programme', 'Level', 'Fees/Year', 'Capitation', 'Student Pays'], f.feeStructures.map((x) =>
          '<tr><td>' + esc(x.programme) + '</td><td>' + x.level + '</td><td>' + kes(x.feePerYear) + '</td><td>' + kes(x.capitation) + '</td><td>' + kes(x.studentPays) + '</td></tr>')) +
        '<h3 style="color:var(--green);margin:24px 0 10px">Defaulters</h3>' +
        table(['Admission No', 'Name', 'Programme', 'Balance'], f.defaulters.slice(0, 30).map((s) =>
          '<tr><td>' + esc(s.admissionNumber) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.programmeName) + '</td><td><b>' + kes(s.balance) + '</b></td></tr>')) +
        '<h3 style="color:var(--green);margin:24px 0 10px">Recent Payments</h3>' +
        table(['Date', 'Student', 'Description', 'Method', 'Amount'], f.recentPayments.map((e) =>
          '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.studentName) + '<br><small>' + esc(e.admissionNumber) + '</small></td><td>' + esc(e.description) + '</td><td>' + esc(e.method) + '</td><td>' + kes(e.credit) + '</td></tr>')));
      $('#payForm').onsubmit = async (e) => {
        e.preventDefault();
        try { const r = await api('api/admin/payments', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast(r.message); renderAdmin('finance'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'hostels') {
      const hs = await api('api/admin/hostels');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Hostels</h2>' + hs.map((h) =>
          '<h3 style="color:var(--green);margin:18px 0 10px">' + esc(h.name) + ' (' + esc(h.gender) + ')</h3>' +
          table(['Room', 'Beds', 'Occupied', 'Occupants'], h.rooms.map((r) =>
            '<tr><td>' + esc(r.number) + '</td><td>' + r.beds + '</td><td>' + r.occupants.length + '</td><td>' + esc(r.occupantNames.join(', ') || '—') + '</td></tr>'))).join('') +
        '<form id="hosForm" class="card" style="margin-top:22px"><h3>Add Hostel Block</h3><label>Name</label><input name="name" required>' +
        '<label>Gender</label><select name="gender"><option>Male</option><option>Female</option><option>Mixed</option></select>' +
        '<label>Rooms</label><input name="rooms" type="number" value="6"><label>Beds per Room</label><input name="bedsPerRoom" type="number" value="4">' +
        '<button class="btn" style="margin-top:14px">Add Hostel</button></form>');
      $('#hosForm').onsubmit = async (e) => {
        e.preventDefault();
        try { await api('api/admin/hostels', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast('Hostel added'); renderAdmin('hostels'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'announce') {
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Publish Announcement</h2><form id="annForm" class="card">' +
        '<label>Title</label><input name="title" required><label>Message</label><textarea name="body" rows="4" required></textarea>' +
        '<label>Audience</label><select name="audience"><option value="all">Everyone (incl. public site)</option><option value="students">Students</option><option value="staff">Staff</option></select>' +
        '<button class="btn gold" style="margin-top:16px">Publish</button></form>');
      $('#annForm').onsubmit = async (e) => {
        e.preventDefault();
        try { await api('api/admin/announcements', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); PUB = null; toast('Announcement published'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'users') {
      const users = await api('api/admin/users');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Users &amp; Roles</h2>' +
        table(['Username', 'Name', 'Role', 'Staff Role', 'Active', 'Action'], users.map((u) =>
          '<tr><td>' + esc(u.username) + '</td><td>' + esc(u.name) + '</td><td><span class="tag">' + esc(u.role) + '</span></td>' +
          '<td>' + esc(u.staffRole || '—') + '</td><td>' + (u.active ? 'Yes' : 'No') + '</td>' +
          '<td><button class="btn small ' + (u.active ? 'danger' : '') + '" onclick="toggleUser(\'' + u.id + '\')">' + (u.active ? 'Disable' : 'Enable') + '</button></td></tr>')));
    } else if (view === 'audit') {
      const log = await api('api/admin/audit');
      portalShell(ADMIN_MENU, view, 'renderAdmin',
        '<h2 class="section-title">Audit Log</h2>' +
        table(['When', 'Actor', 'Action'], log.map((a) =>
          '<tr><td>' + esc(a.at.slice(0, 19).replace('T', ' ')) + '</td><td>' + esc(a.actor) + '</td><td>' + esc(a.action) + '</td></tr>')));
    }
  } catch (err) { toast(err.message, true); }
}
async function decideApp(id, decision) {
  try {
    const r = await api('api/admin/applications/' + id + '/decision', { method: 'POST', body: { decision } });
    toast(r.message); renderAdmin('admissions');
  } catch (err) { toast(err.message, true); }
}
async function toggleUser(id) {
  try { await api('api/admin/users/' + id + '/toggle', { method: 'POST', body: {} }); renderAdmin('users'); }
  catch (err) { toast(err.message, true); }
}
async function loadStudents() {
  const q = $('#stuQ').value; const dept = $('#stuDept').value; const st = $('#stuStatus').value;
  const list = await api('api/admin/students?q=' + encodeURIComponent(q) + '&deptId=' + dept + '&status=' + st);
  $('#stuList').innerHTML = table(['Admission No', 'Name', 'Programme', 'Dept', 'Module', 'Status', 'Balance', 'Actions'],
    list.map((s) => '<tr><td>' + esc(s.admissionNumber) + '</td><td><b>' + esc(s.name) + '</b><br><small>' + esc(s.phone) + '</small></td>' +
      '<td>' + esc(s.programmeName) + ' L' + s.level + '</td><td>' + esc(s.deptName) + '</td><td>' + s.currentModule + '</td>' +
      '<td><span class="tag' + (s.status === 'active' ? '' : ' red') + '">' + s.status + '</span></td><td>' + kes(s.balance) + '</td>' +
      '<td><button class="btn small ghost" onclick="studentAction(\'' + s.id + '\',\'suspended\')">Suspend</button> ' +
      '<button class="btn small ghost" onclick="studentAction(\'' + s.id + '\',\'active\')">Activate</button> ' +
      '<button class="btn small ghost" onclick="studentAction(\'' + s.id + '\',\'graduated\')">Graduate</button> ' +
      '<button class="btn small" onclick="printLetter(\'' + s.id + '\')">Letter</button></td></tr>'));
}
async function studentAction(id, status) {
  try { await api('api/admin/students/' + id, { method: 'POST', body: { status } }); toast('Student ' + status); loadStudents(); }
  catch (err) { toast(err.message, true); }
}
function letterHtml(s, settings) {
  return '<div class="printdoc"><div class="letterhead"><h2>KITALE NATIONAL POLYTECHNIC</h2>' +
    '<p>P.O. Box 2162-30200, Kitale, Trans Nzoia County<br>info@kitalenationalpolytechnic.ac.ke · 0721 379304</p>' +
    '<p><i>Skills for Life, Training for Industry</i></p></div>' +
    '<p>Ref: <b>' + esc(s.admissionNumber) + '</b> &nbsp; Date: ' + new Date().toLocaleDateString('en-KE') + '</p>' +
    '<h3 style="text-align:center;margin:18px 0">ADMISSION LETTER</h3>' +
    '<p>Dear <b>' + esc(s.name) + '</b>,</p><br>' +
    '<p>We are pleased to inform you that you have been admitted to Kitale National Polytechnic to pursue ' +
    '<b>' + esc(s.programmeName) + ' (Level ' + s.level + ')</b> in the ' + esc(s.deptName) +
    ' department for the <b>' + esc(s.intake) + '</b> intake.</p><br>' +
    '<p>Your admission number is <b>' + esc(s.admissionNumber) + '</b>. Quote it in all correspondence and fee payments ' +
    '(M-Pesa Paybill ' + esc(settings.paybill) + '). Report with your original KCSE/KCPE certificate, birth certificate or ID, ' +
    'passport photos and a medical form.</p><br>' +
    '<p>Fees are payable before proceeding to class. Government capitation and HELB loans are available through the ' +
    'Higher Education Financing portal.</p><br><p>Congratulations and welcome to Kitale National Polytechnic.</p><br><br>' +
    '<p><b>Registrar</b><br>Kitale National Polytechnic</p>' +
    '<p class="no-print" style="margin-top:26px"><button class="btn" onclick="window.print()">Print Letter</button> ' +
    '<button class="btn ghost" onclick="goHome()">Back to Portal</button></p></div>';
}
async function printLetter(studentId) {
  const r = await api('api/admin/admission-letter/' + studentId);
  shell('<div class="wrap">' + letterHtml(r.student, r.settings) + '</div>');
}
async function printLetterByAdm(adm) {
  const list = await api('api/admin/students?q=' + encodeURIComponent(adm));
  if (list.length) printLetter(list[0].id);
}

// ---------------- Staff Portal ----------------
function staffMenu() {
  const m = [['dashboard', 'Dashboard'], ['units', 'My Units'], ['timetable', 'Timetable']];
  if (ME.staffRole === 'hod' || ME.role === 'admin') m.push(['approve', 'Approve Results']);
  if (['registrar', 'hod'].includes(ME.staffRole) || ME.role === 'admin') m.push(['registrar', 'Registrar']);
  if (ME.staffRole === 'finance' || ME.role === 'admin') m.push(['finance', 'Finance']);
  m.push(['password', 'Change Password']);
  return m;
}
let STAFF_UNITS = [];
async function renderStaff(view) {
  try {
    const menu = staffMenu();
    if (view === 'dashboard' || view === 'units') {
      const d = await api('api/staff/dashboard');
      STAFF_UNITS = d.units;
      portalShell(menu, view, 'renderStaff',
        '<h2 class="section-title">Staff Dashboard</h2><p class="section-sub">' + esc(d.me.title || '') +
        (d.me.deptName ? ' · ' + esc(d.me.deptName) : '') + ' · ' + esc(d.settings.currentTerm) + '</p>' +
        '<div class="stats"><div class="stat"><div class="num">' + d.units.length + '</div><div class="lbl">My Units</div></div>' +
        '<div class="stat"><div class="num">' + d.studentCount + '</div><div class="lbl">My Students</div></div>' +
        '<div class="stat"><div class="num">' + d.pendingMarks + '</div><div class="lbl">Results Awaiting Approval</div></div></div>' +
        '<h3 style="color:var(--green);margin:14px 0 10px">My Units</h3><div class="grid">' +
        d.units.map((u) => '<div class="card"><h3>' + esc(u.code) + ' — ' + esc(u.name) + '</h3>' +
          '<p style="color:var(--muted);font-size:.9rem">' + esc(u.programmeName) + ' · Module ' + u.module + '<br>Lecturer: ' + esc(u.lecturerName) + '</p>' +
          '<p style="margin-top:12px"><button class="btn small" onclick="openUnit(\'' + u.id + '\')">Class List, Attendance &amp; Marks</button></p></div>').join('') + '</div>' +
        '<h3 style="color:var(--green);margin:24px 0 10px">Announcements</h3><div class="grid">' +
        d.announcements.map((a) => '<div class="card"><h3>' + esc(a.title) + '</h3><p>' + esc(a.body) + '</p></div>').join('') + '</div>');
    } else if (view === 'timetable') {
      const tt = await api('api/staff/timetable');
      portalShell(menu, view, 'renderStaff', '<h2 class="section-title">My Timetable</h2>' +
        table(['Day', 'Time', 'Unit', 'Venue'], tt.map((t) =>
          '<tr><td>' + t.day + '</td><td>' + t.time + '</td><td><b>' + esc(t.unit.code) + '</b> ' + esc(t.unit.name) + '</td><td>' + t.venue + '</td></tr>')));
    } else if (view === 'approve') {
      const groups = await api('api/staff/marks/pending');
      portalShell(menu, view, 'renderStaff', '<h2 class="section-title">Approve &amp; Publish Results</h2>' +
        (groups.length ? groups.map((g) =>
          '<h3 style="color:var(--green);margin:20px 0 10px">' + esc(g.unit.code) + ' — ' + esc(g.unit.name) + '</h3>' +
          table(['Admission No', 'Student', 'CAT /30', 'Exam /70', 'Total', 'Grade'], g.entries.map((e) =>
            '<tr><td>' + esc(e.admissionNumber) + '</td><td>' + esc(e.studentName) + '</td><td>' + e.cat + '</td><td>' + e.exam + '</td><td><b>' + e.total + '</b></td><td>' + e.grade + '</td></tr>')) +
          '<p style="margin-top:12px"><button class="btn gold" onclick="approveMarks(\'' + g.unit.id + '\')">Approve &amp; Publish ' + esc(g.unit.code) + '</button></p>').join('')
          : '<div class="alert ok">No results awaiting approval.</div>'));
    } else if (view === 'registrar') {
      const r = await api('api/staff/registrar');
      portalShell(menu, view, 'renderStaff', '<h2 class="section-title">Registrar</h2>' +
        '<h3 style="color:var(--green);margin:14px 0 10px">Applications</h3>' +
        table(['Applicant', 'Programme', 'Intake', 'Route', 'Status'], r.applications.map((a) =>
          '<tr><td><b>' + esc(a.name) + '</b></td><td>' + esc(a.programmeName) + '</td><td>' + esc(a.intake) + '</td><td>' + esc(a.route) + '</td><td><span class="tag">' + a.status + '</span></td></tr>')) +
        '<h3 style="color:var(--green);margin:24px 0 10px">Student Records</h3>' +
        table(['Admission No', 'Name', 'Programme', 'Module', 'Status', 'Balance'], r.students.map((s) =>
          '<tr><td>' + esc(s.admissionNumber) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.programmeName) + '</td><td>' + s.currentModule + '</td><td>' + s.status + '</td><td>' + kes(s.balance) + '</td></tr>')));
    } else if (view === 'finance') {
      const f = await api('api/staff/finance');
      portalShell(menu, view, 'renderStaff', '<h2 class="section-title">Finance Office</h2>' +
        '<form id="finPay" class="card"><h3>Record Payment</h3><label>Admission Number</label><input name="admissionNumber" required>' +
        '<label>Amount (KES)</label><input name="amount" type="number" min="1" required>' +
        '<label>Method</label><select name="method"><option>M-Pesa Paybill 277758</option><option>Bank (Absa Kitale)</option><option>HELB</option><option>Capitation</option></select>' +
        '<label>Reference</label><input name="ref"><button class="btn" style="margin-top:14px">Record Payment</button></form>' +
        '<h3 style="color:var(--green);margin:24px 0 10px">Balances</h3>' +
        table(['Admission No', 'Name', 'Programme', 'Balance'], f.students.map((s) =>
          '<tr><td>' + esc(s.admissionNumber) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.programmeName) + '</td><td><b>' + kes(s.balance) + '</b></td></tr>')));
      $('#finPay').onsubmit = async (e) => {
        e.preventDefault();
        try { const r = await api('api/finance/payments', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast(r.message); renderStaff('finance'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'password') {
      portalShell(menu, view, 'renderStaff', passwordForm());
      bindPassword();
    }
  } catch (err) { toast(err.message, true); }
}
async function openUnit(unitId) {
  try {
    const d = await api('api/staff/units/' + unitId + '/classlist');
    portalShell(staffMenu(), 'units', 'renderStaff',
      '<h2 class="section-title">' + esc(d.unit.code) + ' — ' + esc(d.unit.name) + '</h2>' +
      '<p class="section-sub">' + esc(d.unit.programmeName) + ' · Module ' + d.unit.module + ' · ' + d.students.length + ' students</p>' +
      '<h3 style="color:var(--green);margin:14px 0 10px">Class List &amp; Marks (CAT /30, Exam /70)</h3>' +
      '<form id="marksForm">' + table(['Admission No', 'Student', 'CAT', 'Exam', 'Status'], d.students.map((s, i) =>
        '<tr><td>' + esc(s.admissionNumber) + '</td><td>' + esc(s.name) + '</td>' +
        '<td><input type="number" min="0" max="30" style="width:80px" name="cat_' + i + '" value="' + (s.mark ? s.mark.cat : '') + '"></td>' +
        '<td><input type="number" min="0" max="70" style="width:80px" name="exam_' + i + '" value="' + (s.mark ? s.mark.exam : '') + '">' +
        '<input type="hidden" name="sid_' + i + '" value="' + s.studentId + '"></td>' +
        '<td>' + (s.mark ? '<span class="tag">' + s.mark.status + '</span>' : '—') + '</td></tr>')) +
      '<p style="margin-top:14px"><button class="btn ghost" type="button" onclick="saveMarks(\'' + unitId + '\',false)">Save Draft</button> ' +
      '<button class="btn" type="button" onclick="saveMarks(\'' + unitId + '\',true)">Submit for HOD Approval</button></p></form>' +
      '<h3 style="color:var(--green);margin:26px 0 10px">Mark Attendance (today)</h3><form id="attForm" class="card">' +
      d.students.map((s) => '<div class="checkrow"><input type="checkbox" name="present" value="' + s.studentId + '" checked><span>' + esc(s.name) + ' <small>(' + esc(s.admissionNumber) + ')</small></span></div>').join('') +
      '<button class="btn" style="margin-top:14px">Save Attendance</button></form>' +
      (d.attendance.length ? '<p style="color:var(--muted);margin-top:10px">Recent: ' + d.attendance.map((a) => a.date + ' (' + a.present.length + ' present)').join(' · ') + '</p>' : '') +
      '<h3 style="color:var(--green);margin:26px 0 10px">Learning Materials</h3>' +
      (d.materials.length ? d.materials.map((m) => '<div class="card" style="margin-bottom:10px"><h3>' + esc(m.title) + '</h3><p>' + esc(m.body) + '</p><small>' + esc(m.by) + ' · ' + esc(m.at) + '</small></div>').join('') : '<p>No materials yet.</p>') +
      '<form id="matForm" class="card"><label>Title</label><input name="title" required><label>Notes / Content</label><textarea name="body" rows="3" required></textarea>' +
      '<button class="btn" style="margin-top:12px">Upload Material</button></form>' +
      '<h3 style="color:var(--green);margin:26px 0 10px">Message This Class</h3><form id="msgForm" class="card">' +
      '<label>Message</label><textarea name="body" rows="2" required></textarea><button class="btn gold" style="margin-top:12px">Send to Class</button></form>');
    $('#attForm').onsubmit = async (e) => {
      e.preventDefault();
      const present = [...e.target.querySelectorAll('input[name=present]:checked')].map((x) => x.value);
      try { const r = await api('api/staff/units/' + unitId + '/attendance', { method: 'POST', body: { present } }); toast(r.message); }
      catch (err) { toast(err.message, true); }
    };
    $('#matForm').onsubmit = async (e) => {
      e.preventDefault();
      try { await api('api/staff/units/' + unitId + '/materials', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast('Material uploaded'); openUnit(unitId); }
      catch (err) { toast(err.message, true); }
    };
    $('#msgForm').onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await api('api/staff/units/' + unitId + '/message', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast(r.message); e.target.reset(); }
      catch (err) { toast(err.message, true); }
    };
  } catch (err) { toast(err.message, true); }
}
async function saveMarks(unitId, submit) {
  const f = $('#marksForm'); const entries = [];
  for (let i = 0; ; i++) {
    const sid = f.querySelector('[name=sid_' + i + ']');
    if (!sid) break;
    const cat = f.querySelector('[name=cat_' + i + ']').value;
    const exam = f.querySelector('[name=exam_' + i + ']').value;
    if (cat !== '' && exam !== '') entries.push({ studentId: sid.value, cat, exam });
  }
  if (!entries.length) return toast('Enter at least one CAT and exam mark.', true);
  try {
    const r = await api('api/staff/units/' + unitId + '/marks', { method: 'POST', body: { entries, submit } });
    toast(r.message); openUnit(unitId);
  } catch (err) { toast(err.message, true); }
}
async function approveMarks(unitId) {
  try { const r = await api('api/staff/marks/' + unitId + '/approve', { method: 'POST', body: {} }); toast(r.message); renderStaff('approve'); }
  catch (err) { toast(err.message, true); }
}
function passwordForm() {
  return '<h2 class="section-title">Change Password</h2><form id="pwForm" class="card" style="max-width:440px">' +
    '<label>Current Password</label><input name="current" type="password" required>' +
    '<label>New Password</label><input name="next" type="password" required minlength="6">' +
    '<button class="btn" style="margin-top:16px">Change Password</button></form>';
}
function bindPassword() {
  $('#pwForm').onsubmit = async (e) => {
    e.preventDefault();
    try { const r = await api('api/change-password', { method: 'POST', body: Object.fromEntries(new FormData(e.target).entries()) }); toast(r.message); e.target.reset(); }
    catch (err) { toast(err.message, true); }
  };
}

// ---------------- Student Portal ----------------
const STUDENT_MENU = [['dashboard', 'Dashboard'], ['fees', 'Fee Statement'], ['units', 'Unit Registration'],
  ['timetable', 'Timetable'], ['results', 'Results & Transcript'], ['materials', 'Learning Materials'],
  ['hostel', 'Hostel Booking'], ['downloads', 'Downloads'], ['password', 'Change Password']];
async function renderStudent(view) {
  try {
    if (view === 'dashboard') {
      const d = await api('api/student/dashboard');
      const s = d.student;
      portalShell(STUDENT_MENU, view, 'renderStudent',
        '<h2 class="section-title">Karibu, ' + esc(s.name.split(' ')[0]) + '</h2>' +
        '<p class="section-sub">' + esc(s.programmeName) + ' (Level ' + s.level + ') · ' + esc(s.deptName) +
        ' · Module ' + s.currentModule + ' · ' + esc(d.settings.currentTerm) + '<br>Admission No: <b>' + esc(s.admissionNumber) + '</b></p>' +
        (s.balance > d.settings.examCardMaxBalance
          ? '<div class="alert warn">Fee balance: <b>' + kes(s.balance) + '</b>. Clear it to ' + kes(d.settings.examCardMaxBalance) + ' or below to download your exam card. Pay via M-Pesa Paybill ' + esc(d.settings.paybill) + ', account ' + esc(s.admissionNumber) + '.</div>'
          : '<div class="alert ok">Fee balance: <b>' + kes(s.balance) + '</b>. You are cleared to download your exam card.</div>') +
        '<div class="stats"><div class="stat"><div class="num">' + d.registeredUnits.length + '</div><div class="lbl">Registered Units</div></div>' +
        '<div class="stat"><div class="num">' + (d.hostel ? esc(d.hostel.room) : '—') + '</div><div class="lbl">' + (d.hostel ? esc(d.hostel.hostel) : 'No Hostel Bed') + '</div></div></div>' +
        '<h3 style="color:var(--green);margin:14px 0 10px">My Units</h3><div class="grid">' +
        d.registeredUnits.map((u) => '<div class="card"><h3>' + esc(u.code) + '</h3><p>' + esc(u.name) + '</p><small>Module ' + u.module + ' · ' + esc(u.lecturerName) + '</small></div>').join('') + '</div>' +
        (d.messages.length ? '<h3 style="color:var(--green);margin:24px 0 10px">Messages From Lecturers</h3>' +
          d.messages.map((m) => '<div class="card" style="margin-bottom:10px"><p>' + esc(m.body) + '</p><small>' + esc(m.from) + ' · ' + esc(m.at) + '</small></div>').join('') : '') +
        '<h3 style="color:var(--green);margin:24px 0 10px">Announcements</h3><div class="grid">' +
        d.announcements.map((a) => '<div class="card"><h3>' + esc(a.title) + '</h3><p>' + esc(a.body) + '</p><small>' + esc(a.at) + ' · ' + esc(a.by) + '</small></div>').join('') + '</div>');
    } else if (view === 'fees') {
      const f = await api('api/student/fees');
      portalShell(STUDENT_MENU, view, 'renderStudent',
        '<h2 class="section-title">Fee Statement</h2><p class="section-sub">' + esc(f.feeStructure.programme) +
        ' Level ' + f.feeStructure.level + ': ' + kes(f.feeStructure.feePerYear) + '/year, capitation ' +
        kes(f.feeStructure.capitation) + ', student pays ' + kes(f.feeStructure.studentPays) + '.</p>' +
        '<div class="alert ' + (f.balance > 0 ? 'warn' : 'ok') + '">Current balance: <b>' + kes(f.balance) + '</b>. ' +
        'Pay via M-Pesa <b>Paybill ' + esc(f.settings.paybill) + '</b>, account number <b>' + esc(f.admissionNumber) + '</b>, or ' +
        esc(f.settings.bank) + '. Cash is not accepted.</div>' +
        table(['Date', 'Description', 'Method / Ref', 'Debit', 'Credit'], f.entries.map((e) =>
          '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.description) + '</td><td>' + esc(e.method) + (e.ref ? '<br><small>' + esc(e.ref) + '</small>' : '') +
          '</td><td>' + (e.debit ? kes(e.debit) : '') + '</td><td>' + (e.credit ? kes(e.credit) : '') + '</td></tr>')));
    } else if (view === 'units') {
      const d = await api('api/student/units');
      portalShell(STUDENT_MENU, view, 'renderStudent',
        '<h2 class="section-title">Unit Registration</h2><p class="section-sub">You are in Module ' + d.currentModule + '. Tick units and register.</p>' +
        '<form id="regForm">' + d.available.map((u) =>
          '<div class="checkrow"><input type="checkbox" name="unit" value="' + u.id + '"' + (u.registered ? ' checked disabled' : '') + '>' +
          '<span><b>' + esc(u.code) + '</b> ' + esc(u.name) + ' <small>· Module ' + u.module + ' · ' + esc(u.lecturerName) + (u.registered ? ' · registered' : '') + '</small></span></div>').join('') +
        '<button class="btn" style="margin-top:16px">Register Selected Units</button></form>');
      $('#regForm').onsubmit = async (e) => {
        e.preventDefault();
        const unitIds = [...e.target.querySelectorAll('input[name=unit]:checked:not(:disabled)')].map((x) => x.value);
        try { const r = await api('api/student/units/register', { method: 'POST', body: { unitIds } }); toast(r.message); renderStudent('units'); }
        catch (err) { toast(err.message, true); }
      };
    } else if (view === 'timetable') {
      const tt = await api('api/student/timetable');
      portalShell(STUDENT_MENU, view, 'renderStudent', '<h2 class="section-title">My Timetable</h2>' +
        table(['Day', 'Time', 'Unit', 'Lecturer', 'Venue'], tt.map((t) =>
          '<tr><td>' + t.day + '</td><td>' + t.time + '</td><td><b>' + esc(t.unit.code) + '</b> ' + esc(t.unit.name) + '</td><td>' + esc(t.unit.lecturerName) + '</td><td>' + t.venue + '</td></tr>')));
    } else if (view === 'results') {
      const d = await api('api/student/results');
      const avg = d.results.length ? Math.round(d.results.reduce((s, r) => s + r.total, 0) / d.results.length) : 0;
      portalShell(STUDENT_MENU, view, 'renderStudent',
        '<div class="printdoc" style="margin:0;max-width:none"><div class="letterhead"><h2>KITALE NATIONAL POLYTECHNIC</h2>' +
        '<p>Academic Transcript</p></div>' +
        '<p><b>' + esc(d.student.name) + '</b> · ' + esc(d.student.admissionNumber) + '<br>' +
        esc(d.student.programmeName) + ' (Level ' + d.student.level + ') · ' + esc(d.student.deptName) + '</p><br>' +
        table(['Unit', 'Module', 'Term', 'CAT /30', 'Exam /70', 'Total', 'Grade'], d.results.map((r) =>
          '<tr><td><b>' + esc(r.unitCode) + '</b> ' + esc(r.unitName) + '</td><td>' + r.module + '</td><td>' + esc(r.term) +
          '</td><td>' + r.cat + '</td><td>' + r.exam + '</td><td><b>' + r.total + '</b></td><td>' + r.grade + '</td></tr>')) +
        '<p style="margin-top:14px">Average: <b>' + avg + '%</b> · Units completed: <b>' + d.results.length + '</b></p>' +
        '<p class="no-print" style="margin-top:16px"><button class="btn" onclick="window.print()">Print Transcript</button></p></div>');
    } else if (view === 'materials') {
      const mats = await api('api/student/materials');
      portalShell(STUDENT_MENU, view, 'renderStudent', '<h2 class="section-title">Learning Materials</h2>' +
        (mats.length ? mats.map((m) => '<div class="card" style="margin-bottom:12px"><span class="tag">' + esc(m.unitCode) + '</span><h3>' + esc(m.title) + '</h3><p>' + esc(m.body) + '</p><small>' + esc(m.by) + ' · ' + esc(m.at) + '</small></div>').join('')
          : '<div class="alert warn">No materials uploaded for your units yet.</div>'));
    } else if (view === 'hostel') {
      const hs = await api('api/student/hostels');
      portalShell(STUDENT_MENU, view, 'renderStudent', '<h2 class="section-title">Hostel Booking</h2>' +
        hs.map((h) => '<h3 style="color:var(--green);margin:18px 0 10px">' + esc(h.name) + ' (' + esc(h.gender) + ')</h3><div class="grid">' +
          h.rooms.map((r) => '<div class="card"><h3>Room ' + esc(r.number) + '</h3><p>' + r.free + ' of ' + r.beds + ' beds free</p>' +
            (r.mine ? '<span class="tag gold">Your bed</span>'
              : r.free > 0 ? '<p style="margin-top:10px"><button class="btn small" onclick="bookBed(\'' + h.id + '\',\'' + r.id + '\')">Book Bed</button></p>'
              : '<span class="tag red">Full</span>') + '</div>').join('') + '</div>').join(''));
    } else if (view === 'downloads') {
      portalShell(STUDENT_MENU, view, 'renderStudent',
        '<h2 class="section-title">Downloads</h2><div class="grid">' +
        '<div class="card"><h3>Admission Letter</h3><p>Your official admission letter, printable.</p><p style="margin-top:12px"><button class="btn" onclick="myLetter()">Open</button></p></div>' +
        '<div class="card"><h3>Exam Card</h3><p>Available when your fee balance is within the allowed limit.</p><p style="margin-top:12px"><button class="btn gold" onclick="examCard()">Get Exam Card</button></p><div id="examMsg"></div></div>' +
        '<div class="card"><h3>Transcript</h3><p>Published results with grades.</p><p style="margin-top:12px"><button class="btn" onclick="renderStudent(\'results\')">Open</button></p></div>' +
        '<div class="card"><h3>Fee Structure</h3><p>See your fee statement for charges, capitation and HELB.</p><p style="margin-top:12px"><button class="btn" onclick="renderStudent(\'fees\')">Open</button></p></div></div>');
    } else if (view === 'password') {
      portalShell(STUDENT_MENU, view, 'renderStudent', passwordForm());
      bindPassword();
    }
  } catch (err) { toast(err.message, true); }
}
async function bookBed(hostelId, roomId) {
  try { const r = await api('api/student/hostels/book', { method: 'POST', body: { hostelId, roomId } }); toast(r.message); renderStudent('hostel'); }
  catch (err) { toast(err.message, true); }
}
async function myLetter() {
  const r = await api('api/student/admission-letter');
  shell('<div class="wrap">' + letterHtml(r.student, r.settings) + '</div>');
}
async function examCard() {
  try {
    const d = await api('api/student/exam-card');
    shell('<div class="wrap"><div class="printdoc"><div class="letterhead"><h2>KITALE NATIONAL POLYTECHNIC</h2><p>Examination Card · ' + esc(d.settings.currentTerm) + '</p></div>' +
      '<p><b>' + esc(d.student.name) + '</b> · ' + esc(d.student.admissionNumber) + '<br>' +
      esc(d.student.programmeName) + ' (Level ' + d.student.level + ') · Module ' + d.student.currentModule +
      '<br>Fee balance: ' + kes(d.balance) + ' — <b>CLEARED</b></p><br>' +
      table(['Unit Code', 'Unit Name', 'Module'], d.units.map((u) =>
        '<tr><td>' + esc(u.code) + '</td><td>' + esc(u.name) + '</td><td>' + u.module + '</td></tr>')) +
      '<p class="no-print" style="margin-top:20px"><button class="btn" onclick="window.print()">Print Exam Card</button> ' +
      '<button class="btn ghost" onclick="goHome()">Back to Portal</button></p></div></div>');
  } catch (err) {
    const el = $('#examMsg');
    if (el) el.innerHTML = '<div class="alert err">' + esc(err.message) + '</div>';
    toast(err.message, true);
  }
}

// ---------------- Router / boot ----------------
async function route() {
  const h = location.hash || '#home';
  if (h === '#login') return ME ? goHome() : renderLogin();
  if (h === '#apply') return renderApply();
  return renderLanding();
}
window.addEventListener('hashchange', route);
(async () => {
  try { ME = (await api('api/me')).user; } catch (e) { ME = null; }
  route();
})();
