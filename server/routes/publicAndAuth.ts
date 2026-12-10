import express from 'express';
import crypto from 'node:crypto';
import { db } from '../db.ts';
import {
  ensureEnvAdminUser,
  hasAdminRecordInDb,
  hashPassword,
  isEnvAdminConfigured,
  requireAuth,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth.ts';
import { getUploadedFileUrl, upload } from '../upload.ts';

const router = express.Router();

// Local, bounded login throttling. Use a shared limiter in multi-instance deployments.
const attempts = new Map<string, { count: number; expires: number }>();
router.use(['/auth/login', '/auth/claim-admin'], (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  const now = Date.now();
  for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
  const key = req.ip || 'unknown';
  const entry = attempts.get(key) || { count: 0, expires: now + 15 * 60_000 };
  if (entry.count >= 20 || (!attempts.has(key) && attempts.size >= 10000)) {
    res.status(429).json({ error: 'Too many login requests. Try again later.' });
    return;
  }
  entry.count++;
  attempts.set(key, entry);
  next();
});

function resolveSiteWithDateRules(siteRow: Record<string, unknown>): Record<string, unknown> {
  const today = new Date().toISOString().slice(0, 10);
  let schedules: Array<{
    id?: string;
    name?: string;
    start_date?: string;
    end_date?: string;
    hero_badge?: string;
    hero_title?: string;
    hero_subtitle?: string;
    hero_bg?: string;
    announcement?: string;
  }> = [];

  try {
    schedules = JSON.parse(String(siteRow.schedules_json || '[]'));
  } catch {
    schedules = [];
  }

  if (!Array.isArray(schedules)) schedules = [];
  const activeRule = schedules.find(
    (s) => s && s.start_date && s.end_date && today >= s.start_date && today <= s.end_date
  );

  if (!activeRule) {
    return { ...siteRow, schedules, active_schedule_name: null };
  }

  return {
    ...siteRow,
    schedules,
    active_schedule_name: activeRule.name || 'Scheduled Theme',
    hero_badge: activeRule.hero_badge || siteRow.hero_badge,
    hero_title: activeRule.hero_title || siteRow.hero_title,
    hero_subtitle: activeRule.hero_subtitle || siteRow.hero_subtitle,
    hero_bg: activeRule.hero_bg || siteRow.hero_bg,
    announcement: activeRule.announcement || siteRow.announcement,
  };
}

// Health check
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Public site settings & live counts
router.get('/site', (_req, res) => {
  const siteRow = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as Record<string, unknown> | undefined;
  const totalStudents = (db.prepare("SELECT COUNT(*) AS cnt FROM students WHERE status = 'Active'").get() as { cnt: number }).cnt;
  const totalTeachers = (db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'teacher' AND status != 'Inactive'").get() as { cnt: number }).cnt;
  const totalClasses = (db.prepare('SELECT COUNT(*) AS cnt FROM classes').get() as { cnt: number }).cnt;
  const totalNotices = (db.prepare('SELECT COUNT(*) AS cnt FROM notices WHERE is_published = 1').get() as { cnt: number }).cnt;

  const session = db.prepare("SELECT session_name FROM academic_sessions WHERE status = 'Active' ORDER BY id DESC LIMIT 1").get() as { session_name: string } | undefined;
  res.json({
    site: siteRow ? { ...resolveSiteWithDateRules(siteRow), ...(session ? { session_year: session.session_name } : {}) } : {},
    stats: {
      total_students: totalStudents,
      total_teachers: totalTeachers,
      total_classes: totalClasses,
      total_notices: totalNotices,
      visitor_count: siteRow ? Number(siteRow.visitor_count || 0) : 0,
    },
  });
});

router.post('/site/visit', (_req, res) => {
  db.prepare('UPDATE site_settings SET visitor_count = visitor_count + 1 WHERE id = 1').run();
  const row = db.prepare('SELECT visitor_count FROM site_settings WHERE id = 1').get() as { visitor_count: number };
  res.json({ visitor_count: row?.visitor_count ?? 1 });
});

// Academics public catalog
router.get('/academics', (_req, res) => {
  const classes = db.prepare('SELECT * FROM classes ORDER BY sort_order ASC, class_name ASC').all();
  const subjects = db.prepare(`
    SELECT s.*, c.class_name, c.section_name
    FROM subjects s
    JOIN classes c ON c.id = s.class_id
    ORDER BY c.sort_order ASC, s.subject_name ASC
  `).all();
  res.json({ classes, subjects });
});

// Published notices
router.get('/notices/public', (_req, res) => {
  const notices = db.prepare(`
    SELECT * FROM notices
    WHERE is_published = 1
    ORDER BY is_important DESC, notice_date DESC, id DESC
  `).all();
  res.json({ notices });
});

// Public contact enquiry
router.post('/enquiries', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim();
  const phone = String(req.body?.phone ?? '').trim();
  const message = String(req.body?.message ?? '').trim();
  if (!name || !message) {
    res.status(400).json({ error: 'Name and enquiry message are required.' });
    return;
  }
  db.prepare('INSERT INTO enquiries (name, email, phone, message) VALUES (?, ?, ?, ?)').run(
    name,
    email,
    phone,
    message
  );
  res.status(201).json({ message: 'Thank you! Your enquiry has been recorded and sent to the school office.' });
});

// Public admission submission (Draft or Submitted) with optional document uploads
router.post(
  '/admissions',
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'birth_certificate', maxCount: 1 },
    { name: 'aadhaar_card', maxCount: 1 },
    { name: 'previous_marksheet', maxCount: 1 },
    { name: 'transfer_certificate', maxCount: 1 },
  ]),
  (req, res) => {
    const body = req.body as Record<string, string>;
    const actionType = body.action === 'draft' ? 'Draft' : 'Submitted';
    const studentFullName = String(body.student_full_name || '').trim();
    const dob = String(body.date_of_birth || '').trim();
    const gender = String(body.gender || '').trim();
    const applyingClassId = Number(body.applying_class_id || 0);

    if (!studentFullName || !dob || !gender || !applyingClassId) {
      res.status(400).json({ error: 'Student full name, date of birth, gender, and applying class are required.' });
      return;
    }

    const classRow = db.prepare('SELECT id FROM classes WHERE id = ?').get(applyingClassId);
    if (!classRow) {
      res.status(400).json({ error: 'Invalid class selected.' });
      return;
    }

    const session = db.prepare("SELECT session_name FROM academic_sessions WHERE status = 'Active' ORDER BY id DESC LIMIT 1").get() as { session_name: string } | undefined;
    if (!session) {
      res.status(409).json({ error: 'No active academic session. Contact the school office.' });
      return;
    }
    const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const docs = {
      photo: getUploadedFileUrl(files.photo?.[0]),
      birth_certificate: getUploadedFileUrl(files.birth_certificate?.[0]),
      aadhaar_card: getUploadedFileUrl(files.aadhaar_card?.[0]),
      previous_marksheet: getUploadedFileUrl(files.previous_marksheet?.[0]),
      transfer_certificate: getUploadedFileUrl(files.transfer_certificate?.[0]),
    };

    const currAddress = {
      house_street: String(body.curr_house_street || '').trim(),
      city: String(body.curr_city || '').trim(),
      district: String(body.curr_district || '').trim(),
      state: String(body.curr_state || '').trim(),
      pincode: String(body.curr_pincode || '').trim(),
    };

    const sameAsPerm = body.same_as_permanent === '1' || body.same_as_permanent === 'true';
    const permAddress = sameAsPerm
      ? currAddress
      : {
          house_street: String(body.perm_house_street || '').trim(),
          city: String(body.perm_city || '').trim(),
          district: String(body.perm_district || '').trim(),
          state: String(body.perm_state || '').trim(),
          pincode: String(body.perm_pincode || '').trim(),
        };

    const year = new Date().getFullYear();
    const refToken = crypto.randomBytes(16).toString('hex').toUpperCase();
    const appRefNo = `APP${year}-${refToken}`;

    const info = db.prepare(`
      INSERT INTO admission_applications (
        app_ref_no, status, academic_session, applying_class_id, section_name,
        student_full_name, date_of_birth, gender, blood_group, religion, category, nationality, aadhaar_number,
        admission_date, previous_school_name, previous_class, previous_board, previous_result,
        father_name, father_mobile, father_occupation, mother_name, mother_mobile, mother_occupation,
        guardian_name, guardian_relationship, parent_email,
        curr_address_json, perm_address_json, same_as_permanent, docs_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      appRefNo,
      actionType,
      session.session_name,
      applyingClassId,
      String(body.section_name || 'A').trim(),
      studentFullName,
      dob,
      gender,
      String(body.blood_group || '').trim(),
      String(body.religion || '').trim(),
      String(body.category || '').trim(),
      String(body.nationality || 'Indian').trim(),
      String(body.aadhaar_number || '').trim(),
      String(body.admission_date || new Date().toISOString().slice(0, 10)).trim(),
      String(body.previous_school_name || '').trim(),
      String(body.previous_class || '').trim(),
      String(body.previous_board || '').trim(),
      String(body.previous_result || '').trim(),
      String(body.father_name || '').trim(),
      String(body.father_mobile || '').trim(),
      String(body.father_occupation || '').trim(),
      String(body.mother_name || '').trim(),
      String(body.mother_mobile || '').trim(),
      String(body.mother_occupation || '').trim(),
      String(body.guardian_name || '').trim(),
      String(body.guardian_relationship || '').trim(),
      String(body.parent_email || '').trim(),
      JSON.stringify(currAddress),
      JSON.stringify(permAddress),
      sameAsPerm ? 1 : 0,
      JSON.stringify(docs)
    );

    res.status(201).json({
      id: info.lastInsertRowid,
      app_ref_no: appRefNo,
      status: actionType,
      message:
        actionType === 'Draft'
          ? `Draft saved under reference ${appRefNo}.`
          : `Application ${appRefNo} submitted for Principal review.`,
    });
  }
);

// Public admission slip lookup by app_ref_no or admission_no
router.get('/admissions/slip/:refOrAdm', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const code = String(req.params.refOrAdm || '').trim();
  const app = db.prepare(`
    SELECT a.app_ref_no, a.status, a.academic_session, c.class_name
    FROM admission_applications a
    LEFT JOIN classes c ON c.id = a.applying_class_id
    WHERE UPPER(a.app_ref_no) = UPPER(?)
    LIMIT 1
  `).get(code);

  if (!app) {
    res.status(404).json({ error: 'No admission record found for that reference or admission number.' });
    return;
  }
  res.json({ application: app });
});

// Public live Reports & Analytics directory (real DB-synced statistics + non-sensitive verification)
router.get('/reports/public', (_req, res) => {

  const totalStudents = (db.prepare("SELECT COUNT(*) AS cnt FROM students WHERE status = 'Active'").get() as { cnt: number }).cnt;
  const totalTeachers = (db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'teacher' AND status != 'Inactive'").get() as { cnt: number }).cnt;
  const totalPendingAdm = (db.prepare("SELECT COUNT(*) AS cnt FROM admission_applications WHERE status = 'Submitted'").get() as { cnt: number }).cnt;
  const totalApprovedAdm = (db.prepare("SELECT COUNT(*) AS cnt FROM admission_applications WHERE status = 'Approved'").get() as { cnt: number }).cnt;
  const totalExams = (db.prepare("SELECT COUNT(*) AS cnt FROM exams WHERE status = 'Published'").get() as { cnt: number }).cnt;

  const classDistribution = db.prepare(`
    SELECT c.id, c.class_name, c.section_name,
           COUNT(s.id) AS student_count
    FROM classes c
    LEFT JOIN students s ON s.class_id = c.id AND s.status = 'Active'
    GROUP BY c.id
    ORDER BY c.sort_order ASC
  `).all();

  const recentAdmissions: unknown[] = []; // Personal records are not public.

  const feeSummary = db.prepare(`
    SELECT
      COALESCE(SUM(total_fee), 0) AS total_billed,
      COALESCE(SUM(paid_amount), 0) AS total_collected,
      COUNT(CASE WHEN status = 'Paid' THEN 1 END) AS paid_count,
      COUNT(CASE WHEN status != 'Paid' THEN 1 END) AS pending_count
    FROM student_fees
  `).get();

  const verifiedAdmission = null; // Verification requires an authenticated workflow.

  res.json({
    summary: {
      total_students: totalStudents,
      total_teachers: totalTeachers,
      pending_admissions: totalPendingAdm,
      approved_admissions: totalApprovedAdm,
      published_exams: totalExams,
      published_offline_exams: (db.prepare("SELECT COUNT(*) AS cnt FROM offline_examinations WHERE status IN ('Published','Active')").get() as { cnt: number }).cnt,
    },
    fee_summary: feeSummary,
    class_distribution: classDistribution,
    recent_admissions: recentAdmissions,
    verified_admission: verifiedAdmission,
  });
});

// Auth status (checks whether initial admin needs claiming)
router.get('/auth/status', (_req, res) => {
  ensureEnvAdminUser();
  const envConfigured = isEnvAdminConfigured();
  const hasAdmin = hasAdminRecordInDb();
  res.json({
    envAdminConfigured: envConfigured,
    needsAdminSetup: !envConfigured && !hasAdmin,
  });
});

// First-run Admin Claim (locks automatically once any admin account exists or ADMIN_PASSCODE is set)
router.post('/auth/claim-admin', (req, res) => {
  ensureEnvAdminUser();
  if (isEnvAdminConfigured() || hasAdminRecordInDb()) {
    res.status(403).json({ error: 'Administrator credentials are already configured. Please sign in.' });
    return;
  }

  const loginId = String(req.body?.login_id || 'admin').trim();
  const fullName = String(req.body?.full_name || 'System Administrator').trim();
  const password = String(req.body?.password || '');

  if (loginId.length < 3 || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Admin login ID (min 3 chars) and strong password (min 8 chars) are required.' });
    return;
  }

  const info = db.prepare(`
    INSERT INTO users (login_id, role, full_name, password_hash, status, designation)
    VALUES (?, 'admin', ?, ?, 'Active', 'Portal Administrator')
  `).run(loginId, fullName, hashPassword(password));

  const userId = Number(info.lastInsertRowid);
  const token = signAuthToken({ userId, loginId, role: 'admin', fullName });

  res.status(201).json({
    token,
    user: {
      id: userId,
      login_id: loginId,
      role: 'admin',
      full_name: fullName,
      designation: 'Portal Administrator',
      force_password_change: false,
    },
  });
});

// Multi-role Sign In
router.post('/auth/login', (req, res) => {
  ensureEnvAdminUser();
  const role = String(req.body?.role || '').trim();
  const loginId = String(req.body?.login_id || '').trim();
  const password = String(req.body?.password || '');

  const validRoles = ['admin', 'principal', 'chairman', 'exam_controller', 'teacher', 'student'];
  if (!validRoles.includes(role) || !loginId || !password || password.length > 128) {
    res.status(400).json({ error: 'Please select a role and provide valid credentials.' });
    return;
  }

  // If ADMIN_PASSCODE is set in environment and user logs in as admin with 'admin', verify env passcode too
  if (role === 'admin' && isEnvAdminConfigured() && loginId.toLowerCase() === 'admin') {
    const adminRow = db.prepare("SELECT * FROM users WHERE login_id = 'admin' AND role = 'admin' LIMIT 1").get() as
      | Record<string, unknown>
      | undefined;

    if (adminRow && !['Inactive', 'Disabled'].includes(String(adminRow.status)) && verifyPassword(password, String(adminRow.password_hash))) {
      const token = signAuthToken({
        userId: Number(adminRow.id),
        loginId: String(adminRow.login_id),
        role: 'admin',
        fullName: String(adminRow.full_name),
      });
      res.json({
        token,
        user: {
          id: Number(adminRow.id),
          login_id: String(adminRow.login_id),
          role: 'admin',
          full_name: String(adminRow.full_name),
          designation: String(adminRow.designation || 'Portal Administrator'),
          force_password_change: Boolean(adminRow.force_password_change),
        },
      });
      return;
    }
  }

  const user = db.prepare(`
    SELECT * FROM users
    WHERE LOWER(login_id) = LOWER(?) AND role = ?
    LIMIT 1
  `).get(loginId, role) as Record<string, unknown> | undefined;

  if (!user || !verifyPassword(password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid role, login ID, or password.' });
    return;
  }

  if (String(user.status) === 'Inactive' || String(user.status) === 'Disabled') {
    res.status(403).json({ error: 'This account has been deactivated. Contact the Administrator.' });
    return;
  }

  const token = signAuthToken({
    userId: Number(user.id),
    loginId: String(user.login_id),
    role: String(user.role),
    fullName: String(user.full_name),
  });

  res.json({
    token,
    user: {
      id: Number(user.id),
      login_id: String(user.login_id),
      role: String(user.role),
      full_name: String(user.full_name),
      designation: String(user.designation || ''),
      force_password_change: Boolean(user.force_password_change),
    },
  });
});

router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare(`
    SELECT id, login_id, role, full_name, status, force_password_change, phone, email, employee_id, designation
    FROM users WHERE id = ?
  `).get(req.authUser!.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user });
});

router.post('/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentPassword = String(req.body?.current_password || '');
  const newPassword = String(req.body?.new_password || '');

  if (newPassword.length < 8 || newPassword.length > 128 || newPassword === currentPassword) {
    res.status(400).json({ error: 'New password must be different and contain 8 to 128 characters.' });
    return;
  }

  const row = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.authUser!.userId) as
    | { id: number; password_hash: string }
    | undefined;
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, force_password_change = 0 WHERE id = ?').run(
    hashPassword(newPassword),
    row.id
  );
  res.json({ message: 'Password updated successfully.' });
});

export default router;