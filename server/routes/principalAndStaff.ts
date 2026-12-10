import express from 'express';
import crypto from 'node:crypto';
import { db, sanitizeCsvCell } from '../db.ts';
import {
  hashPassword,
  requireAuth,
  requireRole,
  type AuthenticatedRequest
} from '../auth.ts';
import { getUploadedFileUrl, upload } from '../upload.ts';

const router = express.Router();


// ==========================================
// PRINCIPAL DASHBOARD
// ==========================================

router.get(
  '/principal/overview',
  requireAuth,
  requireRole('principal', 'admin'),
  (_req, res) => {

    const totalStudents = (
      db.prepare(
        "SELECT COUNT(*) AS cnt FROM students WHERE status = 'Active'"
      ).get() as { cnt: number }
    ).cnt;

    const totalTeachers = (
      db.prepare(
        "SELECT COUNT(*) AS cnt FROM users WHERE role = 'teacher'"
      ).get() as { cnt: number }
    ).cnt;

    const pendingAdmissions = (
      db.prepare(
        "SELECT COUNT(*) AS cnt FROM admission_applications WHERE status = 'Submitted'"
      ).get() as { cnt: number }
    ).cnt;

    const pendingComplaints = (
      db.prepare(
        "SELECT COUNT(*) AS cnt FROM complaints WHERE status != 'Resolved'"
      ).get() as { cnt: number }
    ).cnt;

    const activeNotices = (
      db.prepare(
        'SELECT COUNT(*) AS cnt FROM notices WHERE is_published = 1'
      ).get() as { cnt: number }
    ).cnt;

    const enquiries = db.prepare(`
      SELECT * FROM enquiries
      ORDER BY id DESC LIMIT 20
    `).all();

    res.json({
      kpis: {
        total_students: totalStudents,
        total_teachers: totalTeachers,
        pending_admissions: pendingAdmissions,
        pending_complaints: pendingComplaints,
        active_notices: activeNotices
      },
      enquiries
    });

  }
);


// ==========================================
// ADMISSION MANAGEMENT
// ==========================================

router.get(
  '/principal/admissions',
  requireAuth,
  requireRole('principal', 'admin'),
  (_req, res) => {

    const applications = db.prepare(`
      SELECT a.*, c.class_name
      FROM admission_applications a
      LEFT JOIN classes c
        ON c.id = a.applying_class_id
      ORDER BY
        CASE
          WHEN a.status = 'Submitted' THEN 0
          WHEN a.status = 'Draft' THEN 1
          ELSE 2
        END,
        a.id DESC
    `).all();

    res.json({ applications });

  }
);


router.post(
  '/principal/admissions/:id/review',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const id = Number(req.params.id);

    const decision = String(
      req.body?.decision || ''
    ).trim();

    const remarks = String(
      req.body?.remarks || ''
    ).trim();

    if (!['Approved', 'Rejected'].includes(decision)) {
      res.status(400).json({
        error: 'Decision must be Approved or Rejected.'
      });
      return;
    }

    const app = db.prepare(`
      SELECT *
      FROM admission_applications
      WHERE id = ?
    `).get(id) as Record<string, unknown> | undefined;

    if (!app) {
      res.status(404).json({
        error: 'Admission application not found.'
      });
      return;
    }

    if (app.status === 'Approved' && app.admission_no) {
      res.json({
        message: `Application already approved under ${app.admission_no}.`,
        admission_no: app.admission_no
      });
      return;
    }

    if (decision === 'Rejected') {

      db.prepare(`
        UPDATE admission_applications
        SET status = ?, review_remarks = ?
        WHERE id = ?
      `).run('Rejected', remarks, id);

      res.json({
        message: 'Application marked as Rejected.'
      });

      return;
    }

    const year = new Date().getFullYear();

    let admissionNo =
      `ADM${year}${crypto.randomInt(1000, 9999)}`;

    while (
      db.prepare(`
        SELECT id FROM students
        WHERE admission_no = ?
      `).get(admissionNo)
    ) {
      admissionNo =
        `ADM${year}${crypto.randomInt(1000, 9999)}`;
    }

    const tempPassword =
      `Stu#${crypto.randomBytes(4).toString('hex')}`;

    let docsPhoto = '';
    let addressStr = '';

    try {
      const docs = JSON.parse(
        String(app.docs_json || '{}')
      );

      docsPhoto = docs.photo || '';

    } catch {
      docsPhoto = '';
    }

    try {

      const curr = JSON.parse(
        String(app.curr_address_json || '{}')
      );

      addressStr = [
        curr.house_street,
        curr.city,
        curr.district,
        curr.state,
        curr.pincode
      ].filter(Boolean).join(', ');

    } catch {
      addressStr = '';
    }

    const classId = Number(app.applying_class_id);

    if (!db.prepare(
      'SELECT id FROM classes WHERE id = ?'
    ).get(classId)) {

      res.status(400).json({
        error: 'Invalid admission class.'
      });

      return;
    }

    db.exec('BEGIN IMMEDIATE');

    try {

      const userRes = db.prepare(`
        INSERT INTO users (
          login_id,
          role,
          full_name,
          password_hash,
          status,
          force_password_change,
          phone,
          email,
          designation
        )
        VALUES (
          ?, 'student', ?, ?,
          'Active', 1, ?, ?, 'Student'
        )
      `).run(
        admissionNo,
        String(app.student_full_name),
        hashPassword(tempPassword),
        String(app.father_mobile || app.mother_mobile || ''),
        String(app.parent_email || '')
      );

      const studentUserId =
        Number(userRes.lastInsertRowid);

      const classStudentCount = (
        db.prepare(`
          SELECT COUNT(*) AS cnt
          FROM students
          WHERE class_id = ?
        `).get(classId) as { cnt: number }
      ).cnt;

      db.prepare(`
        INSERT INTO students (
          admission_no,
          user_id,
          full_name,
          class_id,
          section_name,
          roll_no,
          guardian_name,
          guardian_phone,
          gender,
          dob,
          email,
          address,
          photo_path,
          status
        )
        VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, 'Active'
        )
      `).run(
        admissionNo,
        studentUserId,
        String(app.student_full_name),
        classId,
        String(app.section_name || 'A'),
        String(classStudentCount + 1),
        String(
          app.father_name ||
          app.guardian_name ||
          app.mother_name ||
          'Parent'
        ),
        String(app.father_mobile || app.mother_mobile || ''),
        String(app.gender || 'Male'),
        String(app.date_of_birth || ''),
        String(app.parent_email || ''),
        addressStr,
        docsPhoto
      );

      db.prepare(`
        UPDATE admission_applications
        SET
          status = 'Approved',
          admission_no = ?,
          review_remarks = ?
        WHERE id = ?
      `).run(admissionNo, remarks, id);

      db.exec('COMMIT');

      res.json({
        message: `Approved! Student account created with Admission No ${admissionNo}.`,
        admission_no: admissionNo,
        initial_password: tempPassword
      });

    } catch {

      db.exec('ROLLBACK');

      res.status(500).json({
        error: 'Unable to approve admission.'
      });

    }

  }
);


// ==========================================
// ACADEMIC MANAGEMENT
// ==========================================

router.get(
  '/principal/academics',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (_req, res) => {

    const classes = db.prepare(`
      SELECT * FROM classes
      ORDER BY sort_order, class_name
    `).all();

    const subjects = db.prepare(`
      SELECT s.*, c.class_name, c.section_name
      FROM subjects s
      JOIN classes c ON c.id = s.class_id
      ORDER BY c.sort_order, s.subject_name
    `).all();

    const teachers = db.prepare(`
      SELECT
        id, login_id, full_name,
        employee_id, designation,
        status, phone, email, details_json
      FROM users
      WHERE role = 'teacher'
      ORDER BY full_name
    `).all();

    const assignments = db.prepare(`
      SELECT
        ta.*,
        u.full_name AS teacher_name,
        u.employee_id,
        u.email AS teacher_email,
        c.class_name,
        s.subject_name,
        s.subject_code
      FROM teacher_assignments ta
      JOIN users u ON u.id = ta.teacher_user_id
      JOIN classes c ON c.id = ta.class_id
      JOIN subjects s ON s.id = ta.subject_id
      ORDER BY c.sort_order, ta.id DESC
    `).all();

    const timetableRow = db.prepare(`
      SELECT config_json, updated_at
      FROM school_timetables
      WHERE id = 1
    `).get() as {
      config_json: string;
      updated_at: string;
    } | undefined;

    const substitutes = db.prepare(`
      SELECT * FROM substitute_timetables
      ORDER BY sub_date DESC
      LIMIT 20
    `).all();

    let timetableConfig = {};

    try {
      timetableConfig = timetableRow
        ? JSON.parse(timetableRow.config_json)
        : {};
    } catch {
      timetableConfig = {};
    }

    res.json({
      classes,
      subjects,
      teachers,
      assignments,
      timetable: timetableConfig,
      substitutes
    });

  }
);


// ==========================================
// CLASS MANAGEMENT
// ==========================================

router.post(
  '/principal/classes',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const className = String(
      req.body?.class_name || ''
    ).trim();

    const sectionName = String(
      req.body?.section_name || 'A'
    ).trim();

    if (!className) {
      res.status(400).json({
        error: 'Class name is required.'
      });
      return;
    }

    try {

      const maxOrder = (
        db.prepare(`
          SELECT COALESCE(MAX(sort_order), 0) AS m
          FROM classes
        `).get() as { m: number }
      ).m;

      const info = db.prepare(`
        INSERT INTO classes (
          class_name,
          section_name,
          sort_order
        )
        VALUES (?, ?, ?)
      `).run(
        className,
        sectionName,
        maxOrder + 1
      );

      res.status(201).json({
        id: Number(info.lastInsertRowid),
        message: `Added ${className} (${sectionName}).`
      });

    } catch {

      res.status(409).json({
        error: 'Class and section already exist.'
      });

    }

  }
);


router.delete(
  '/principal/classes/:id',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const id = Number(req.params.id);

    const student = db.prepare(`
      SELECT id FROM students
      WHERE class_id = ?
      LIMIT 1
    `).get(id);

    const attendance = db.prepare(`
      SELECT id FROM attendance
      WHERE class_id = ?
      LIMIT 1
    `).get(id);

    if (student || attendance) {

      res.status(409).json({
        error: 'Cannot delete a class with student or attendance records.'
      });

      return;
    }

    db.prepare(`
      DELETE FROM classes WHERE id = ?
    `).run(id);

    res.json({
      message: 'Class removed.'
    });

  }
);


// ==========================================
// SUBJECT MANAGEMENT
// ==========================================

router.post(
  '/principal/subjects',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const subjectCode = String(
      req.body?.subject_code || ''
    ).trim().toUpperCase();

    const subjectName = String(
      req.body?.subject_name || ''
    ).trim();

    const classId = Number(
      req.body?.class_id || 0
    );

    if (!subjectCode || !subjectName || !classId) {

      res.status(400).json({
        error: 'Subject code, subject name and class are required.'
      });

      return;
    }

    const info = db.prepare(`
      INSERT INTO subjects (
        subject_code,
        subject_name,
        class_id
      )
      VALUES (?, ?, ?)
    `).run(
      subjectCode,
      subjectName,
      classId
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      message: `Subject ${subjectName} added.`
    });

  }
);


router.delete(
  '/principal/subjects/:id',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    db.prepare(`
      DELETE FROM subjects
      WHERE id = ?
    `).run(Number(req.params.id));

    res.json({
      message: 'Subject deleted.'
    });

  }
);


// ==========================================
// TEACHER ASSIGNMENT MANAGEMENT
// ==========================================

router.post(
  '/principal/assignments',
  requireAuth,
  requireRole('principal'),
  (req, res) => {

    const teacherUserId = Number(
      req.body?.teacher_user_id || 0
    );

    const classId = Number(
      req.body?.class_id || 0
    );

    const subjectId = Number(
      req.body?.subject_id || 0
    );

    const timetableSlot = String(
      req.body?.timetable_slot || ''
    ).trim();

    const isClassTeacher =
      req.body?.is_class_teacher ? 1 : 0;

    const sectionName = String(
      req.body?.section_name || 'A'
    ).trim();

    const note = String(
      req.body?.note || ''
    ).trim();

    if (
      !teacherUserId ||
      !classId ||
      !subjectId ||
      !timetableSlot
    ) {

      res.status(400).json({
        error: 'Teacher, class, subject and timetable slot are required.'
      });

      return;
    }

    if (!db.prepare("SELECT id FROM users WHERE id=? AND role='teacher' AND status='Active'").get(teacherUserId) ||
        !db.prepare('SELECT id FROM subjects WHERE id=? AND class_id=?').get(subjectId,classId) ||
        !db.prepare('SELECT id FROM classes WHERE id=? AND section_name=?').get(classId,sectionName)) {
      res.status(400).json({error:'Invalid teacher, class, subject or section.'}); return;
    }
    const info = db.prepare(`
      INSERT INTO teacher_assignments (
        teacher_user_id,
        class_id,
        subject_id,
        timetable_slot,
        is_class_teacher,
        section_name,
        note
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      teacherUserId,
      classId,
      subjectId,
      timetableSlot,
      isClassTeacher,
      sectionName,
      note
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      message: 'Teacher assignment saved and synced to Teacher Portal.'
    });

  }
);


router.delete(
  '/principal/assignments/:id',
  requireAuth,
  requireRole('principal'),
  (req, res) => {

    db.prepare(`
      DELETE FROM teacher_assignments
      WHERE id = ?
    `).run(Number(req.params.id));

    res.json({
      message: 'Assignment removed.'
    });

  }
);


// ==========================================
// SCHOOL TIMETABLE
// ==========================================

router.put(
  '/principal/timetable',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const config = req.body?.timetable;

    if (!config || typeof config !== 'object') {

      res.status(400).json({
        error: 'Invalid timetable payload.'
      });

      return;
    }

    db.prepare(`
      INSERT INTO school_timetables (
        id, config_json, updated_at
      )
      VALUES (1, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        config_json = excluded.config_json,
        updated_at = datetime('now')
    `).run(JSON.stringify(config));

    res.json({
      message: 'Master school timetable saved.'
    });

  }
);


// ==========================================
// SUBSTITUTE TIMETABLE
// ==========================================

router.get(
  '/principal/substitutes',
  requireAuth,
  requireRole('principal', 'admin', 'teacher'),
  (req, res) => {

    const dateParam = String(
      req.query.date || ''
    ).trim();

    if (dateParam) {

      const row = db.prepare(`
        SELECT *
        FROM substitute_timetables
        WHERE sub_date = ?
      `).get(dateParam);

      res.json({
        substitute: row || null
      });

      return;
    }

    const substitutes = db.prepare(`
      SELECT *
      FROM substitute_timetables
      ORDER BY sub_date DESC
    `).all();

    res.json({ substitutes });

  }
);


router.put(
  '/principal/substitutes',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const subDate = String(
      req.body?.sub_date || ''
    ).trim();

    if (!subDate) {

      res.status(400).json({
        error: 'Date is required.'
      });

      return;
    }

    const dayName = String(
      req.body?.day_name || ''
    ).trim();

    const preparedBy = String(
      req.body?.prepared_by || 'Principal Office'
    ).trim();

    const note = String(
      req.body?.note || ''
    ).trim();

    const emails = String(
      req.body?.emails || ''
    ).trim();

    const periodsJson = JSON.stringify(
      req.body?.periods || []
    );

    const signatureData = String(
      req.body?.signature_data || ''
    );

    const sealData = String(
      req.body?.seal_data || ''
    );

    db.prepare(`
      INSERT INTO substitute_timetables (
        sub_date,
        day_name,
        prepared_by,
        note,
        emails,
        periods_json,
        signature_data,
        seal_data,
        updated_at
      )
      VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?,
        datetime('now')
      )
      ON CONFLICT(sub_date) DO UPDATE SET
        day_name = excluded.day_name,
        prepared_by = excluded.prepared_by,
        note = excluded.note,
        emails = excluded.emails,
        periods_json = excluded.periods_json,
        signature_data = excluded.signature_data,
        seal_data = excluded.seal_data,
        updated_at = datetime('now')
    `).run(
      subDate,
      dayName,
      preparedBy,
      note,
      emails,
      periodsJson,
      signatureData,
      sealData
    );

    res.json({
      message: `Substitute timetable for ${subDate} saved.`
    });

  }
);


// ==========================================
// STUDENT MANAGEMENT
// ==========================================

router.get(
  '/principal/students',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (req, res) => {

    const classId = Number(
      req.query.class_id || 0
    );

    const search = String(
      req.query.search || ''
    ).trim();

    const statusFilter = String(
      req.query.status || ''
    ).trim();

    let sql = `
      SELECT
        st.*,
        c.class_name,
        COALESCE(
          (
            SELECT SUM(sf.total_fee)
            FROM student_fees sf
            WHERE sf.student_id = st.id
          ), 0
        ) AS total_fee,
        COALESCE(
          (
            SELECT SUM(sf.paid_amount)
            FROM student_fees sf
            WHERE sf.student_id = st.id
          ), 0
        ) AS paid_amount
      FROM students st
      LEFT JOIN classes c ON c.id = st.class_id
      WHERE 1 = 1
    `;

    const params: (string | number)[] = [];

    if (classId > 0) {
      sql += ' AND st.class_id = ?';
      params.push(classId);
    }

    if (statusFilter) {
      sql += ' AND st.status = ?';
      params.push(statusFilter);
    }

    if (search) {

      sql += `
        AND (
          UPPER(st.full_name) LIKE UPPER(?)
          OR UPPER(st.admission_no) LIKE UPPER(?)
        )
      `;

      params.push(
        `%${search}%`,
        `%${search}%`
      );

    }

    sql += `
      ORDER BY
        c.sort_order,
        CAST(st.roll_no AS INTEGER),
        st.full_name
    `;

    const students = db.prepare(sql).all(
      ...params
    );

    res.json({ students });

  }
);


// ==========================================
// EDIT STUDENT DETAILS
// ==========================================

router.put(
  '/principal/students/:id',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    if (db.prepare("SELECT id FROM session_transition_logs WHERE status='Open' LIMIT 1").get()) {
      res.status(409).json({error:'Student changes are locked during the academic session transition.'});
      return;
    }
    const id = Number(req.params.id);

    const existing = db.prepare(`
      SELECT * FROM students WHERE id = ?
    `).get(id) as Record<string, unknown> | undefined;

    if (!existing) {

      res.status(404).json({
        error: 'Student not found.'
      });

      return;
    }

    db.prepare(`
      UPDATE students SET
        full_name = ?,
        class_id = ?,
        section_name = ?,
        roll_no = ?,
        guardian_name = ?,
        guardian_phone = ?,
        gender = ?,
        dob = ?,
        email = ?,
        address = ?,
        status = ?
      WHERE id = ?
    `).run(
      String(req.body?.full_name ?? existing.full_name).trim(),
      Number(req.body?.class_id ?? existing.class_id),
      String(req.body?.section_name ?? existing.section_name).trim(),
      String(req.body?.roll_no ?? existing.roll_no).trim(),
      String(req.body?.guardian_name ?? existing.guardian_name).trim(),
      String(req.body?.guardian_phone ?? existing.guardian_phone).trim(),
      String(req.body?.gender ?? existing.gender).trim(),
      String(req.body?.dob ?? existing.dob).trim(),
      String(req.body?.email ?? existing.email).trim(),
      String(req.body?.address ?? existing.address).trim(),
      String(req.body?.status ?? existing.status).trim(),
      id
    );

    res.json({
      message: 'Student details updated.'
    });

  }
);


// ==========================================
// STUDENT TRANSFER
// ==========================================

router.post(
  '/principal/students/:id/transfer',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    if (db.prepare("SELECT id FROM session_transition_logs WHERE status='Open' LIMIT 1").get()) {
      res.status(409).json({error:'Student changes are locked during the academic session transition.'});
      return;
    }
    const id = Number(req.params.id);

    const transferType = String(
      req.body?.transfer_type || 'class_change'
    );

    const existing = db.prepare(`
      SELECT * FROM students WHERE id = ?
    `).get(id) as Record<string, unknown> | undefined;

    if (!existing) {

      res.status(404).json({
        error: 'Student not found.'
      });

      return;
    }

    if (transferType === 'leave_school') {

      db.prepare(`
        UPDATE students
        SET status = 'Transferred Out'
        WHERE id = ?
      `).run(id);

      if (existing.user_id) {

        db.prepare(`
          UPDATE users
          SET status = 'Inactive'
          WHERE id = ?
        `).run(Number(existing.user_id));

      }

      res.json({
        message: 'Student marked as Transferred Out (TC issued).'
      });

      return;
    }

    const targetClassId = Number(
      req.body?.new_class_id || 0
    );

    const targetSection = String(
      req.body?.new_section || 'A'
    ).trim();

    if (!targetClassId) {

      res.status(400).json({
        error: 'Target class is required.'
      });

      return;
    }

    db.prepare(`
      UPDATE students
      SET class_id = ?, section_name = ?
      WHERE id = ?
    `).run(
      targetClassId,
      targetSection,
      id
    );

    res.json({
      message: 'Student transferred to new class/section.'
    });

  }
);


// ==========================================
// ATTENDANCE HELPER FUNCTIONS
// ==========================================

function validAttendanceDate(value: string): boolean {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );

}


function canAccessAttendanceClass(
  req: AuthenticatedRequest,
  classId: number
): boolean {

  if (
    !Number.isSafeInteger(classId) ||
    classId <= 0
  ) {
    return false;
  }

  const existingClass = db.prepare(`
    SELECT id FROM classes WHERE id = ?
  `).get(classId);

  if (!existingClass) {
    return false;
  }

  if (
    req.authUser!.role === 'admin' ||
    req.authUser!.role === 'principal'
  ) {
    return true;
  }

  if (req.authUser!.role !== 'teacher') {
    return false;
  }

  const assignment = db.prepare(`
    SELECT id
    FROM teacher_assignments
    WHERE teacher_user_id = ?
    AND class_id = ?
    LIMIT 1
  `).get(
    req.authUser!.userId,
    classId
  );

  return Boolean(assignment);

}


// ==========================================
// DAILY ATTENDANCE - PRINCIPAL AND TEACHER
// ==========================================

router.get(
  [
    '/principal/attendance',
    '/teacher/attendance'
  ],
  requireAuth,
  requireRole('principal', 'admin', 'teacher'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const classId = Number(
      req.query.class_id || 0
    );

    const attDate = String(
      req.query.att_date ||
      new Date().toISOString().slice(0, 10)
    ).trim();

    if (!validAttendanceDate(attDate)) {

      res.status(400).json({
        error: 'Invalid attendance date.'
      });

      return;
    }

    if (!canAccessAttendanceClass(req, classId)) {

      res.status(403).json({
        error: 'You do not have access to this class.'
      });

      return;
    }

    const holiday = db.prepare(`
      SELECT *
      FROM attendance_holidays
      WHERE class_id = ?
      AND holiday_date = ?
    `).get(
      classId,
      attDate
    );

    const records = db.prepare(`
      SELECT
        st.id AS student_id,
        st.admission_no,
        st.full_name,
        st.roll_no,
        COALESCE(a.status, ?) AS status
      FROM students st
      LEFT JOIN attendance a
        ON a.student_id = st.id
        AND a.class_id = st.class_id
        AND a.att_date = ?
      WHERE st.class_id = ?
      AND st.status = 'Active'
      ORDER BY
        CAST(st.roll_no AS INTEGER),
        st.full_name
    `).all(
      req.path.startsWith('/principal/')
        ? 'Present'
        : 'Not Marked',
      attDate,
      classId
    );

    res.json({
      records,
      att_date: attDate,
      holiday: holiday || null
    });

  }
);


// ==========================================
// SAVE DAILY ATTENDANCE
// ==========================================

router.post(
  [
    '/principal/attendance',
    '/teacher/attendance'
  ],
  requireAuth,
  requireRole('principal', 'admin', 'teacher'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const classId = Number(
      req.body?.class_id || 0
    );

    const attDate = String(
      req.body?.att_date || ''
    ).trim();

    const entries = req.body?.entries as {
      student_id: number;
      status: string;
    }[];

    if (
      !validAttendanceDate(attDate) ||
      !Array.isArray(entries) ||
      entries.length === 0
    ) {

      res.status(400).json({
        error: 'Valid date and attendance entries are required.'
      });

      return;
    }

    if (!canAccessAttendanceClass(req, classId)) {

      res.status(403).json({
        error: 'You do not have access to this class.'
      });

      return;
    }

    const holiday = db.prepare(`
      SELECT id
      FROM attendance_holidays
      WHERE class_id = ?
      AND holiday_date = ?
    `).get(
      classId,
      attDate
    );

    if (holiday) {

      res.status(409).json({
        error: 'Attendance cannot be marked on a holiday.'
      });

      return;
    }

    const students = db.prepare(`
      SELECT id
      FROM students
      WHERE class_id = ?
      AND status = 'Active'
    `).all(classId) as { id: number }[];

    const allowedIds = new Set(
      students.map(s => s.id)
    );

    const submittedIds = new Set<number>();

    for (const entry of entries) {

      if (
        !entry ||
        !Number.isSafeInteger(Number(entry.student_id)) ||
        !allowedIds.has(Number(entry.student_id)) ||
        submittedIds.has(Number(entry.student_id)) ||
        !['Present', 'Absent', 'Late'].includes(entry.status)
      ) {

        res.status(400).json({
          error: 'Invalid student or attendance status.'
        });

        return;
      }

      submittedIds.add(
        Number(entry.student_id)
      );

    }

    if (submittedIds.size !== allowedIds.size) {

      res.status(400).json({
        error: 'Mark attendance for every active student.'
      });

      return;
    }

    const upsert = db.prepare(`
      INSERT INTO attendance (
        student_id,
        class_id,
        att_date,
        status,
        marked_by
      )
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(student_id, att_date)
      DO UPDATE SET
        class_id = excluded.class_id,
        status = excluded.status,
        marked_by = excluded.marked_by
    `);

    db.exec('BEGIN IMMEDIATE');

    try {

      for (const entry of entries) {

        upsert.run(
          Number(entry.student_id),
          classId,
          attDate,
          entry.status,
          req.authUser!.userId
        );

      }

      db.exec('COMMIT');

      res.json({
        success: true,
        message: `Attendance saved for ${attDate}.`,
        total_students: entries.length
      });

    } catch {

      db.exec('ROLLBACK');

      res.status(500).json({
        error: 'Unable to save attendance.'
      });

    }

  }
);


// ==========================================
// HOLIDAY MANAGEMENT - VIEW
// ==========================================

router.get(
  [
    '/teacher/holidays',
    '/principal/holidays'
  ],
  requireAuth,
  requireRole('teacher', 'principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const classId = Number(
      req.query.class_id || 0
    );

    if (!canAccessAttendanceClass(req, classId)) {

      res.status(403).json({
        error: 'Class access denied.'
      });

      return;
    }

    const holidays = db.prepare(`
      SELECT
        h.*,
        c.class_name
      FROM attendance_holidays h
      JOIN classes c ON c.id = h.class_id
      WHERE h.class_id = ?
      ORDER BY h.holiday_date DESC
    `).all(classId);

    res.json({
      holidays,
      total_holidays: holidays.length
    });

  }
);


// ==========================================
// ADD AND EDIT HOLIDAY
// ==========================================

router.post(
  [
    '/teacher/holidays',
    '/principal/holidays'
  ],
  requireAuth,
  requireRole('teacher', 'principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const classId = Number(
      req.body?.class_id || 0
    );

    const holidayDate = String(
      req.body?.holiday_date || ''
    ).trim();

    const holidayName = String(
      req.body?.holiday_name || ''
    ).trim();

    if (
      !validAttendanceDate(holidayDate) ||
      !holidayName ||
      holidayName.length > 150
    ) {

      res.status(400).json({
        error: 'Valid holiday date and name are required.'
      });

      return;
    }

    if (!canAccessAttendanceClass(req, classId)) {

      res.status(403).json({
        error: 'Class access denied.'
      });

      return;
    }

    try {

      db.prepare(`
        INSERT INTO attendance_holidays (
          class_id,
          holiday_date,
          holiday_name,
          created_by
        )
        VALUES (?, ?, ?, ?)
        ON CONFLICT(class_id, holiday_date)
        DO UPDATE SET
          holiday_name = excluded.holiday_name
      `).run(
        classId,
        holidayDate,
        holidayName,
        req.authUser!.userId
      );

      res.json({
        success: true,
        message: `${holidayName} saved as a holiday.`
      });

    } catch {

      res.status(500).json({
        error: 'Unable to save holiday.'
      });

    }

  }
);


// ==========================================
// DELETE HOLIDAY
// ==========================================

router.delete(
  [
    '/teacher/holidays/:id',
    '/principal/holidays/:id'
  ],
  requireAuth,
  requireRole('teacher', 'principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {

      res.status(400).json({
        error: 'Invalid holiday ID.'
      });

      return;
    }

    const holiday = db.prepare(`
      SELECT id, class_id, holiday_name
      FROM attendance_holidays
      WHERE id = ?
    `).get(id) as {
      id: number;
      class_id: number;
      holiday_name: string;
    } | undefined;

    if (!holiday) {

      res.status(404).json({
        error: 'Holiday not found.'
      });

      return;
    }

    if (
      !canAccessAttendanceClass(
        req,
        holiday.class_id
      )
    ) {

      res.status(403).json({
        error: 'Class access denied.'
      });

      return;
    }

    db.prepare(`
      DELETE FROM attendance_holidays
      WHERE id = ?
    `).run(id);

    res.json({
      success: true,
      message: 'Holiday deleted successfully.'
    });

  }
);


// ==========================================
// MONTHLY AND YEARLY ATTENDANCE REPORT
// ==========================================

router.get(
  [
    '/teacher/attendance/report',
    '/principal/attendance/report'
  ],
  requireAuth,
  requireRole('teacher', 'principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    if (
      req.path.startsWith('/principal/') &&
      req.authUser!.role === 'teacher'
    ) {
      res.status(403).json({
        error: 'Access denied.'
      });
      return;
    }

    const classId = Number(
      req.query.class_id || 0
    );

    const from = String(
      req.query.from || ''
    ).trim();

    const to = String(
      req.query.to || ''
    ).trim();

    if (
      !validAttendanceDate(from) ||
      !validAttendanceDate(to) ||
      from > to
    ) {

      res.status(400).json({
        error: 'Invalid attendance report date range.'
      });

      return;
    }

    const rangeDays = (
      Date.parse(to) - Date.parse(from)
    ) / 86400000 + 1;

    if (rangeDays > 366) {

      res.status(400).json({
        error: 'Report period cannot exceed 366 days.'
      });

      return;
    }

    if (!canAccessAttendanceClass(req, classId)) {

      res.status(403).json({
        error: 'Class access denied.'
      });

      return;
    }

    const holidays = db.prepare(`
      SELECT *
      FROM attendance_holidays
      WHERE class_id = ?
      AND holiday_date BETWEEN ? AND ?
      ORDER BY holiday_date ASC
    `).all(
      classId,
      from,
      to
    );

    const records = db.prepare(`
      SELECT

        st.id AS student_id,
        st.admission_no,
        st.full_name,
        st.roll_no,

        COUNT(a.id) AS total_days,

        SUM(
          CASE
            WHEN a.status = 'Present'
            THEN 1 ELSE 0
          END
        ) AS present_days,

        SUM(
          CASE
            WHEN a.status = 'Absent'
            THEN 1 ELSE 0
          END
        ) AS absent_days,

        SUM(
          CASE
            WHEN a.status = 'Late'
            THEN 1 ELSE 0
          END
        ) AS late_days,

        CASE

          WHEN COUNT(a.id) = 0 THEN NULL

          ELSE ROUND(
            100.0 * SUM(
              CASE
                WHEN a.status IN ('Present', 'Late')
                THEN 1 ELSE 0
              END
            ) / COUNT(a.id),
            2
          )

        END AS percentage

      FROM students st

      LEFT JOIN attendance a
        ON a.student_id = st.id
        AND a.class_id = ?
        AND a.att_date BETWEEN ? AND ?

        AND NOT EXISTS (
          SELECT 1
          FROM attendance_holidays h
          WHERE h.class_id = a.class_id
          AND h.holiday_date = a.att_date
        )

      WHERE (
        st.class_id = ?
        AND st.status = 'Active'
      )

      OR a.id IS NOT NULL

      GROUP BY
        st.id,
        st.admission_no,
        st.full_name,
        st.roll_no

      ORDER BY
        CAST(st.roll_no AS INTEGER),
        st.full_name

    `).all(
      classId,
      from,
      to,
      classId
    );

    const classInfo = db.prepare(`
      SELECT id, class_name, section_name
      FROM classes
      WHERE id = ?
    `).get(classId);

    res.json({
      success: true,
      class_info: classInfo,
      from,
      to,
      total_calendar_days: rangeDays,
      total_students: records.length,
      total_holidays: holidays.length,
      records,
      holidays
    });

  }
);


// ==========================================
// STUDENT DISCIPLINE RECORDS
// ==========================================

router.get(
  '/principal/discipline',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const studentId = Number(
      req.query.student_id || 0
    );

    const sql = studentId
      ? `
        SELECT
          d.*,
          st.admission_no,
          st.full_name,
          c.class_name
        FROM discipline_records d
        JOIN students st ON st.id = d.student_id
        LEFT JOIN classes c ON c.id = st.class_id
        WHERE d.student_id = ?
        ORDER BY d.id DESC
      `
      : `
        SELECT
          d.*,
          st.admission_no,
          st.full_name,
          c.class_name
        FROM discipline_records d
        JOIN students st ON st.id = d.student_id
        LEFT JOIN classes c ON c.id = st.class_id
        ORDER BY d.id DESC
        LIMIT 100
      `;

    const records = studentId
      ? db.prepare(sql).all(studentId)
      : db.prepare(sql).all();

    res.json({ records });

  }
);


router.post(
  '/principal/discipline',
  requireAuth,
  requireRole('principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    const studentId = Number(
      req.body?.student_id || 0
    );

    const incidentDate = String(
      req.body?.incident_date ||
      new Date().toISOString().slice(0, 10)
    ).trim();

    const category = String(
      req.body?.category || ''
    ).trim();

    const actionTaken = String(
      req.body?.action_taken || ''
    ).trim();

    const remarks = String(
      req.body?.remarks || ''
    ).trim();

    if (!studentId || !category || !actionTaken) {

      res.status(400).json({
        error: 'Student, category and action taken are required.'
      });

      return;
    }

    db.prepare(`
      INSERT INTO discipline_records (
        student_id,
        incident_date,
        category,
        action_taken,
        remarks,
        created_by
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      studentId,
      incidentDate,
      category,
      actionTaken,
      remarks,
      req.authUser!.fullName
    );

    res.status(201).json({
      message: 'Discipline record logged.'
    });

  }
);


// ==========================================
// STUDENT PROMOTION
// ==========================================

router.post('/principal/students/promote', requireAuth, requireRole('principal', 'admin'), (_req, res) => {
  res.status(409).json({error: 'Annual promotion must be processed by the Exam Controller.'});
});

// ==========================================
// PRINCIPAL RESET STUDENT PASSWORD
// ==========================================

router.post(
  '/principal/students/:id/reset-password',
  requireAuth,
  requireRole('principal', 'admin'),
  (req: AuthenticatedRequest, res) => {

    try {

      const studentId = Number(
        req.params.id
      );

      const newPassword = String(
        req.body?.new_password || ''
      );

      const confirmPassword = String(
        req.body?.confirm_password || ''
      );

      if (
        !Number.isSafeInteger(studentId) ||
        studentId <= 0
      ) {

        res.status(400).json({
          error: 'Invalid student ID.'
        });

        return;
      }

      if (
        newPassword.length < 8 ||
        newPassword.length > 128
      ) {

        res.status(400).json({
          error: 'Password must contain 8 to 128 characters.'
        });

        return;
      }

      if (newPassword !== confirmPassword) {

        res.status(400).json({
          error: 'Passwords do not match.'
        });

        return;
      }

      const student = db.prepare(`
        SELECT
          st.id,
          st.user_id,
          st.full_name,
          st.admission_no
        FROM students st
        JOIN users u ON u.id = st.user_id
        WHERE st.id = ?
        AND u.role = 'student'
      `).get(studentId) as {
        id: number;
        user_id: number;
        full_name: string;
        admission_no: string;
      } | undefined;

      if (!student) {

        res.status(404).json({
          error: 'Student login account not found.'
        });

        return;
      }

      const result = db.prepare(`
        UPDATE users
        SET
          password_hash = ?,
          force_password_change = 1
        WHERE id = ?
        AND role = 'student'
      `).run(
        hashPassword(newPassword),
        student.user_id
      );

      if (Number(result.changes) !== 1) {

        res.status(409).json({
          error: 'Student password could not be updated.'
        });

        return;
      }

      res.json({
        success: true,
        message: `Password reset successfully for ${student.full_name}.`,
        admission_no: student.admission_no,
        force_password_change: true
      });

    } catch {

      res.status(500).json({
        error: 'Unable to reset student password.'
      });

    }

  }
);


// ==========================================
// FEE BILL GENERATION
// ==========================================

router.post(
  '/principal/fees/bill',
  requireAuth,
  requireRole('principal', 'admin'),
  (req, res) => {

    const studentId = Number(
      req.body?.student_id || 0
    );

    const classId = Number(
      req.body?.class_id || 0
    );

    const title = String(
      req.body?.title || ''
    ).trim();

    const totalFee = Number(
      req.body?.total_fee || 0
    );

    const dueDate = String(
      req.body?.due_date ||
      new Date().toISOString().slice(0, 10)
    ).trim();

    if (
      !title ||
      !Number.isFinite(totalFee) ||
      totalFee <= 0 ||
      (!studentId && !classId)
    ) {

      res.status(400).json({
        error: 'Fee title, positive amount and student or class are required.'
      });

      return;
    }

    const targets: { id: number }[] = studentId
      ? [{ id: studentId }]
      : db.prepare(`
          SELECT id
          FROM students
          WHERE class_id = ?
          AND status = 'Active'
        `).all(classId) as { id: number }[];

    const session = db.prepare(`
      SELECT session_name
      FROM academic_sessions
      WHERE status = 'Active'
      ORDER BY start_date DESC
      LIMIT 1
    `).get() as {
      session_name: string;
    } | undefined;

    const academicSession =
      session?.session_name || '2026-2027';

    const insertStmt = db.prepare(`
      INSERT INTO student_fees (
        invoice_no,
        student_id,
        academic_session,
        title,
        total_fee,
        paid_amount,
        due_date,
        status
      )
      VALUES (?, ?, ?, ?, ?, 0, ?, 'Pending')
    `);

    for (const target of targets) {

      const invoiceNo =
        `INV-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

      insertStmt.run(
        invoiceNo,
        target.id,
        academicSession,
        title,
        totalFee,
        dueDate
      );

    }

    res.status(201).json({
      message: `Generated ${targets.length} fee bill(s).`
    });

  }
);


// ==========================================
// NOTICE MANAGEMENT
// ==========================================

router.get(
  '/principal/notices',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (_req, res) => {

    const notices = db.prepare(`
      SELECT *
      FROM notices
      ORDER BY
        is_important DESC,
        notice_date DESC,
        id DESC
    `).all();

    res.json({ notices });

  }
);


router.post(
  '/principal/notices',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),

  upload.fields([
    { name: 'pdf', maxCount: 1 },
    { name: 'image', maxCount: 1 }
  ]),

  (req: AuthenticatedRequest, res) => {

    const body = req.body as Record<string, string>;

    const title = String(
      body.title || ''
    ).trim();

    const description = String(
      body.description || ''
    ).trim();

    const noticeDate = String(
      body.notice_date ||
      new Date().toISOString().slice(0, 10)
    ).trim();

    if (!title || !description) {

      res.status(400).json({
        error: 'Notice title and description are required.'
      });

      return;
    }

    const files = (
      req.files || {}
    ) as Record<string, Express.Multer.File[]>;

    const info = db.prepare(`
      INSERT INTO notices (
        title,
        description,
        notice_date,
        is_important,
        is_published,
        is_emergency,
        pdf_path,
        image_path,
        created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      title,
      description,
      noticeDate,
      body.is_important === '1' ||
      body.is_important === 'true' ? 1 : 0,
      body.is_published === '0' ||
      body.is_published === 'false' ? 0 : 1,
      body.is_emergency === '1' ||
      body.is_emergency === 'true' ? 1 : 0,
      getUploadedFileUrl(files.pdf?.[0]),
      getUploadedFileUrl(files.image?.[0]),
      req.authUser!.fullName
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      message: 'Notice saved.'
    });

  }
);


router.put(
  '/principal/notices/:id',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (req, res) => {

    const id = Number(req.params.id);

    const existing = db.prepare(`
      SELECT * FROM notices WHERE id = ?
    `).get(id) as Record<string, unknown> | undefined;

    if (!existing) {

      res.status(404).json({
        error: 'Notice not found.'
      });

      return;
    }

    db.prepare(`
      UPDATE notices SET
        title = ?,
        description = ?,
        notice_date = ?,
        is_important = ?,
        is_published = ?,
        is_emergency = ?
      WHERE id = ?
    `).run(
      String(req.body?.title ?? existing.title).trim(),
      String(req.body?.description ?? existing.description).trim(),
      String(req.body?.notice_date ?? existing.notice_date).trim(),

      req.body?.is_important !== undefined
        ? (req.body.is_important ? 1 : 0)
        : Number(existing.is_important),

      req.body?.is_published !== undefined
        ? (req.body.is_published ? 1 : 0)
        : Number(existing.is_published),

      req.body?.is_emergency !== undefined
        ? (req.body.is_emergency ? 1 : 0)
        : Number(existing.is_emergency),

      id
    );

    res.json({
      message: 'Notice updated.'
    });

  }
);


router.delete(
  '/principal/notices/:id',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (req, res) => {

    db.prepare(`
      DELETE FROM notices WHERE id = ?
    `).run(Number(req.params.id));

    res.json({
      message: 'Notice deleted.'
    });

  }
);


// ==========================================
// COMPLAINT MANAGEMENT
// ==========================================

router.get(
  '/principal/complaints',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (_req, res) => {

    const complaints = db.prepare(`
      SELECT *
      FROM complaints
      ORDER BY id DESC
    `).all();

    res.json({ complaints });

  }
);


router.put(
  '/principal/complaints/:id',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (req, res) => {

    const id = Number(req.params.id);

    const status = String(
      req.body?.status || 'Resolved'
    ).trim();

    const remarks = String(
      req.body?.remarks || ''
    ).trim();

    const info = db.prepare(`
      UPDATE complaints
      SET status = ?, remarks = ?
      WHERE id = ?
    `).run(status, remarks, id);

    if (Number(info.changes) === 0) {

      res.status(404).json({
        error: 'Complaint not found.'
      });

      return;
    }

    res.json({
      message: 'Complaint status updated.'
    });

  }
);


// ==========================================
// PRINCIPAL REPORT EXPORT
// ==========================================

router.get(
  '/principal/export/:type',
  requireAuth,
  requireRole('principal', 'admin', 'chairman'),
  (req, res) => {

    const type = String(
      req.params.type || 'students'
    );

    let headers: string[] = [];
    let lines: string[] = [];

    if (type === 'students') {

      headers = [
        'Admission No',
        'Full Name',
        'Class',
        'Section',
        'Roll No',
        'Guardian',
        'Phone',
        'Gender',
        'Status'
      ];

      const rows = db.prepare(`
        SELECT st.*, c.class_name
        FROM students st
        LEFT JOIN classes c ON c.id = st.class_id
        ORDER BY st.id DESC
      `).all() as Record<string, unknown>[];

      lines = rows.map(r =>
        [
          r.admission_no,
          r.full_name,
          r.class_name,
          r.section_name,
          r.roll_no,
          r.guardian_name,
          r.guardian_phone,
          r.gender,
          r.status
        ].map(sanitizeCsvCell).join(',')
      );

    } else if (type === 'attendance') {

      headers = [
        'Date',
        'Admission No',
        'Student Name',
        'Class',
        'Status'
      ];

      const rows = db.prepare(`
        SELECT
          a.att_date,
          st.admission_no,
          st.full_name,
          c.class_name,
          a.status
        FROM attendance a
        JOIN students st ON st.id = a.student_id
        LEFT JOIN classes c ON c.id = a.class_id
        WHERE NOT EXISTS (
          SELECT 1
          FROM attendance_holidays h
          WHERE h.class_id = a.class_id
          AND h.holiday_date = a.att_date
        )
        ORDER BY a.att_date DESC
      `).all() as Record<string, unknown>[];

      lines = rows.map(r =>
        [
          r.att_date,
          r.admission_no,
          r.full_name,
          r.class_name,
          r.status
        ].map(sanitizeCsvCell).join(',')
      );

    } else if (type === 'admissions') {

      headers = [
        'App Ref No',
        'Admission No',
        'Student Name',
        'Class',
        'Session',
        'Status',
        'Father Name',
        'Father Mobile'
      ];

      const rows = db.prepare(`
        SELECT a.*, c.class_name
        FROM admission_applications a
        LEFT JOIN classes c ON c.id = a.applying_class_id
        ORDER BY a.id DESC
      `).all() as Record<string, unknown>[];

      lines = rows.map(r =>
        [
          r.app_ref_no,
          r.admission_no,
          r.student_full_name,
          r.class_name,
          r.academic_session,
          r.status,
          r.father_name,
          r.father_mobile
        ].map(sanitizeCsvCell).join(',')
      );

    } else if (type === 'fees') {

      headers = [
        'Invoice No',
        'Admission No',
        'Student Name',
        'Title',
        'Total Fee',
        'Paid Amount',
        'Due Date',
        'Status'
      ];

      const rows = db.prepare(`
        SELECT
          sf.*,
          st.admission_no,
          st.full_name
        FROM student_fees sf
        JOIN students st ON st.id = sf.student_id
        ORDER BY sf.id DESC
      `).all() as Record<string, unknown>[];

      lines = rows.map(r =>
        [
          r.invoice_no,
          r.admission_no,
          r.full_name,
          r.title,
          r.total_fee,
          r.paid_amount,
          r.due_date,
          r.status
        ].map(sanitizeCsvCell).join(',')
      );

    } else {

      res.status(400).json({
        error: 'Invalid report type.'
      });

      return;
    }

    res.setHeader(
      'Content-Type',
      'text/csv; charset=utf-8'
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${type}_report.csv"`
    );

    res.send(
      [headers.join(','), ...lines].join('\n')
    );

  }
);


// ==========================================
// CHAIRMAN DASHBOARD
// ==========================================

router.get(
  '/chairman/overview',
  requireAuth,
  requireRole('chairman', 'admin'),
  (_req, res) => {

    const totalStudents = (
      db.prepare(`
        SELECT COUNT(*) AS cnt
        FROM students
        WHERE status = 'Active'
      `).get() as { cnt: number }
    ).cnt;

    const totalTeachers = (
      db.prepare(`
        SELECT COUNT(*) AS cnt
        FROM users
        WHERE role = 'teacher'
      `).get() as { cnt: number }
    ).cnt;

    const feeTotals = db.prepare(`
      SELECT
        COALESCE(SUM(total_fee), 0) AS billed,
        COALESCE(SUM(paid_amount), 0) AS collected
      FROM student_fees
    `).get();

    const notices = db.prepare(`
      SELECT *
      FROM notices
      ORDER BY id DESC
      LIMIT 15
    `).all();

    const complaints = db.prepare(`
      SELECT *
      FROM complaints
      ORDER BY id DESC
      LIMIT 20
    `).all();

    const exams = db.prepare(`
      SELECT
        e.*,
        c.class_name,
        s.subject_name,
        (
          SELECT COUNT(*)
          FROM exam_attempts ea
          WHERE ea.exam_id = e.id
          AND ea.is_submitted = 1
        ) AS submissions_count
      FROM exams e
      JOIN classes c ON c.id = e.class_id
      JOIN subjects s ON s.id = e.subject_id
      ORDER BY e.id DESC
      LIMIT 15
    `).all();

    res.json({
      kpis: {
        total_students: totalStudents,
        total_teachers: totalTeachers,
        fee_totals: feeTotals
      },
      notices,
      complaints,
      exams
    });

  }
);


// ==========================================
// TEACHER DASHBOARD
// ==========================================

router.get(
  '/teacher/dashboard',
  requireAuth,
  requireRole('teacher', 'admin'),
  (req: AuthenticatedRequest, res) => {

    const userId = req.authUser!.userId;

    const assignments = db.prepare(`
      SELECT
        ta.*,
        c.class_name,
        s.subject_name,
        s.subject_code
      FROM teacher_assignments ta
      JOIN classes c ON c.id = ta.class_id
      JOIN subjects s ON s.id = ta.subject_id
      WHERE ta.teacher_user_id = ?
      ORDER BY c.sort_order ASC
    `).all(userId) as Record<string, unknown>[];

    const assignedClassIds = [
      ...new Set(
        assignments.map(
          a => Number(a.class_id)
        )
      )
    ];

    let students: Record<string, unknown>[] = [];

    if (assignedClassIds.length > 0) {

      const placeholders = assignedClassIds
        .map(() => '?')
        .join(',');

      students = db.prepare(`
        SELECT
          st.*,
          c.class_name
        FROM students st
        JOIN classes c ON c.id = st.class_id
        WHERE st.class_id IN (${placeholders})
        AND st.status = 'Active'
        ORDER BY
          c.sort_order,
          CAST(st.roll_no AS INTEGER)
      `).all(
        ...assignedClassIds
      ) as Record<string, unknown>[];

    }

    const homeworks = db.prepare(`
      SELECT
        h.*,
        c.class_name,
        s.subject_name,
        (
          SELECT COUNT(*)
          FROM homework_submissions hs
          WHERE hs.homework_id = h.id
        ) AS submission_count
      FROM homeworks h
      JOIN classes c ON c.id = h.class_id
      JOIN subjects s ON s.id = h.subject_id
      WHERE h.teacher_user_id = ?
      ORDER BY h.id DESC
    `).all(userId);

    const materials = db.prepare(`
      SELECT
        m.*,
        c.class_name,
        s.subject_name
      FROM study_materials m
      JOIN classes c ON c.id = m.class_id
      JOIN subjects s ON s.id = m.subject_id
      WHERE m.teacher_user_id = ?
      ORDER BY m.id DESC
    `).all(userId);

    res.json({
      assignments,
      students,
      homeworks,
      materials
    });

  }
);


// ==========================================
// TEACHER SUBJECT ACCESS VERIFICATION
// ==========================================

function canAccessTeacherSubject(
  req: AuthenticatedRequest,
  classId: number,
  subjectId: number
): boolean {

  const subject = db.prepare(`
    SELECT id
    FROM subjects
    WHERE id = ?
    AND class_id = ?
  `).get(
    subjectId,
    classId
  );

  if (!subject) {
    return false;
  }

  if (req.authUser!.role === 'admin') {
    return true;
  }

  const assignment = db.prepare(`
    SELECT id
    FROM teacher_assignments
    WHERE teacher_user_id = ?
    AND class_id = ?
    AND subject_id = ?
    LIMIT 1
  `).get(
    req.authUser!.userId,
    classId,
    subjectId
  );

  return Boolean(assignment);

}


// ==========================================
// TEACHER HOMEWORK MANAGEMENT
// ==========================================

router.post(
  '/teacher/homeworks',
  requireAuth,
  requireRole('teacher', 'admin'),
  (req: AuthenticatedRequest, res) => {

    const classId = Number(
      req.body?.class_id || 0
    );

    const subjectId = Number(
      req.body?.subject_id || 0
    );

    const title = String(
      req.body?.title || ''
    ).trim();

    const description = String(
      req.body?.description || ''
    ).trim();

    const dueDate = String(
      req.body?.due_date || ''
    ).trim();

    if (
      !classId ||
      !subjectId ||
      !title ||
      !validAttendanceDate(dueDate)
    ) {

      res.status(400).json({
        error: 'Class, subject, title and valid due date are required.'
      });

      return;
    }

    if (
      !canAccessTeacherSubject(
        req,
        classId,
        subjectId
      )
    ) {

      res.status(403).json({
        error: 'You are not assigned to this class and subject.'
      });

      return;
    }

    const info = db.prepare(`
      INSERT INTO homeworks (
        class_id,
        subject_id,
        teacher_user_id,
        title,
        description,
        due_date
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      classId,
      subjectId,
      req.authUser!.userId,
      title,
      description,
      dueDate
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      message: 'Homework assigned to class.'
    });

  }
);


// ==========================================
// TEACHER STUDY MATERIALS
// ==========================================

router.post(
  '/teacher/materials',
  requireAuth,
  requireRole('teacher', 'admin'),
  upload.single('attachment'),
  (req: AuthenticatedRequest, res) => {

    const classId = Number(
      req.body?.class_id || 0
    );

    const subjectId = Number(
      req.body?.subject_id || 0
    );

    const title = String(
      req.body?.title || ''
    ).trim();

    const note = String(
      req.body?.resource_link_or_note || ''
    ).trim();

    const attachmentUrl =
      getUploadedFileUrl(req.file);

    if (!classId || !subjectId || !title) {

      res.status(400).json({
        error: 'Class, subject and material title are required.'
      });

      return;
    }

    if (!note && !attachmentUrl) {

      res.status(400).json({
        error: 'Enter a note, resource link or attachment.'
      });

      return;
    }

    if (
      !canAccessTeacherSubject(
        req,
        classId,
        subjectId
      )
    ) {

      res.status(403).json({
        error: 'You are not assigned to this class and subject.'
      });

      return;
    }

    const info = db.prepare(`
      INSERT INTO study_materials (
        class_id,
        subject_id,
        teacher_user_id,
        title,
        resource_link_or_note,
        attachment_path
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      classId,
      subjectId,
      req.authUser!.userId,
      title,
      note,
      attachmentUrl
    );

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      message: 'Study material uploaded.'
    });

  }
);


// ==========================================
// EXPORT ROUTER - DO NOT REMOVE
// ==========================================


// Offline examination monitoring: read-only leadership access.
router.get(['/principal/offline-examinations','/chairman/offline-examinations'], requireAuth, requireRole('principal','chairman','admin'), (_req,res)=>{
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
router.get(['/principal/academic-sessions','/chairman/academic-sessions'],requireAuth,requireRole('principal','chairman','admin'),(_req,res)=>{
  const sessions=db.prepare(`SELECT a.*,a.session_name AS session_year,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Promoted') AS promoted,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Retained') AS retained,
    (SELECT COUNT(*) FROM student_promotion_records p WHERE p.from_session_id=a.id AND p.status='Pending') AS pending,
    (SELECT COALESCE(SUM(MAX(0,f.total_fee-f.paid_amount)),0) FROM student_fees f WHERE f.academic_session=a.session_name) AS outstanding_fees
    FROM academic_sessions a ORDER BY a.start_date DESC`).all();res.json({sessions});
});
router.get('/principal/assignments/history',requireAuth,requireRole('principal','admin'),(_req,res)=>{
  res.json({assignments:db.prepare(`SELECT h.*,a.session_name AS session_year FROM session_teacher_assignments h JOIN academic_sessions a ON a.id=h.session_id ORDER BY a.start_date DESC,h.id`).all()});
});
router.put('/principal/assignments/:id',requireAuth,requireRole('principal'),(req,res)=>{
  const id=Number(req.params.id), t=Number(req.body?.teacher_user_id), c=Number(req.body?.class_id), sub=Number(req.body?.subject_id);
  const slot=String(req.body?.timetable_slot||'').trim(), section=String(req.body?.section_name||'A');
  if(!slot || !db.prepare("SELECT id FROM users WHERE id=? AND role='teacher' AND status='Active'").get(t) || !db.prepare('SELECT id FROM subjects WHERE id=? AND class_id=?').get(sub,c) || !db.prepare('SELECT id FROM classes WHERE id=? AND section_name=?').get(c,section)) {res.status(400).json({error:'Invalid assignment.'});return;}
  const r=db.prepare("UPDATE teacher_assignments SET teacher_user_id=?,class_id=?,subject_id=?,timetable_slot=?,section_name=?,is_class_teacher=?,note=?,updated_at=datetime('now') WHERE id=?").run(t,c,sub,slot,section,req.body?.is_class_teacher?1:0,String(req.body?.note||''),id);
  if(!r.changes){res.status(404).json({error:'Assignment not found.'});return;}res.json({message:'Assignment updated.'});
});
router.get('/principal/students/:id/session-history',requireAuth,requireRole('principal','admin'),(req,res)=>{
  const records=db.prepare(`SELECT h.id,a.session_name AS session_year,h.class_name,h.section_name,h.roll_no,COALESCE(e.exam_name,'') AS exam_name,COALESCE(r.result_status,'Pending') AS result_status,COALESCE(p.status,'Pending') AS promotion_status,COALESCE(c.class_name,'') AS next_class_name,COALESCE(p.outstanding_fees,0) AS outstanding_fees FROM student_session_history h JOIN academic_sessions a ON a.id=h.session_id LEFT JOIN student_promotion_records p ON p.student_id=h.student_id AND p.from_session_id=h.session_id LEFT JOIN offline_examinations e ON e.id=p.exam_id LEFT JOIN offline_exam_results r ON r.exam_id=e.id AND r.student_id=h.student_id AND r.published=1 LEFT JOIN classes c ON c.id=p.to_class_id WHERE h.student_id=? ORDER BY a.start_date DESC`).all(Number(req.params.id));res.json({records});
});
router.get('/principal/offline-examinations/:id/results.csv',requireAuth,requireRole('principal','admin'),(req,res)=>{
  const rows=db.prepare(`SELECT s.admission_no,s.full_name,s.class_name,s.section_name,r.total_max,r.total_obtained,r.percentage,r.grade,r.division,r.result_status FROM offline_exam_results r JOIN offline_exam_students s ON s.exam_id=r.exam_id AND s.student_id=r.student_id WHERE r.exam_id=? AND r.approved=1 ORDER BY s.class_name,s.section_name,s.roll_no`).all(Number(req.params.id));
  const keys=['admission_no','full_name','class_name','section_name','total_max','total_obtained','percentage','grade','division','result_status'];
  res.attachment('exam-results.csv').type('text/csv').send([keys.join(','),...rows.map(r=>keys.map(k=>sanitizeCsvCell(r[k])).join(','))].join('\r\n'));
});
// Teacher examination list uses subject configuration ID, not exam ID.
router.get('/teacher/examinations',requireAuth,requireRole('teacher'),(req:AuthenticatedRequest,res)=>{
 const exams=db.prepare(`SELECT x.id,e.exam_name,a.session_name AS session_year,c.class_name,x.subject_name,e.start_date AS exam_date,x.theory_max,x.practical_max,COALESCE(t.status,'draft') AS theory_status,COALESCE(p.status,'draft') AS practical_status FROM offline_exam_subjects x JOIN offline_examinations e ON e.id=x.exam_id JOIN academic_sessions a ON a.id=e.session_id JOIN offline_exam_classes c ON c.exam_id=x.exam_id AND c.class_id=x.class_id LEFT JOIN offline_marks_submissions t ON t.exam_id=x.exam_id AND t.class_id=x.class_id AND t.subject_id=x.subject_id AND t.component='theory' LEFT JOIN offline_marks_submissions p ON p.exam_id=x.exam_id AND p.class_id=x.class_id AND p.subject_id=x.subject_id AND p.component='practical' WHERE a.status='Active' AND e.status IN ('Published','Active') AND EXISTS (SELECT 1 FROM teacher_assignments ta WHERE ta.teacher_user_id=? AND ta.class_id=x.class_id AND ta.subject_id=x.subject_id) ORDER BY e.id DESC,x.id`).all(req.authUser!.userId);res.json({exams});
});

// Principal cross-list: read-only, approved results only.
router.get('/principal/offline-examinations/:id/cross-list.pdf', requireAuth, requireRole('principal','admin'), async (req,res,next)=>{
  const examId=Number(req.params.id);
  const classId=req.query.class_id===undefined ? null : Number(req.query.class_id);
  const paper=String(req.query.paper??'a4').toLowerCase();
  if(!Number.isSafeInteger(examId)||examId<=0||(classId!==null&&(!Number.isSafeInteger(classId)||classId<=0))||!['a4','a3'].includes(paper)){res.status(400).json({error:'Invalid examination, class or paper size.'});return;}
  type R=Record<string,any>;
  const esc=(v:unknown)=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
  try {
    const exam=db.prepare('SELECT e.*,a.session_name FROM offline_examinations e JOIN academic_sessions a ON a.id=e.session_id WHERE e.id=?').get(examId) as R|undefined;
    if(!exam){res.status(404).json({error:'Examination not found.'});return;}
    const classes=db.prepare('SELECT * FROM offline_exam_classes WHERE exam_id=? AND (? IS NULL OR class_id=?) ORDER BY class_name,section_name').all(examId,classId,classId) as R[];
    if(!classes.length){res.status(404).json({error:'No examination classes found.'});return;}
    const settings=(db.prepare('SELECT * FROM exam_pdf_settings WHERE exam_id=? OR exam_id IS NULL ORDER BY CASE WHEN exam_id=? THEN 0 ELSE 1 END,id DESC LIMIT 1').get(examId,examId)??{}) as R;
    const site=(db.prepare('SELECT * FROM site_settings LIMIT 1').get()??{}) as R;
    const sections:string[]=[];
    for(const c of classes){
      const subjects=db.prepare('SELECT * FROM offline_exam_subjects WHERE exam_id=? AND class_id=? ORDER BY id').all(examId,c.class_id) as R[];
      const students=db.prepare(`SELECT s.*,r.total_max,r.total_obtained,r.percentage,r.grade,r.division,r.result_status,r.rank FROM offline_exam_students s JOIN offline_exam_results r ON r.exam_id=s.exam_id AND r.student_id=s.student_id WHERE s.exam_id=? AND s.class_id=? AND r.approved=1 ORDER BY CAST(s.roll_no AS INTEGER),s.full_name`).all(examId,c.class_id) as R[];
      if(!students.length)continue;
      const marks=(st:R,sub:R,component:'theory'|'practical')=>{
        const max=Number(sub[component+'_max']);if(!max)return 'N/A';
        const approved=db.prepare("SELECT id FROM offline_marks_submissions WHERE exam_id=? AND class_id=? AND subject_id=? AND component=? AND status IN ('approved','locked')").get(examId,c.class_id,sub.subject_id,component);
        if(!approved)return 'Pending';
        const m=db.prepare(`SELECT marks,absent FROM offline_${component}_marks WHERE exam_id=? AND class_id=? AND subject_id=? AND student_id=?`).get(examId,c.class_id,sub.subject_id,st.student_id) as R|undefined;
        return m?.absent?'AB':m?.marks==null?'Pending':`${m.marks}/${max}`;
      };
      const rows=students.map(st=>`<tr>${[st.roll_no,st.admission_no,st.full_name,...subjects.flatMap(sub=>[marks(st,sub,'theory'),marks(st,sub,'practical')]),`${st.total_obtained}/${st.total_max}`,`${st.percentage}%`,st.grade,st.division,st.result_status,st.rank].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('');
      sections.push(`<section><h2>${esc(c.class_name)} — ${esc(c.section_name)}</h2><table><thead><tr><th rowspan="2">Roll</th><th rowspan="2">Admission</th><th rowspan="2">Student</th>${subjects.map(s=>`<th colspan="2">${esc(s.subject_name)}</th>`).join('')}${['Total','%','Grade','Division','Result','Rank'].map(v=>`<th rowspan="2">${v}</th>`).join('')}</tr><tr>${subjects.map(()=>'<th>Theory</th><th>Practical</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></section>`);
    }
    if(!sections.length){res.status(409).json({error:'No approved results available for this report.'});return;}
    const html=`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${paper.toUpperCase()} landscape;margin:12mm}*{box-sizing:border-box}body{font:10px Arial;color:#10284b}header{text-align:center;border-bottom:3px solid #c9a34b;padding-bottom:10px}h1{margin:0;font-size:24px}h2{background:#10284b;color:white;padding:8px;font-size:14px}table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid #8795a8;padding:5px;text-align:center;overflow-wrap:anywhere}th{background:#10284b;color:white}tr:nth-child(even){background:#edf3fa}thead{display:table-header-group}tr{break-inside:avoid}section+section{break-before:page}footer{margin-top:16px;color:#526174}</style></head><body><header><h1>${esc(settings.school_name||site.school_name||'ROY SCHOOL')}</h1><p>${esc(settings.school_address||site.school_address||'')}</p><h2>CONSOLIDATED CROSS LIST</h2><p>${esc(exam.exam_name)} | Session: ${esc(exam.session_name)}</p><p>Internal report — approved results only</p></header>${sections.join('')}<footer>Principal Office | Internal examination record — not a signed certificate.</footer></body></html>`;
    const {default:puppeteer}=await import('puppeteer');
    const browser=await puppeteer.launch();
    try{const page=await browser.newPage();await page.setJavaScriptEnabled(false);await page.setContent(html);const pdf=await page.pdf({landscape:true,format:paper==='a3'?'A3':'A4',printBackground:true,preferCSSPageSize:true});res.setHeader('Cache-Control','no-store');res.type('application/pdf').attachment(`exam-${examId}-cross-list.pdf`).send(Buffer.from(pdf));}finally{await browser.close();}
  }catch(e){next(e);}
});

export default router;