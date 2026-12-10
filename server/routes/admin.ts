import express from 'express';
import crypto from 'node:crypto';
import { db, sanitizeCsvCell } from '../db.ts';
import { hashPassword, requireAuth, requireRole } from '../auth.ts';
import { getUploadedFileUrl, upload } from '../upload.ts';
import { buildProjectSourceZip } from '../zip.ts';

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

// Admin Overview
router.get('/overview', (_req, res) => {
  const teachersCount = (db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'teacher'").get() as { cnt: number }).cnt;
  const activeTeachers = (db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'teacher' AND status = 'Active'").get() as { cnt: number }).cnt;
  const authoritiesCount = (db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role IN ('principal', 'chairman', 'exam_controller')").get() as { cnt: number }).cnt;
  const studentsCount = (db.prepare("SELECT COUNT(*) AS cnt FROM students WHERE status = 'Active'").get() as { cnt: number }).cnt;
  const pendingAdmissions = (db.prepare("SELECT COUNT(*) AS cnt FROM admission_applications WHERE status = 'Submitted'").get() as { cnt: number }).cnt;

  const feeTotals = db.prepare(`
    SELECT COALESCE(SUM(total_fee), 0) AS total_billed,
           COALESCE(SUM(paid_amount), 0) AS total_collected
    FROM student_fees
  `).get() as { total_billed: number; total_collected: number };

  const recentTeachers = db.prepare(`
    SELECT id, login_id, full_name, employee_id, designation, status, email, phone, created_at
    FROM users WHERE role = 'teacher' ORDER BY id DESC LIMIT 5
  `).all();

  const recentAuthorities = db.prepare(`
    SELECT id, login_id, role, full_name, employee_id, designation, status, created_at
    FROM users WHERE role IN ('principal', 'chairman', 'exam_controller') ORDER BY id DESC LIMIT 6
  `).all();

  res.json({
    kpis: {
      total_teachers: teachersCount,
      active_teachers: activeTeachers,
      authorities_count: authoritiesCount,
      total_students: studentsCount,
      pending_admissions: pendingAdmissions,
      total_billed: feeTotals.total_billed,
      total_collected: feeTotals.total_collected,
      total_pending_fees: Math.max(0, feeTotals.total_billed - feeTotals.total_collected),
    },
    recent_teachers: recentTeachers,
    recent_authorities: recentAuthorities,
  });
});

// Teacher Directory
router.get('/teachers', (_req, res) => {
  const teachers = db.prepare(`
    SELECT id, login_id, full_name, status, phone, email, employee_id, designation, details_json, created_at
    FROM users WHERE role = 'teacher' ORDER BY id DESC
  `).all();
  res.json({ teachers });
});

// Add Teacher (8-section form + documents + login account)
router.post(
  '/teachers',
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'resume', maxCount: 1 },
    { name: 'aadhaar', maxCount: 1 },
    { name: 'certificate', maxCount: 1 },
  ]),
  (req, res) => {
    const body = req.body as Record<string, string>;
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim();
    const username = String(body.username || email || body.employee_id || '').trim();
    const password = String(body.password || '');
    const employeeId = String(body.employee_id || `TCH-${crypto.randomInt(1000, 9999)}`).trim();

    if (!fullName || !username || password.length < 8) {
      res.status(400).json({ error: 'Full name, portal username, and password (min 8 chars) are required.' });
      return;
    }

   const dup = db
  .prepare(`
    SELECT id FROM users
    WHERE LOWER(login_id) = LOWER(?)
    OR (employee_id != '' AND employee_id = ?)
  `)
  .get(username, employeeId);
    if (dup) {
      res.status(409).json({ error: 'A user with this username or employee ID already exists.' });
      return;
    }

    const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const basicSalary = Number(body.basic_salary || 0);
    const allowance = Number(body.allowance || 0);
    const deduction = Number(body.deduction || 0);
    const grossSalary = basicSalary + allowance;
    const netSalary = Math.max(0, grossSalary - deduction);

    const details = {
      gender: body.gender || '',
      dob: body.dob || '',
      blood_group: body.blood_group || '',
      marital_status: body.marital_status || '',
      alt_phone: body.alt_phone || '',
      emergency_name: body.emergency_name || '',
      emergency_phone: body.emergency_phone || '',
      emergency_relation: body.emergency_relation || '',
      current_address: {
        street: body.curr_street || '',
        city: body.curr_city || '',
        district: body.curr_district || '',
        state: body.curr_state || '',
        pincode: body.curr_pincode || '',
      },
      permanent_address: {
        street: body.perm_street || '',
        city: body.perm_city || '',
        district: body.perm_district || '',
        state: body.perm_state || '',
        pincode: body.perm_pincode || '',
      },
      department: body.department || '',
      joining_date: body.joining_date || '',
      employment_type: body.employment_type || 'Full-Time',
      qualification: body.qualification || '',
      specialization: body.specialization || '',
      experience_years: body.experience_years || '0',
      previous_institution: body.previous_institution || '',
      assigned_classes: body.assigned_classes || '',
      assigned_subjects: body.assigned_subjects || '',
      class_teacher_of: body.class_teacher_of || '',
      weekly_periods: body.weekly_periods || '24',
      salary: {
        basic: basicSalary,
        allowance,
        deduction,
        gross: grossSalary,
        net: netSalary,
        bank_name: body.bank_name || '',
        account_no: body.account_no || '',
        ifsc: body.ifsc || '',
        pan_no: body.pan_no || '',
      },
      documents: {
        photo: getUploadedFileUrl(files.photo?.[0]),
        resume: getUploadedFileUrl(files.resume?.[0]),
        aadhaar: getUploadedFileUrl(files.aadhaar?.[0]),
        certificate: getUploadedFileUrl(files.certificate?.[0]),
      },
    };

    const status = String(body.account_status || 'Active');
    const forceReset = body.force_password_reset === '1' || body.force_password_reset === 'true' ? 1 : 0;

    const info = db.prepare(`
      INSERT INTO users (
        login_id, role, full_name, password_hash, status, force_password_change,
        phone, email, employee_id, designation, details_json
      ) VALUES (?, 'teacher', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      username,
      fullName,
      hashPassword(password),
      status,
      forceReset,
      String(body.phone || '').trim(),
      email,
      employeeId,
      String(body.designation || 'Assistant Teacher').trim(),
      JSON.stringify(details)
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      login_id: username,
      employee_id: employeeId,
      message: `Teacher ${fullName} registered successfully.`,
    });
  }
);

router.patch('/teachers/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').trim();
  if (!['Active', 'On Leave', 'Inactive'].includes(status)) {
    res.status(400).json({ error: 'Invalid teacher status.' });
    return;
  }
  const info = db.prepare("UPDATE users SET status = ? WHERE id = ? AND role = 'teacher'").run(status, id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Teacher not found.' });
    return;
  }
  res.json({ message: 'Teacher status updated.' });
});


// Update existing teacher without changing the internal user ID.
router.put('/teachers/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare("SELECT * FROM users WHERE id=? AND role='teacher'").get(id) as Record<string, any> | undefined;
  if (!old) { res.status(404).json({error:'Teacher not found.'}); return; }
  const b = req.body || {};
  const val = (k:string, fallback:unknown='') => String(b[k] ?? fallback ?? '').trim();
  const name=val('full_name',old.full_name), login=val('login_id',old.login_id), emp=val('employee_id',old.employee_id), status=val('status',old.status);
  const password=typeof b.password==='string'?b.password:'';
  if (!name || !login || !emp || !['Active','On Leave','Inactive'].includes(status) || (password && (password.length<8 || password.length>128))) {res.status(400).json({error:'Invalid name, ID, status or password (8–128 characters).'});return;}
  if(db.prepare('SELECT id FROM users WHERE id<>? AND (LOWER(login_id)=LOWER(?) OR LOWER(employee_id)=LOWER(?))').get(id,login,emp)){res.status(409).json({error:'Login ID or employee ID already exists.'});return;}
  let d:Record<string,any>;
  try {d=JSON.parse(old.details_json || '{}'); if(!d || typeof d!=='object' || Array.isArray(d)) throw new Error();} catch {res.status(409).json({error:'Existing profile data is invalid.'});return;}
  for(const k of ['gender','dob','blood_group','marital_status','alt_phone','emergency_name','emergency_phone','emergency_relation','department','joining_date','employment_type','qualification','specialization','experience_years','previous_institution','assigned_classes','assigned_subjects','class_teacher_of','weekly_periods']) if(typeof b[k]==='string') d[k]=val(k);
  for(const [group,prefix] of [['current_address','curr'],['permanent_address','perm']]) {d[group]={...d[group]};for(const k of ['street','city','district','state','pincode']) if(typeof b[prefix+'_'+k]==='string') d[group][k]=val(prefix+'_'+k);}
  const salary={...d.salary};
  for(const k of ['basic','allowance','deduction']) {const n=Number(b[k] ?? salary[k] ?? 0);if(!Number.isFinite(n)||n<0){res.status(400).json({error:'Salary amounts must be nonnegative numbers.'});return;}salary[k]=n;}
  salary.gross=salary.basic+salary.allowance;salary.net=Math.max(0,salary.gross-salary.deduction);
  for(const k of ['bank_name','account_no','ifsc','pan_no']) if(typeof b[k]==='string') salary[k]=val(k);
  d.salary=salary;
  db.prepare("UPDATE users SET full_name=?,login_id=?,employee_id=?,status=?,phone=?,email=?,designation=?,details_json=?,password_hash=?,force_password_change=? WHERE id=? AND role='teacher'").run(name,login,emp,status,val('phone',old.phone),val('email',old.email),val('designation',old.designation),JSON.stringify(d),password?hashPassword(password):old.password_hash,password?1:old.force_password_change,id);
  res.json({message:'Teacher profile updated successfully.'});
});

// Authority Management (Principal, Chairman, Exam Controller)
router.get('/authorities', (_req, res) => {
  const authorities = db.prepare(`
    SELECT id, login_id, role, full_name, status, force_password_change,
           phone, email, employee_id, designation, details_json, created_at
    FROM users
    WHERE role IN ('principal', 'chairman', 'exam_controller')
    ORDER BY id DESC
  `).all();
  res.json({ authorities });
});

router.post('/authorities', (req, res) => {
  const role = String(req.body?.role || '').trim();
  const fullName = String(req.body?.full_name || '').trim();
  const loginId = String(req.body?.login_id || '').trim();
  const password = String(req.body?.password || '');

  if (!['principal', 'chairman', 'exam_controller'].includes(role) || !fullName || !loginId || password.length < 8) {
    res.status(400).json({ error: 'Valid role, full name, login ID, and password (min 8 chars) are required.' });
    return;
  }

  const dup = db.prepare('SELECT id FROM users WHERE LOWER(login_id) = LOWER(?)').get(loginId);
  if (dup) {
    res.status(409).json({ error: 'An account with this login ID already exists.' });
    return;
  }

  const employeeId = String(req.body?.employee_id || `AUTH-${crypto.randomInt(100, 999)}`).trim();
  const designation =
    String(req.body?.designation || '').trim() ||
    (role === 'principal' ? 'Principal' : role === 'chairman' ? 'Chairman' : 'Controller of Examinations');

  const details = {
    office_location: String(req.body?.office_location || '').trim(),
    joining_date: String(req.body?.joining_date || new Date().toISOString().slice(0, 10)).trim(),
    qualification: String(req.body?.qualification || '').trim(),
    remarks: String(req.body?.remarks || '').trim(),
  };

  const info = db.prepare(`
    INSERT INTO users (
      login_id, role, full_name, password_hash, status, force_password_change,
      phone, email, employee_id, designation, details_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    loginId,
    role,
    fullName,
    hashPassword(password),
    String(req.body?.status || 'Active'),
    req.body?.force_password_change ? 1 : 0,
    String(req.body?.phone || '').trim(),
    String(req.body?.email || '').trim(),
    employeeId,
    designation,
    JSON.stringify(details)
  );

  res.status(201).json({ id: Number(info.lastInsertRowid), message: `${designation} account created for ${fullName}.` });
});

router.put('/authorities/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare("SELECT * FROM users WHERE id = ? AND role IN ('principal', 'chairman', 'exam_controller')")
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Authority account not found.' });
    return;
  }

  const role = String(req.body?.role || existing.role);
  if (!['principal', 'chairman', 'exam_controller'].includes(role)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }

  const details = {
    office_location: String(req.body?.office_location ?? ''),
    joining_date: String(req.body?.joining_date ?? ''),
    qualification: String(req.body?.qualification ?? ''),
    remarks: String(req.body?.remarks ?? ''),
  };

  db.prepare(`
    UPDATE users SET
      role = ?, full_name = ?, status = ?, phone = ?, email = ?, employee_id = ?, designation = ?, details_json = ?
    WHERE id = ?
  `).run(
    role,
    String(req.body?.full_name || existing.full_name).trim(),
    String(req.body?.status || existing.status).trim(),
    String(req.body?.phone ?? existing.phone).trim(),
    String(req.body?.email ?? existing.email).trim(),
    String(req.body?.employee_id ?? existing.employee_id).trim(),
    String(req.body?.designation ?? existing.designation).trim(),
    JSON.stringify(details),
    id
  );

  res.json({ message: 'Authority account updated.' });
});

router.post('/authorities/:id/reset-password', (req, res) => {
  const id = Number(req.params.id);
  const newPassword = String(req.body?.new_password || '');
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }
  const forceChange = 1;
  const info = db
    .prepare("UPDATE users SET password_hash = ?, force_password_change = ? WHERE id = ? AND role IN ('principal', 'chairman', 'exam_controller')")
    .run(hashPassword(newPassword), forceChange, id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Authority account not found.' });
    return;
  }
  res.json({ message: 'Password reset successfully.' });
});

router.delete('/authorities/:id', (req, res) => {
  const id = Number(req.params.id);
  const info = db
    .prepare("UPDATE users SET status = 'Inactive' WHERE id = ? AND role IN ('principal', 'chairman', 'exam_controller')")
    .run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Authority account not found.' });
    return;
  }
  res.json({ message: 'Authority account deactivated; historical records retained.' });
});

// Fee Management System
router.get('/fees/overview', (_req, res) => {
  const sessions = db.prepare('SELECT * FROM academic_sessions ORDER BY id DESC').all();
  const feeStructures = db.prepare('SELECT * FROM fee_structures ORDER BY id DESC').all();
  const studentFees = db.prepare(`
    SELECT sf.*, st.admission_no, st.full_name AS student_name, st.section_name, st.guardian_phone,
           c.class_name
    FROM student_fees sf
    JOIN students st ON st.id = sf.student_id
    LEFT JOIN classes c ON c.id = st.class_id
    ORDER BY sf.id DESC
  `).all();
  const payments = db.prepare(`
    SELECT fp.*, st.admission_no, st.full_name AS student_name, sf.invoice_no, sf.title
    FROM fee_payments fp
    JOIN students st ON st.id = fp.student_id
    JOIN student_fees sf ON sf.id = fp.student_fee_id
    ORDER BY fp.id DESC
  `).all();
  const adjustments = db.prepare(`
    SELECT fa.*, st.admission_no, st.full_name AS student_name, sf.invoice_no
    FROM fee_adjustments fa
    JOIN students st ON st.id = fa.student_id
    JOIN student_fees sf ON sf.id = fa.student_fee_id
    ORDER BY fa.id DESC
  `).all();
  const students = db.prepare(`
    SELECT st.id, st.admission_no, st.full_name, st.section_name, c.class_name
    FROM students st LEFT JOIN classes c ON c.id = st.class_id
    WHERE st.status = 'Active'
    ORDER BY c.sort_order ASC, st.full_name ASC
  `).all();
  const classes = db.prepare('SELECT * FROM classes ORDER BY sort_order ASC').all();

  res.json({ sessions, fee_structures: feeStructures, student_fees: studentFees, payments, adjustments, students, classes });
});

// Session activation belongs exclusively to the academic transition workflow.
router.post('/fees/sessions', (_req, res) => {
  res.status(403).json({ error: 'Create and activate sessions through Exam Controller academic session management.' });
});
router.delete('/fees/sessions/:id', (_req, res) => {
  res.status(403).json({ error: 'Academic sessions are retained for historical records.' });
});

router.post('/fees/structures', (req, res) => {
  const academicSession = String(req.body?.academic_session || '').trim();
  const className = String(req.body?.class_name || '').trim();
  if (!academicSession || !className) {
    res.status(400).json({ error: 'Academic session and class name are required.' });
    return;
  }
  const feesJson = JSON.stringify(req.body?.fees || {});
  const info = db.prepare(`
    INSERT INTO fee_structures (
      academic_session, class_name, section, effective_date, billing_months,
      status, due_day, late_fee, payment_frequency, remarks, fees_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    academicSession,
    className,
    String(req.body?.section || 'All'),
    String(req.body?.effective_date || new Date().toISOString().slice(0, 10)),
    Number(req.body?.billing_months || 12),
    String(req.body?.status || 'Active'),
    String(req.body?.due_day || '10'),
    Number(req.body?.late_fee || 0),
    String(req.body?.payment_frequency || 'Monthly'),
    String(req.body?.remarks || ''),
    feesJson
  );
  res.status(201).json({ id: Number(info.lastInsertRowid), message: `Fee structure saved for ${className}.` });
});

router.delete('/fees/structures/:id', (req, res) => {
  db.prepare('DELETE FROM fee_structures WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Fee structure removed.' });
});

router.post('/fees/records', (req, res) => {
  const studentId = Number(req.body?.student_id || 0);
  const classId = Number(req.body?.class_id || 0);
  const title = String(req.body?.title || '').trim();
  const totalFee = Number(req.body?.total_fee || 0);
  const dueDate = String(req.body?.due_date || new Date().toISOString().slice(0, 10)).trim();
  const active = db.prepare("SELECT session_name FROM academic_sessions WHERE status='Active'").all() as {session_name:string}[];
  if (active.length !== 1 || db.prepare("SELECT id FROM session_transition_logs WHERE status='Open'").get()) { res.status(409).json({error:'Billing requires one active session and no open transition.'}); return; }
  const session = String(req.body?.academic_session || active[0].session_name).trim();
  if (session !== active[0].session_name) { res.status(409).json({error:'New invoices must belong to the active session.'}); return; }

  if (!title || !Number.isFinite(totalFee) || totalFee <= 0 || (!studentId && !classId)) {
    res.status(400).json({ error: 'Fee title, positive amount, and a student or class are required.' });
    return;
  }

  const targetStudents: { id: number }[] = studentId
    ? (db.prepare("SELECT id FROM students WHERE id=? AND status='Active'").all(studentId) as {id:number}[])
    : (db.prepare("SELECT id FROM students WHERE class_id = ? AND status = 'Active'").all(classId) as { id: number }[]);

  if (targetStudents.length === 0) {
    res.status(404).json({ error: 'No active students found for this selection.' });
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO student_fees (invoice_no, student_id, academic_session, title, total_fee, paid_amount, due_date, status)
    VALUES (?, ?, ?, ?, ?, 0, ?, 'Pending')
  `);
  db.exec('BEGIN IMMEDIATE');
  try {
  for (const st of targetStudents) {
    const inv = `INV-${crypto.randomUUID()}`;
    insertStmt.run(inv, st.id, session, title, totalFee, dueDate);
  }
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({error:'Unable to save financial record.'}); return;
  }
  res.status(201).json({ message: `Generated ${targetStudents.length} fee invoice(s).` });
});

router.post('/fees/payments', (req, res) => {
  const feeId = Number(req.body?.student_fee_id || 0);
  const amount = Number(req.body?.amount || 0);
  const method = String(req.body?.payment_method || 'Cash').trim();
  const paymentDate = String(req.body?.payment_date || new Date().toISOString().slice(0, 10)).trim();
  const reference = String(req.body?.transaction_reference || '').trim();

  const fee = db.prepare('SELECT * FROM student_fees WHERE id = ?').get(feeId) as Record<string, unknown> | undefined;
  if (!fee || !Number.isFinite(amount) || amount <= 0 || amount > Number(fee.total_fee)-Number(fee.paid_amount)+1e-8) {
    res.status(400).json({ error: 'Valid fee invoice and positive payment amount required.' });
    return;
  }

  const newPaid = Math.round((Number(fee.paid_amount) + amount)*100)/100;
  const receiptNo = `RCP-${crypto.randomUUID()}`;
  const newStatus = newPaid >= Number(fee.total_fee) ? 'Paid' : 'Pending';

  db.exec('BEGIN IMMEDIATE');
  try {
  db.prepare(`
    INSERT INTO fee_payments (student_fee_id, student_id, academic_session, amount, payment_date, payment_method, transaction_reference, receipt_no)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(feeId, Number(fee.student_id), String(fee.academic_session), amount, paymentDate, method, reference, receiptNo);

  db.prepare('UPDATE student_fees SET paid_amount = ?, status = ?, receipt_no = ? WHERE id = ?').run(
    newPaid,
    newStatus,
    receiptNo,
    feeId
  );

    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({error:'Unable to save financial record.'}); return;
  }
  res.status(201).json({ receipt_no: receiptNo, message: `Payment recorded. Receipt ${receiptNo} issued.` });
});

router.post('/fees/adjustments', (req, res) => {
  const feeId = Number(req.body?.student_fee_id || 0);
  const adjType = String(req.body?.adjustment_type || 'Concession').trim();
  const category = String(req.body?.category || 'General').trim();
  const amount = Number(req.body?.amount || 0);
  const effectiveDate = String(req.body?.effective_date || new Date().toISOString().slice(0, 10)).trim();
  const reason = String(req.body?.reason || '').trim();

  const fee = db.prepare('SELECT * FROM student_fees WHERE id = ?').get(feeId) as Record<string, unknown> | undefined;
  if (!fee || !['Concession', 'Fine'].includes(adjType) || !Number.isFinite(amount) || amount <= 0 || !reason || (adjType === 'Concession' && amount > Number(fee.total_fee)-Number(fee.paid_amount))) {
    res.status(400).json({ error: 'Valid invoice, adjustment type (Concession/Fine), and positive amount required.' });
    return;
  }

  const currentTotal = Number(fee.total_fee);
  const updatedTotal = adjType === 'Concession' ? Math.max(Number(fee.paid_amount), currentTotal - amount) : currentTotal + amount;
  const newStatus = Number(fee.paid_amount) >= updatedTotal ? 'Paid' : 'Pending';

  db.exec('BEGIN IMMEDIATE');
  try {
  db.prepare(`
    INSERT INTO fee_adjustments (student_fee_id, student_id, adjustment_type, category, amount, effective_date, reason)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(feeId, Number(fee.student_id), adjType, category, amount, effectiveDate, reason);

  db.prepare('UPDATE student_fees SET total_fee = ?, status = ? WHERE id = ?').run(updatedTotal, newStatus, feeId);
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({error:'Unable to save financial record.'}); return;
  }
  res.status(201).json({ message: `${adjType} applied successfully.` });
});

router.get('/fees/export-csv', (_req, res) => {
  const rows = db.prepare(`
    SELECT sf.invoice_no, st.admission_no, st.full_name, c.class_name, sf.academic_session,
           sf.title, sf.total_fee, sf.paid_amount, (sf.total_fee - sf.paid_amount) AS balance,
           sf.due_date, sf.status, sf.receipt_no
    FROM student_fees sf
    JOIN students st ON st.id = sf.student_id
    LEFT JOIN classes c ON c.id = st.class_id
    ORDER BY sf.id DESC
  `).all() as Record<string, unknown>[];

  const headers = ['Invoice No', 'Admission No', 'Student Name', 'Class', 'Session', 'Fee Title', 'Total Fee', 'Paid', 'Balance', 'Due Date', 'Status', 'Receipt No'];
  const csvLines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.invoice_no,
        r.admission_no,
        r.full_name,
        r.class_name,
        r.academic_session,
        r.title,
        r.total_fee,
        r.paid_amount,
        r.balance,
        r.due_date,
        r.status,
        r.receipt_no,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="student_fee_ledger.csv"');
  res.send(csvLines.join('\n'));
});

// Site Settings & Date Rules Editor
router.put('/site-settings', (req, res) => {
  const b = req.body as Record<string, unknown>;
  const existing = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown>;
  if (!existing) {
    res.status(404).json({ error: 'Site settings not initialized.' });
    return;
  }

  const schedulesJson = Array.isArray(b.schedules) ? JSON.stringify(b.schedules) : String(existing.schedules_json || '[]');

  db.prepare(`
    UPDATE site_settings SET
      school_name = ?, school_sub = ?, affiliation_badge = ?, session_year = ?,
      phone = ?, email = ?, address = ?,
      hero_badge = ?, hero_title = ?, hero_subtitle = ?, hero_bg = ?,
      school_banner_url = ?, footer_logo_url = ?,
      about_heading = ?, about_subheading = ?, about_para1 = ?, about_para2 = ?, about_image_url = ?,
      announcement = ?, notice_ticker = ?, bottom_ticker = ?,
      footer_school_name = ?, footer_about = ?, footer_address = ?, footer_phone = ?, footer_email = ?, footer_copyright = ?,
      facebook_url = ?, instagram_url = ?, youtube_url = ?, schedules_json = ?
    WHERE id = 1
  `).run(
    String(b.school_name ?? existing.school_name),
    String(b.school_sub ?? existing.school_sub),
    String(b.affiliation_badge ?? existing.affiliation_badge),
    String(b.session_year ?? existing.session_year),
    String(b.phone ?? existing.phone),
    String(b.email ?? existing.email),
    String(b.address ?? existing.address),
    String(b.hero_badge ?? existing.hero_badge),
    String(b.hero_title ?? existing.hero_title),
    String(b.hero_subtitle ?? existing.hero_subtitle),
    String(b.hero_bg ?? existing.hero_bg),
    String(b.school_banner_url ?? existing.school_banner_url),
    String(b.footer_logo_url ?? existing.footer_logo_url),
    String(b.about_heading ?? existing.about_heading),
    String(b.about_subheading ?? existing.about_subheading),
    String(b.about_para1 ?? existing.about_para1),
    String(b.about_para2 ?? existing.about_para2),
    String(b.about_image_url ?? existing.about_image_url),
    String(b.announcement ?? existing.announcement),
    String(b.notice_ticker ?? existing.notice_ticker),
    String(b.bottom_ticker ?? existing.bottom_ticker),
    String(b.footer_school_name ?? existing.footer_school_name),
    String(b.footer_about ?? existing.footer_about),
    String(b.footer_address ?? existing.footer_address),
    String(b.footer_phone ?? existing.footer_phone),
    String(b.footer_email ?? existing.footer_email),
    String(b.footer_copyright ?? existing.footer_copyright),
    String(b.facebook_url ?? existing.facebook_url),
    String(b.instagram_url ?? existing.instagram_url),
    String(b.youtube_url ?? existing.youtube_url),
    schedulesJson
  );

  res.json({ message: 'Site branding, layout settings, and schedule rules saved.' });
});

// Download clean project source archive (excludes .env, node_modules, DB, uploads)
router.get('/export-source-zip', (_req, res) => {
  const zipBuffer = buildProjectSourceZip(process.cwd());
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="apex-academy-school-portal.zip"');
  res.send(zipBuffer);
});

router.get('/offline-examinations', (_req,res)=>{
  const examinations=db.prepare(`SELECT e.id,e.exam_name,a.session_name AS session_year,c.class_id,c.class_name,c.section_name,e.status,
    (SELECT COUNT(*) FROM offline_exam_students st WHERE st.exam_id=e.id AND st.class_id=c.class_id) AS registered_students,
    (SELECT COUNT(*) FROM offline_exam_subjects x WHERE x.exam_id=e.id AND x.class_id=c.class_id AND x.theory_max>0 AND NOT EXISTS (SELECT 1 FROM offline_marks_submissions m WHERE m.exam_id=x.exam_id AND m.class_id=x.class_id AND m.subject_id=x.subject_id AND m.component='theory' AND m.status IN ('approved','locked'))) AS pending_theory,
    (SELECT COUNT(*) FROM offline_exam_subjects x WHERE x.exam_id=e.id AND x.class_id=c.class_id AND x.practical_max>0 AND NOT EXISTS (SELECT 1 FROM offline_marks_submissions m WHERE m.exam_id=x.exam_id AND m.class_id=x.class_id AND m.subject_id=x.subject_id AND m.component='practical' AND m.status IN ('approved','locked'))) AS pending_practical,
    (SELECT COUNT(*) FROM offline_exam_results r JOIN offline_exam_students st ON st.exam_id=r.exam_id AND st.student_id=r.student_id WHERE r.exam_id=e.id AND st.class_id=c.class_id AND r.published=1) AS published_results,
    (SELECT COUNT(*) FROM offline_exam_results r JOIN offline_exam_students st ON st.exam_id=r.exam_id AND st.student_id=r.student_id WHERE r.exam_id=e.id AND st.class_id=c.class_id AND r.approved=1 AND r.result_status='Pass') AS passed,
    (SELECT COUNT(*) FROM offline_exam_results r JOIN offline_exam_students st ON st.exam_id=r.exam_id AND st.student_id=r.student_id WHERE r.exam_id=e.id AND st.class_id=c.class_id AND r.approved=1 AND r.result_status='Fail') AS failed
    FROM offline_examinations e JOIN academic_sessions a ON a.id=e.session_id JOIN offline_exam_classes c ON c.exam_id=e.id ORDER BY e.id DESC,c.class_name,c.section_name`).all();
  res.json({examinations});
});
router.get('/academic-sessions',(_req,res)=>{
  const sessions=db.prepare(`SELECT a.*,a.session_name AS session_year,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Promoted') AS promoted,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Retained') AS retained,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Pending') AS pending,
    (SELECT COALESCE(SUM(MAX(0,f.total_fee-f.paid_amount)),0) FROM student_fees f WHERE f.academic_session=a.session_name) AS outstanding_fees
    FROM academic_sessions a ORDER BY a.start_date DESC`).all();res.json({sessions});
});

// Previous balances are live invoice balances, not duplicate invoices.
router.get('/fees/session-balances', (_req,res) => {
  const balances = db.prepare(`SELECT f.student_id, f.academic_session AS session_year,
    SUM(f.total_fee) AS billed, SUM(f.paid_amount) AS paid,
    SUM(MAX(0,f.total_fee-f.paid_amount)) AS outstanding
    FROM student_fees f GROUP BY f.student_id,f.academic_session
    ORDER BY f.student_id,f.academic_session`).all();
  res.json({balances});
});
export default router;