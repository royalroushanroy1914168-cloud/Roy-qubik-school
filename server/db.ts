import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
const uploadsDir = path.resolve(process.cwd(), 'uploads');

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

export const DB_PATH = path.join(dataDir, 'school_portal.db');
export const UPLOADS_DIR = uploadsDir;

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase(): void {

  db.exec(`

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      school_name TEXT NOT NULL,
      school_sub TEXT NOT NULL,
      affiliation_badge TEXT NOT NULL,
      session_year TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      hero_badge TEXT NOT NULL,
      hero_title TEXT NOT NULL,
      hero_subtitle TEXT NOT NULL,
      hero_bg TEXT NOT NULL,
      school_banner_url TEXT NOT NULL,
      footer_logo_url TEXT NOT NULL,
      about_heading TEXT NOT NULL,
      about_subheading TEXT NOT NULL,
      about_para1 TEXT NOT NULL,
      about_para2 TEXT NOT NULL,
      about_image_url TEXT NOT NULL,
      announcement TEXT NOT NULL,
      notice_ticker TEXT NOT NULL,
      bottom_ticker TEXT NOT NULL,
      footer_school_name TEXT NOT NULL,
      footer_about TEXT NOT NULL,
      footer_address TEXT NOT NULL,
      footer_phone TEXT NOT NULL,
      footer_email TEXT NOT NULL,
      footer_copyright TEXT NOT NULL,
      facebook_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      youtube_url TEXT NOT NULL DEFAULT '',
      schedules_json TEXT NOT NULL DEFAULT '[]',
      visitor_count INTEGER NOT NULL DEFAULT 1420
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      login_id TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (
        role IN (
          'admin',
          'principal',
          'chairman',
          'exam_controller',
          'teacher',
          'student'
        )
      ),
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      force_password_change INTEGER NOT NULL DEFAULT 0,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      employee_id TEXT NOT NULL DEFAULT '',
      designation TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_name TEXT NOT NULL,
      section_name TEXT NOT NULL DEFAULT 'A',
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(class_name, section_name)
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_code TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_no TEXT NOT NULL UNIQUE,
      user_id INTEGER
        REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      class_id INTEGER
        REFERENCES classes(id) ON DELETE SET NULL,
      section_name TEXT NOT NULL DEFAULT 'A',
      roll_no TEXT NOT NULL DEFAULT '',
      guardian_name TEXT NOT NULL DEFAULT '',
      guardian_phone TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT 'Male',
      dob TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      photo_path TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admission_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_ref_no TEXT NOT NULL UNIQUE,
      admission_no TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Submitted',
      review_remarks TEXT NOT NULL DEFAULT '',
      academic_session TEXT NOT NULL,
      applying_class_id INTEGER
        REFERENCES classes(id) ON DELETE SET NULL,
      section_name TEXT NOT NULL DEFAULT 'A',
      student_full_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      gender TEXT NOT NULL,
      blood_group TEXT NOT NULL DEFAULT '',
      religion TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      nationality TEXT NOT NULL DEFAULT 'Indian',
      aadhaar_number TEXT NOT NULL DEFAULT '',
      admission_date TEXT NOT NULL DEFAULT '',
      previous_school_name TEXT NOT NULL DEFAULT '',
      previous_class TEXT NOT NULL DEFAULT '',
      previous_board TEXT NOT NULL DEFAULT '',
      previous_result TEXT NOT NULL DEFAULT '',
      father_name TEXT NOT NULL DEFAULT '',
      father_mobile TEXT NOT NULL DEFAULT '',
      father_occupation TEXT NOT NULL DEFAULT '',
      mother_name TEXT NOT NULL DEFAULT '',
      mother_mobile TEXT NOT NULL DEFAULT '',
      mother_occupation TEXT NOT NULL DEFAULT '',
      guardian_name TEXT NOT NULL DEFAULT '',
      guardian_relationship TEXT NOT NULL DEFAULT '',
      parent_email TEXT NOT NULL DEFAULT '',
      curr_address_json TEXT NOT NULL DEFAULT '{}',
      perm_address_json TEXT NOT NULL DEFAULT '{}',
      same_as_permanent INTEGER NOT NULL DEFAULT 0,
      docs_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      notice_date TEXT NOT NULL,
      is_important INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      is_emergency INTEGER NOT NULL DEFAULT 0,
      pdf_path TEXT NOT NULL DEFAULT '',
      image_path TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'Principal',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submitted_by TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      remarks TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL
        REFERENCES subjects(id) ON DELETE CASCADE,
      timetable_slot TEXT NOT NULL,
      is_class_teacher INTEGER NOT NULL DEFAULT 0,
      section_name TEXT NOT NULL DEFAULT 'A',
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS school_timetables (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS substitute_timetables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sub_date TEXT NOT NULL UNIQUE,
      day_name TEXT NOT NULL DEFAULT '',
      prepared_by TEXT NOT NULL DEFAULT 'Principal Office',
      note TEXT NOT NULL DEFAULT '',
      emails TEXT NOT NULL DEFAULT '',
      periods_json TEXT NOT NULL DEFAULT '[]',
      signature_data TEXT NOT NULL DEFAULT '',
      seal_data TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      att_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (
        status IN ('Present', 'Absent', 'Late')
      ),
      marked_by INTEGER
        REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(student_id, att_date)
    );

    -- NEW: ATTENDANCE HOLIDAY MANAGEMENT

    CREATE TABLE IF NOT EXISTS attendance_holidays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      holiday_date TEXT NOT NULL,
      holiday_name TEXT NOT NULL,
      created_by INTEGER
        REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(class_id, holiday_date)
    );

    CREATE INDEX IF NOT EXISTS idx_attendance_class_date
      ON attendance(class_id, att_date);

    CREATE INDEX IF NOT EXISTS idx_attendance_student_date
      ON attendance(student_id, att_date);

    CREATE INDEX IF NOT EXISTS idx_attendance_holidays_class_date
      ON attendance_holidays(class_id, holiday_date);

    CREATE TABLE IF NOT EXISTS discipline_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      incident_date TEXT NOT NULL,
      category TEXT NOT NULL,
      action_taken TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'Principal',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homeworks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL
        REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homework_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      homework_id INTEGER NOT NULL
        REFERENCES homeworks(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      answer_text TEXT NOT NULL,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(homework_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS study_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL
        REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      resource_link_or_note TEXT NOT NULL,
      attachment_path TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_name TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS fee_structures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_session TEXT NOT NULL,
      class_name TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT 'All',
      effective_date TEXT NOT NULL,
      billing_months INTEGER NOT NULL DEFAULT 12,
      status TEXT NOT NULL DEFAULT 'Active',
      due_day TEXT NOT NULL DEFAULT '10',
      late_fee REAL NOT NULL DEFAULT 0,
      payment_frequency TEXT NOT NULL DEFAULT 'Monthly',
      remarks TEXT NOT NULL DEFAULT '',
      fees_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS student_fees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_no TEXT NOT NULL UNIQUE,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      academic_session TEXT NOT NULL,
      title TEXT NOT NULL,
      total_fee REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      receipt_no TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fee_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_fee_id INTEGER NOT NULL
        REFERENCES student_fees(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      academic_session TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      transaction_reference TEXT NOT NULL DEFAULT '',
      receipt_no TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fee_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_fee_id INTEGER NOT NULL
        REFERENCES student_fees(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      adjustment_type TEXT NOT NULL CHECK (
        adjustment_type IN ('Concession', 'Fine')
      ),
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      effective_date TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_name TEXT NOT NULL,
      class_id INTEGER NOT NULL
        REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL
        REFERENCES subjects(id) ON DELETE CASCADE,
      duration_mins INTEGER NOT NULL DEFAULT 30,
      total_marks REAL NOT NULL DEFAULT 100,
      passing_marks REAL NOT NULL DEFAULT 35,
      exam_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '09:00',
      instructions TEXT NOT NULL DEFAULT
        'Read all instructions carefully before beginning.',
      status TEXT NOT NULL DEFAULT 'Draft' CHECK (
        status IN ('Draft', 'Published')
      ),
      results_published INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER
        REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exam_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL
        REFERENCES exams(id) ON DELETE CASCADE,
      q_type TEXT NOT NULL CHECK (
        q_type IN ('MCQ', 'QA')
      ),
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL DEFAULT '',
      option_b TEXT NOT NULL DEFAULT '',
      option_c TEXT NOT NULL DEFAULT '',
      option_d TEXT NOT NULL DEFAULT '',
      correct_answer TEXT NOT NULL DEFAULT '',
      model_answer TEXT NOT NULL DEFAULT '',
      marks REAL NOT NULL DEFAULT 1,
      negative_marks REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL
        REFERENCES exams(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL
        REFERENCES students(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      submitted_at TEXT NOT NULL DEFAULT '',
      is_submitted INTEGER NOT NULL DEFAULT 0,
      eval_status TEXT NOT NULL DEFAULT 'In Progress',
      mcq_score REAL NOT NULL DEFAULT 0,
      descriptive_score REAL NOT NULL DEFAULT 0,
      total_score REAL NOT NULL DEFAULT 0,
      percentage REAL NOT NULL DEFAULT 0,
      grade TEXT NOT NULL DEFAULT '-',
      pass_status TEXT NOT NULL DEFAULT 'Pending',
      UNIQUE(exam_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS exam_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL
        REFERENCES exam_attempts(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL
        REFERENCES exam_questions(id) ON DELETE CASCADE,
      student_response TEXT NOT NULL DEFAULT '',
      marks_awarded REAL NOT NULL DEFAULT 0,
      UNIQUE(attempt_id, question_id)
    );

  `);

  initExaminationSchema();
  seedReferenceData();

}

// DEFAULT SCHOOL DATA

function seedReferenceData(): void {

  const siteExists = db.prepare(
    'SELECT id FROM site_settings WHERE id = 1'
  ).get();

  if (!siteExists) {

    db.prepare(`

      INSERT INTO site_settings (

        id,
        school_name,
        school_sub,
        affiliation_badge,
        session_year,

        phone,
        email,
        address,

        hero_badge,
        hero_title,
        hero_subtitle,
        hero_bg,

        school_banner_url,
        footer_logo_url,

        about_heading,
        about_subheading,
        about_para1,
        about_para2,
        about_image_url,

        announcement,
        notice_ticker,
        bottom_ticker,

        footer_school_name,
        footer_about,
        footer_address,
        footer_phone,
        footer_email,
        footer_copyright,

        facebook_url,
        instagram_url,
        youtube_url,
        schedules_json,
        visitor_count

      ) VALUES (

        1, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        '', '', '', '[]', 1420

      )

    `).run(

      'Apex Academy Senior Secondary School',

      'Nurturing Excellence, Character & Future Leaders',

      'CBSE Affiliated • ISO 9001:2015 Certified',

      'Academic Session 2026–2027',

      '+91 98110 45290',

      'admissions@apexacademy.edu',

      'Sector 18, Knowledge Park, New Delhi - 110075',

      'Admissions Open 2026–27',

      'Empowering Young Minds for Tomorrow',

      'An integrated learning ecosystem blending rigorous CBSE academics, modern science laboratories, structured sports, and transparent digital governance.',

      '/src/assets/images/school_campus_hero_1796797342517.jpg',

      '/src/assets/images/school_crest_emblem_1796797341632.jpg',

      '/src/assets/images/school_crest_emblem_1796797341632.jpg',

      'About Apex Academy',

      'A Legacy of Academic Distinction & Holistic Development',

      'Established with a vision to foster curiosity and ethical leadership, Apex Academy pairs small-group mentorship with interactive smart classrooms and hands-on STEM discovery.',

      'Our unified digital portal keeps parents, faculty, examiners, and leadership seamlessly connected across attendance, fee ledgers, timetables, and evaluations.',

      '/src/assets/images/school_classroom_learning_1796797342489.jpg',

      'Admissions for Academic Session 2026–2027 are open from Nursery to Class XII.',

      'Annual Academic Calendar 2026–27 published • Online Examination & Fee Portal active • Submit new admission applications online.',

      'Portal Support Hours: Monday to Saturday, 08:30 AM – 03:30 PM • Helpline: +91 98110 45290',

      'Apex Academy Senior Secondary School',

      'Committed to foundational literacy, scientific inquiry, and value-based education from Nursery through Senior Secondary.',

      'Sector 18, Knowledge Park, New Delhi - 110075',

      '+91 98110 45290',

      'info@apexacademy.edu',

      '© 2026 Apex Academy Senior Secondary School. All rights reserved.'

    );

  }

  // DEFAULT CLASSES

  const classCountRow = db.prepare(
    'SELECT COUNT(*) AS cnt FROM classes'
  ).get() as { cnt: number };

  if (classCountRow.cnt === 0) {

    const defaultClasses = [

      'Nursery',
      'LKG',
      'UKG',
      'Class 1',
      'Class 2',
      'Class 3',
      'Class 4',
      'Class 5',
      'Class 6',
      'Class 7',
      'Class 8',
      'Class 9',
      'Class 10',
      'Class 11',
      'Class 12'

    ];

    const insertClass = db.prepare(`

      INSERT INTO classes (
        class_name,
        section_name,
        sort_order
      )

      VALUES (?, ?, ?)

    `);

    defaultClasses.forEach((clsName, idx) => {

      insertClass.run(
        clsName,
        'A',
        idx + 1
      );

    });

    // DEFAULT SUBJECTS

    const classesRows = db.prepare(`

      SELECT id, class_name
      FROM classes
      ORDER BY sort_order ASC

    `).all() as {
      id: number;
      class_name: string;
    }[];

    const insertSubj = db.prepare(`

      INSERT INTO subjects (
        subject_code,
        subject_name,
        class_id
      )

      VALUES (?, ?, ?)

    `);

    for (const c of classesRows) {

      const codePrefix = c.class_name
        .replace(/[^A-Za-z0-9]/g, '')
        .toUpperCase()
        .slice(0, 4);

      insertSubj.run(
        `${codePrefix}-ENG`,
        'English',
        c.id
      );

      insertSubj.run(
        `${codePrefix}-MAT`,
        'Mathematics',
        c.id
      );

      if (
        ['Nursery', 'LKG', 'UKG']
          .includes(c.class_name)
      ) {

        insertSubj.run(
          `${codePrefix}-EVS`,
          'Activity & Rhymes',
          c.id
        );

      } else {

        insertSubj.run(
          `${codePrefix}-SCI`,
          'Science',
          c.id
        );

        insertSubj.run(
          `${codePrefix}-SST`,
          'Social Studies',
          c.id
        );

        insertSubj.run(
          `${codePrefix}-CSC`,
          'Computer Science',
          c.id
        );

      }

    }

  }

  // DEFAULT ACADEMIC SESSION

  const sessionCountRow = db.prepare(

    'SELECT COUNT(*) AS cnt FROM academic_sessions'

  ).get() as { cnt: number };

  if (sessionCountRow.cnt === 0) {

    db.prepare(`

      INSERT INTO academic_sessions (

        session_name,
        start_date,
        end_date,
        status

      )

      VALUES (

        '2026-2027',
        '2026-04-01',
        '2027-03-31',
        'Active'

      )

    `).run();

  }

  // DEFAULT SCHOOL NOTICE

  const noticeCountRow = db.prepare(

    'SELECT COUNT(*) AS cnt FROM notices'

  ).get() as { cnt: number };

  if (noticeCountRow.cnt === 0) {

    const today = new Date()
      .toISOString()
      .slice(0, 10);

    db.prepare(`

      INSERT INTO notices (

        title,
        description,
        notice_date,
        is_important,
        is_published,
        is_emergency,
        created_by

      )

      VALUES (

        ?, ?, ?, 1, 1, 0, 'Principal Office'

      )

    `).run(

      'Admissions Open for Academic Session 2026–2027',

      'Applications are invited for Nursery through Class XII. Parents can complete the digital admission application online and print their reference slip immediately.',

      today

    );

  }

  // DEFAULT SCHOOL TIMETABLE

  const timetableExists = db.prepare(

    'SELECT id FROM school_timetables WHERE id = 1'

  ).get();

  if (!timetableExists) {

    const defaultTimetable = {

      schoolName: 'Apex Academy Senior Secondary School',

      session: '2026–2027',

      days: [

        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday'

      ],

      slots: [

        {
          label: 'Period 1',
          time: '08:00 - 08:40',
          type: 'period'
        },

        {
          label: 'Period 2',
          time: '08:40 - 09:20',
          type: 'period'
        },

        {
          label: 'Period 3',
          time: '09:20 - 10:00',
          type: 'period'
        },

        {
          label: 'Period 4',
          time: '10:00 - 10:40',
          type: 'period'
        },

        {
          label: 'Lunch Break',
          time: '10:40 - 11:10',
          type: 'break'
        },

        {
          label: 'Period 5',
          time: '11:10 - 11:50',
          type: 'period'
        },

        {
          label: 'Period 6',
          time: '11:50 - 12:30',
          type: 'period'
        },

        {
          label: 'Period 7',
          time: '12:30 - 01:10',
          type: 'period'
        }

      ],

      schedule: {}

    };

    db.prepare(`

      INSERT INTO school_timetables (
        id,
        config_json
      )

      VALUES (1, ?)

    `).run(

      JSON.stringify(defaultTimetable)

    );

  }

}

// CSV EXPORT SECURITY

export function sanitizeCsvCell(val: unknown): string {

  const str = String(val ?? '')
    .replace(/\r?\n/g, ' ');

  const safe = /^[=+\-@\t\r]/.test(str)
    ? `'${str}`
    : str;

  if (
    safe.includes(',') ||
    safe.includes('"') ||
    safe.includes('\n')
  ) {

    return `"${safe.replace(/"/g, '""')}"`;

  }

  return safe;

}

// Additive examination schema. No existing tables are dropped.
export function initExaminationSchema(): void {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`

CREATE TABLE IF NOT EXISTS offline_examinations (
 id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES academic_sessions(id), exam_name TEXT NOT NULL, exam_type TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL, admit_card_date TEXT NOT NULL DEFAULT '', theory_deadline TEXT NOT NULL DEFAULT '', practical_deadline TEXT NOT NULL DEFAULT '', result_date TEXT NOT NULL DEFAULT '', instructions TEXT NOT NULL DEFAULT '', annual_promotion INTEGER NOT NULL DEFAULT 0 CHECK(annual_promotion IN (0,1)), status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft','Published','Active','Closed','Archived')), schedule_published INTEGER NOT NULL DEFAULT 0 CHECK(schedule_published IN (0,1)), created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(start_date<=end_date), UNIQUE(session_id,exam_name));
CREATE TABLE IF NOT EXISTS offline_exam_classes (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL REFERENCES offline_examinations(id) ON DELETE CASCADE, class_id INTEGER NOT NULL, class_name TEXT NOT NULL, section_name TEXT NOT NULL, UNIQUE(exam_id,class_id));
CREATE TABLE IF NOT EXISTS offline_exam_subjects (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, subject_name TEXT NOT NULL, subject_code TEXT NOT NULL DEFAULT '', theory_max REAL NOT NULL DEFAULT 0, theory_pass REAL NOT NULL DEFAULT 0, practical_max REAL NOT NULL DEFAULT 0, practical_pass REAL NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, CHECK(theory_max>=0 AND theory_pass BETWEEN 0 AND theory_max AND practical_max>=0 AND practical_pass BETWEEN 0 AND practical_max), UNIQUE(exam_id,class_id,subject_id), FOREIGN KEY(exam_id,class_id) REFERENCES offline_exam_classes(exam_id,class_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS offline_exam_students (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, student_id INTEGER NOT NULL REFERENCES students(id), class_id INTEGER NOT NULL, admission_no TEXT NOT NULL, full_name TEXT NOT NULL, father_name TEXT NOT NULL DEFAULT '', mother_name TEXT NOT NULL DEFAULT '', class_name TEXT NOT NULL, section_name TEXT NOT NULL, roll_no TEXT NOT NULL DEFAULT '', dob TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL DEFAULT '', photo_path TEXT NOT NULL DEFAULT '', signature_path TEXT NOT NULL DEFAULT '', exam_centre TEXT NOT NULL DEFAULT '', room TEXT NOT NULL DEFAULT '', registration_no TEXT NOT NULL DEFAULT '', eligibility TEXT NOT NULL DEFAULT 'Eligible' CHECK(eligibility IN ('Eligible','Pending','Ineligible')), remarks TEXT NOT NULL DEFAULT '', UNIQUE(exam_id,student_id), UNIQUE(exam_id,class_id,student_id), FOREIGN KEY(exam_id,class_id) REFERENCES offline_exam_classes(exam_id,class_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS offline_exam_schedules (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, component TEXT NOT NULL CHECK(component IN ('theory','practical')), exam_date TEXT NOT NULL DEFAULT '', start_time TEXT NOT NULL DEFAULT '', end_time TEXT NOT NULL DEFAULT '', reporting_time TEXT NOT NULL DEFAULT '', room TEXT NOT NULL DEFAULT '', max_marks REAL NOT NULL CHECK(max_marks>0), passing_marks REAL NOT NULL CHECK(passing_marks BETWEEN 0 AND max_marks), CHECK(component != 'theory' OR exam_date != ''), CHECK(start_time = '' OR end_time = '' OR start_time < end_time), CHECK(reporting_time = '' OR start_time = '' OR reporting_time <= start_time), UNIQUE(exam_id,class_id,subject_id,component), FOREIGN KEY(exam_id,class_id,subject_id) REFERENCES offline_exam_subjects(exam_id,class_id,subject_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS offline_marks_submissions (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, component TEXT NOT NULL CHECK(component IN ('theory','practical')), status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','returned','approved','locked')), teacher_user_id INTEGER REFERENCES users(id), reviewed_by INTEGER REFERENCES users(id), submitted_at TEXT, reviewed_at TEXT, remarks TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1, UNIQUE(exam_id,class_id,subject_id,component), FOREIGN KEY(exam_id,class_id,subject_id) REFERENCES offline_exam_subjects(exam_id,class_id,subject_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS offline_theory_marks (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, student_id INTEGER NOT NULL, marks REAL CHECK(marks>=0), absent INTEGER NOT NULL DEFAULT 0 CHECK(absent IN (0,1)), updated_by INTEGER REFERENCES users(id), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(absent=0 OR marks IS NULL), UNIQUE(exam_id,class_id,subject_id,student_id), FOREIGN KEY(exam_id,class_id,subject_id) REFERENCES offline_exam_subjects(exam_id,class_id,subject_id) ON DELETE CASCADE, FOREIGN KEY(exam_id,class_id,student_id) REFERENCES offline_exam_students(exam_id,class_id,student_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS offline_practical_marks (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, student_id INTEGER NOT NULL, marks REAL CHECK(marks>=0), absent INTEGER NOT NULL DEFAULT 0 CHECK(absent IN (0,1)), updated_by INTEGER REFERENCES users(id), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(absent=0 OR marks IS NULL), UNIQUE(exam_id,class_id,subject_id,student_id), FOREIGN KEY(exam_id,class_id,subject_id) REFERENCES offline_exam_subjects(exam_id,class_id,subject_id) ON DELETE CASCADE, FOREIGN KEY(exam_id,class_id,student_id) REFERENCES offline_exam_students(exam_id,class_id,student_id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS exam_pdf_settings (
 id INTEGER PRIMARY KEY, exam_id INTEGER UNIQUE REFERENCES offline_examinations(id), school_name TEXT NOT NULL DEFAULT '', school_address TEXT NOT NULL DEFAULT '', school_information TEXT NOT NULL DEFAULT '', affiliation_no TEXT NOT NULL DEFAULT '', udise_code TEXT NOT NULL DEFAULT '', logo_url TEXT NOT NULL DEFAULT '', school_building_url TEXT NOT NULL DEFAULT '', instructions TEXT NOT NULL DEFAULT '', issue_date TEXT NOT NULL DEFAULT '', footer TEXT NOT NULL DEFAULT '', updated_by INTEGER REFERENCES users(id), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pdf_default ON exam_pdf_settings((1)) WHERE exam_id IS NULL;
CREATE TABLE IF NOT EXISTS exam_signature_assets (
 id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('exam_controller','principal','school_seal','teacher')), owner_user_id INTEGER REFERENCES users(id), file_path TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), reason TEXT NOT NULL, updated_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS idx_signature_active ON exam_signature_assets(kind,coalesce(owner_user_id,0)) WHERE active=1;
CREATE TABLE IF NOT EXISTS exam_grade_schemes (
 id INTEGER PRIMARY KEY, exam_id INTEGER REFERENCES offline_examinations(id), minimum_percentage REAL NOT NULL CHECK(minimum_percentage BETWEEN 0 AND 100), grade TEXT NOT NULL, UNIQUE(exam_id,minimum_percentage));
CREATE UNIQUE INDEX IF NOT EXISTS idx_grade_default ON exam_grade_schemes(minimum_percentage) WHERE exam_id IS NULL;
CREATE TABLE IF NOT EXISTS exam_division_schemes (
 id INTEGER PRIMARY KEY, exam_id INTEGER REFERENCES offline_examinations(id), minimum_percentage REAL NOT NULL CHECK(minimum_percentage BETWEEN 0 AND 100), division TEXT NOT NULL, UNIQUE(exam_id,minimum_percentage));
CREATE UNIQUE INDEX IF NOT EXISTS idx_division_default ON exam_division_schemes(minimum_percentage) WHERE exam_id IS NULL;
CREATE TABLE IF NOT EXISTS exam_admit_card_settings (exam_id INTEGER PRIMARY KEY REFERENCES offline_examinations(id), instructions TEXT NOT NULL DEFAULT '', issue_date TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS offline_exam_results (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, student_id INTEGER NOT NULL, total_max REAL NOT NULL DEFAULT 0 CHECK(total_max>=0), total_obtained REAL CHECK(total_obtained BETWEEN 0 AND total_max), percentage REAL CHECK(percentage BETWEEN 0 AND 100), grade TEXT NOT NULL DEFAULT '', division TEXT NOT NULL DEFAULT '', rank INTEGER, result_status TEXT NOT NULL DEFAULT 'Pending' CHECK(result_status IN ('Pass','Fail','Pending')), approved INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, subjects_json TEXT NOT NULL DEFAULT '[]', grading_snapshot_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(published=0 OR (approved=1 AND result_status!='Pending')), UNIQUE(exam_id,student_id), FOREIGN KEY(exam_id,student_id) REFERENCES offline_exam_students(exam_id,student_id));
CREATE TABLE IF NOT EXISTS exam_result_publications (id INTEGER PRIMARY KEY, result_id INTEGER NOT NULL REFERENCES offline_exam_results(id), action TEXT NOT NULL, actor_user_id INTEGER REFERENCES users(id), reason TEXT NOT NULL DEFAULT '', snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS exam_admit_cards (id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, student_id INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)), issue_date TEXT NOT NULL DEFAULT '', snapshot_json TEXT NOT NULL, pdf_path TEXT NOT NULL DEFAULT '', created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(exam_id,student_id,version), FOREIGN KEY(exam_id,student_id) REFERENCES offline_exam_students(exam_id,student_id));
CREATE TABLE IF NOT EXISTS exam_marksheets (id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, student_id INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)), issue_date TEXT NOT NULL DEFAULT '', snapshot_json TEXT NOT NULL, pdf_path TEXT NOT NULL DEFAULT '', created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(exam_id,student_id,version), FOREIGN KEY(exam_id,student_id) REFERENCES offline_exam_students(exam_id,student_id));
CREATE TABLE IF NOT EXISTS exam_marksheet_versions (id INTEGER PRIMARY KEY, marksheet_id INTEGER NOT NULL REFERENCES exam_marksheets(id), action TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', snapshot_json TEXT NOT NULL, actor_user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS student_session_history (id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES academic_sessions(id), student_id INTEGER NOT NULL REFERENCES students(id), class_id INTEGER, class_name TEXT NOT NULL, section_name TEXT NOT NULL, roll_no TEXT NOT NULL DEFAULT '', snapshot_json TEXT NOT NULL DEFAULT '{}', UNIQUE(session_id,student_id));
CREATE TABLE IF NOT EXISTS student_promotion_records (id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL REFERENCES offline_examinations(id), student_id INTEGER NOT NULL REFERENCES students(id), from_session_id INTEGER NOT NULL REFERENCES academic_sessions(id), to_session_id INTEGER NOT NULL REFERENCES academic_sessions(id), from_class_id INTEGER NOT NULL, to_class_id INTEGER, new_roll_no TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK(status IN ('Promoted','Retained','Pending','Graduated')), outstanding_fees REAL NOT NULL DEFAULT 0 CHECK(outstanding_fees>=0), reason TEXT NOT NULL, actor_user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(from_session_id!=to_session_id), UNIQUE(from_session_id,to_session_id,student_id));
CREATE TABLE IF NOT EXISTS session_teacher_assignments (id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES academic_sessions(id), original_assignment_id INTEGER NOT NULL, teacher_user_id INTEGER, teacher_name TEXT NOT NULL, class_id INTEGER, class_name TEXT NOT NULL, subject_id INTEGER, subject_name TEXT NOT NULL, timetable_slot TEXT NOT NULL, section_name TEXT NOT NULL DEFAULT '', is_class_teacher INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', UNIQUE(session_id,original_assignment_id));
CREATE TABLE IF NOT EXISTS session_transition_logs (id INTEGER PRIMARY KEY, from_session_id INTEGER NOT NULL REFERENCES academic_sessions(id), to_session_id INTEGER NOT NULL REFERENCES academic_sessions(id), status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open','Completed','Cancelled')), backup_path TEXT NOT NULL DEFAULT '', backup_verified INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL, actor_user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT, CHECK(from_session_id!=to_session_id), UNIQUE(from_session_id,to_session_id));
CREATE TABLE IF NOT EXISTS session_archive_records (id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES academic_sessions(id), record_type TEXT NOT NULL, source_id TEXT NOT NULL, student_id INTEGER, class_id INTEGER, snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(session_id,record_type,source_id));
CREATE TABLE IF NOT EXISTS session_fee_carry_forward (id INTEGER PRIMARY KEY, target_session_id INTEGER NOT NULL REFERENCES academic_sessions(id), student_fee_id INTEGER NOT NULL REFERENCES student_fees(id), outstanding_at_transition REAL NOT NULL CHECK(outstanding_at_transition>=0), UNIQUE(target_session_id,student_fee_id));
CREATE TABLE IF NOT EXISTS exam_audit_logs (id INTEGER PRIMARY KEY, exam_id INTEGER REFERENCES offline_examinations(id) ON DELETE SET NULL, actor_user_id INTEGER REFERENCES users(id), action TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', entity_type TEXT NOT NULL DEFAULT '', entity_id INTEGER, before_json TEXT NOT NULL DEFAULT '{}', after_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_offline_exam_session ON offline_examinations(session_id,status);
CREATE INDEX IF NOT EXISTS idx_exam_student_lookup ON offline_exam_students(student_id,exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_audit ON exam_audit_logs(exam_id,created_at);
CREATE INDEX IF NOT EXISTS idx_session_archive ON session_archive_records(session_id,record_type,class_id);

    `);

    // Upgrade the existing schedule table inside the schema transaction.
    const scheduleSchema = db.prepare(
      "SELECT sql FROM sqlite_master WHERE type='table' AND name='offline_exam_schedules'"
    ).get() as { sql: string } | undefined;
    if (scheduleSchema && /CHECK\s*\(\s*start_time\s*<\s*end_time\s*\)/i.test(scheduleSchema.sql)) {
      db.exec(`
        CREATE TABLE offline_exam_schedules_new (
 id INTEGER PRIMARY KEY, exam_id INTEGER NOT NULL, class_id INTEGER NOT NULL, subject_id INTEGER NOT NULL, component TEXT NOT NULL CHECK(component IN ('theory','practical')), exam_date TEXT NOT NULL DEFAULT '', start_time TEXT NOT NULL DEFAULT '', end_time TEXT NOT NULL DEFAULT '', reporting_time TEXT NOT NULL DEFAULT '', room TEXT NOT NULL DEFAULT '', max_marks REAL NOT NULL CHECK(max_marks>0), passing_marks REAL NOT NULL CHECK(passing_marks BETWEEN 0 AND max_marks), CHECK(component != 'theory' OR exam_date != ''), CHECK(start_time = '' OR end_time = '' OR start_time < end_time), CHECK(reporting_time = '' OR start_time = '' OR reporting_time <= start_time), UNIQUE(exam_id,class_id,subject_id,component), FOREIGN KEY(exam_id,class_id,subject_id) REFERENCES offline_exam_subjects(exam_id,class_id,subject_id) ON DELETE CASCADE);
        INSERT INTO offline_exam_schedules_new (id, exam_id, class_id, subject_id, component, exam_date, start_time, end_time, reporting_time, room, max_marks, passing_marks)
          SELECT id, exam_id, class_id, subject_id, component, exam_date, start_time, end_time, reporting_time, room, max_marks, passing_marks FROM offline_exam_schedules;
        DROP TABLE offline_exam_schedules;
        ALTER TABLE offline_exam_schedules_new RENAME TO offline_exam_schedules;
      `);
      if (db.prepare('PRAGMA foreign_key_check(offline_exam_schedules)').all().length) {
        throw new Error('Schedule migration failed foreign key validation.');
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}