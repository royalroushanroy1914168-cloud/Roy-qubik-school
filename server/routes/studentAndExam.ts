import express from 'express';
import fs from 'node:fs';
import { resolvePrivateExamFile } from '../upload.ts';
import { db } from '../db.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = express.Router();

function computeGrade(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 35) return 'D';
  return 'F';
}

// =====================================
// EXAM CONTROLLER ROUTES
// =====================================
router.get('/exam-controller/overview', requireAuth, requireRole('exam_controller', 'admin'), (_req, res) => {
  const classes = db.prepare('SELECT * FROM classes ORDER BY sort_order ASC').all();
  const subjects = db.prepare(`
    SELECT s.*, c.class_name FROM subjects s JOIN classes c ON c.id = s.class_id ORDER BY c.sort_order ASC, s.subject_name ASC
  `).all();
  const exams = db.prepare(`
    SELECT e.*, c.class_name, s.subject_name,
           (SELECT COUNT(*) FROM exam_questions q WHERE q.exam_id = e.id) AS question_count,
           (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.exam_id = e.id AND ea.is_submitted = 1) AS attempt_count,
           (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.exam_id = e.id AND ea.is_submitted = 1 AND ea.eval_status = 'Pending Evaluation') AS pending_eval_count
    FROM exams e
    JOIN classes c ON c.id = e.class_id
    JOIN subjects s ON s.id = e.subject_id
    ORDER BY e.id DESC
  `).all();

  res.json({ classes, subjects, exams });
});

router.post('/exam-controller/exams', requireAuth, requireRole('exam_controller', 'admin'), (req: AuthenticatedRequest, res) => {
  const examName = String(req.body?.exam_name || '').trim();
  const classId = Number(req.body?.class_id || 0);
  const subjectId = Number(req.body?.subject_id || 0);
  const durationMins = Number(req.body?.duration_mins || 30);
  const totalMarks = Number(req.body?.total_marks || 100);
  const passingMarks = Number(req.body?.passing_marks || 35);
  const examDate = String(req.body?.exam_date || new Date().toISOString().slice(0, 10)).trim();
  const startTime = String(req.body?.start_time || '09:00').trim();
  const instructions = String(req.body?.instructions || 'Answer all questions carefully.').trim();

  if (!examName || !classId || !subjectId) {
    res.status(400).json({ error: 'Exam name, class, and subject are required.' });
    return;
  }

  const info = db.prepare(`
    INSERT INTO exams (exam_name, class_id, subject_id, duration_mins, total_marks, passing_marks, exam_date, start_time, instructions, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft', ?)
  `).run(examName, classId, subjectId, durationMins, totalMarks, passingMarks, examDate, startTime, instructions, req.authUser!.userId);

  res.status(201).json({ id: info.lastInsertRowid, message: `Exam "${examName}" created in Draft mode.` });
});

router.put('/exam-controller/exams/:id', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM exams WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Exam not found.' });
    return;
  }

  const nextStatus = req.body?.status ? String(req.body.status) : String(existing.status);
  const nextResultsPub =
    req.body?.results_published !== undefined ? (req.body.results_published ? 1 : 0) : Number(existing.results_published);

  db.prepare('UPDATE exams SET status = ?, results_published = ? WHERE id = ?').run(nextStatus, nextResultsPub, id);
  res.json({ message: 'Exam status updated.' });
});

router.delete('/exam-controller/exams/:id', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  db.prepare('DELETE FROM exams WHERE id = ?').run(Number(req.params.id));
  res.json({ message: 'Exam deleted.' });
});

router.get('/exam-controller/exams/:id/questions', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  const examId = Number(req.params.id);
  const exam = db.prepare(`
    SELECT e.*, c.class_name, s.subject_name
    FROM exams e JOIN classes c ON c.id = e.class_id JOIN subjects s ON s.id = e.subject_id
    WHERE e.id = ?
  `).get(examId);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found.' });
    return;
  }
  const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY id ASC').all(examId);
  res.json({ exam, questions });
});

router.post('/exam-controller/exams/:id/questions', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  const examId = Number(req.params.id);
  const qType = String(req.body?.q_type || 'MCQ').trim();
  const questionText = String(req.body?.question_text || '').trim();
  const marks = Number(req.body?.marks || 1);
  const negativeMarks = Number(req.body?.negative_marks || 0);

  if (!['MCQ', 'QA'].includes(qType) || !questionText || marks <= 0) {
    res.status(400).json({ error: 'Valid question type, question text, and marks are required.' });
    return;
  }

  const info = db.prepare(`
    INSERT INTO exam_questions (
      exam_id, q_type, question_text, option_a, option_b, option_c, option_d,
      correct_answer, model_answer, marks, negative_marks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    examId,
    qType,
    questionText,
    String(req.body?.option_a || '').trim(),
    String(req.body?.option_b || '').trim(),
    String(req.body?.option_c || '').trim(),
    String(req.body?.option_d || '').trim(),
    String(req.body?.correct_answer || '').trim().toUpperCase(),
    String(req.body?.model_answer || '').trim(),
    marks,
    negativeMarks
  );

  res.status(201).json({ id: info.lastInsertRowid, message: 'Question added to exam.' });
});

router.delete('/exam-controller/questions/:qid', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  db.prepare('DELETE FROM exam_questions WHERE id = ?').run(Number(req.params.qid));
  res.json({ message: 'Question removed.' });
});

router.get('/exam-controller/exams/:id/attempts', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  const examId = Number(req.params.id);
  const attempts = db.prepare(`
    SELECT ea.*, st.admission_no, st.full_name AS student_name
    FROM exam_attempts ea
    JOIN students st ON st.id = ea.student_id
    WHERE ea.exam_id = ? AND ea.is_submitted = 1
    ORDER BY ea.id DESC
  `).all(examId) as Record<string, unknown>[];

  const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY id ASC').all(examId);

  const enriched = attempts.map((att) => {
    const responses = db.prepare('SELECT * FROM exam_responses WHERE attempt_id = ?').all(Number(att.id));
    return { ...att, responses };
  });

  res.json({ attempts: enriched, questions });
});

router.post('/exam-controller/attempts/:attemptId/grade', requireAuth, requireRole('exam_controller', 'admin'), (req, res) => {
  const attemptId = Number(req.params.attemptId);
  const scores = (req.body?.scores || {}) as Record<string, number>;

  const attempt = db.prepare(`
    SELECT ea.*, e.total_marks, e.passing_marks
    FROM exam_attempts ea JOIN exams e ON e.id = ea.exam_id
    WHERE ea.id = ?
  `).get(attemptId) as Record<string, unknown> | undefined;

  if (!attempt) {
    res.status(404).json({ error: 'Exam attempt not found.' });
    return;
  }

  const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ?').all(Number(attempt.exam_id)) as Record<
    string,
    unknown
  >[];
  const updateResp = db.prepare('UPDATE exam_responses SET marks_awarded = ? WHERE attempt_id = ? AND question_id = ?');

  let qaScore = 0;
  for (const q of questions) {
    if (q.q_type === 'QA') {
      const qid = String(q.id);
      const awarded = Math.min(Number(q.marks), Math.max(0, Number(scores[qid] ?? 0)));
      qaScore += awarded;
      updateResp.run(awarded, attemptId, Number(q.id));
    }
  }

  const totalScore = Math.max(0, Number(attempt.mcq_score) + qaScore);
  const examTotalMarks = Math.max(1, Number(attempt.total_marks || 100));
  const pct = Number(((totalScore / examTotalMarks) * 100).toFixed(2));
  const grade = computeGrade(pct);
  const passStatus = totalScore >= Number(attempt.passing_marks || 35) ? 'Pass' : 'Fail';

  db.prepare(`
    UPDATE exam_attempts SET
      descriptive_score = ?, total_score = ?, percentage = ?, grade = ?, pass_status = ?, eval_status = 'Evaluated'
    WHERE id = ?
  `).run(qaScore, totalScore, pct, grade, passStatus, attemptId);

  res.json({ message: 'Student submission evaluated and marks finalized.', total_score: totalScore, percentage: pct, grade, pass_status: passStatus });
});

// =====================================
// STUDENT PORTAL ROUTES
// =====================================
function getStudentForUser(userId: number): Record<string, unknown> | undefined {
  return db.prepare(`
    SELECT st.*, c.class_name
    FROM students st
    LEFT JOIN classes c ON c.id = st.class_id
    WHERE st.user_id = ?
    LIMIT 1
  `).get(userId) as Record<string, unknown> | undefined;
}

router.get('/student/dashboard', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not linked to this account.' });
    return;
  }

  const studentId = Number(student.id);
  const classId = Number(student.class_id || 0);

  const attStats = db.prepare(`
    SELECT
      COUNT(*) AS total_days,
      COUNT(CASE WHEN status = 'Present' THEN 1 END) AS present_days,
      COUNT(CASE WHEN status = 'Late' THEN 1 END) AS late_days,
      COUNT(CASE WHEN status = 'Absent' THEN 1 END) AS absent_days
    FROM attendance WHERE student_id = ?
  `).get(studentId) as { total_days: number; present_days: number; late_days: number; absent_days: number };

  const attPct = attStats.total_days > 0 ? Math.round(((attStats.present_days + attStats.late_days) / attStats.total_days) * 100) : 100;

  const exams = db.prepare(`
    SELECT e.*, s.subject_name, c.class_name,
           ea.id AS attempt_id, ea.is_submitted, ea.eval_status, CASE WHEN e.results_published=1 AND ea.eval_status='Evaluated' THEN ea.total_score END AS total_score, CASE WHEN e.results_published=1 AND ea.eval_status='Evaluated' THEN ea.percentage END AS percentage, CASE WHEN e.results_published=1 AND ea.eval_status='Evaluated' THEN ea.grade END AS grade, CASE WHEN e.results_published=1 AND ea.eval_status='Evaluated' THEN ea.pass_status END AS pass_status
    FROM exams e
    JOIN subjects s ON s.id = e.subject_id
    JOIN classes c ON c.id = e.class_id
    LEFT JOIN exam_attempts ea ON ea.exam_id = e.id AND ea.student_id = ?
    WHERE e.class_id = ? AND e.status = 'Published'
    ORDER BY e.exam_date DESC, e.id DESC
  `).all(studentId, classId);

  const homeworks = db.prepare(`
    SELECT h.*, s.subject_name, u.full_name AS teacher_name,
           hs.answer_text AS submitted_answer, hs.submitted_at
    FROM homeworks h
    JOIN subjects s ON s.id = h.subject_id
    JOIN users u ON u.id = h.teacher_user_id
    LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.student_id = ?
    WHERE h.class_id = ?
    ORDER BY h.due_date DESC, h.id DESC
  `).all(studentId, classId);

  const materials = db.prepare(`
    SELECT m.*, s.subject_name, u.full_name AS teacher_name
    FROM study_materials m
    JOIN subjects s ON s.id = m.subject_id
    JOIN users u ON u.id = m.teacher_user_id
    WHERE m.class_id = ?
    ORDER BY m.id DESC
  `).all(classId);

  const fees = db.prepare(`
    SELECT * FROM student_fees WHERE student_id = ? ORDER BY id DESC
  `).all(studentId);

  const payments = db.prepare(`
    SELECT * FROM fee_payments WHERE student_id = ? ORDER BY id DESC
  `).all(studentId);

  res.json({
    student,
    attendance: { ...attStats, percentage: attPct },
    exams,
    homeworks,
    materials,
    fees,
    payments,
  });
});

router.post('/student/exams/:examId/start', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const examId = Number(req.params.examId);
  const exam = db.prepare(`
    SELECT e.*, c.class_name, s.subject_name
    FROM exams e JOIN classes c ON c.id = e.class_id JOIN subjects s ON s.id = e.subject_id
    WHERE e.id = ? AND e.status = 'Published' AND e.class_id = ?
  `).get(examId, Number(student.class_id)) as Record<string, unknown> | undefined;

  if (!exam) {
    res.status(404).json({ error: 'Published exam not found for your class.' });
    return;
  }

  let attempt = db
    .prepare('SELECT * FROM exam_attempts WHERE exam_id = ? AND student_id = ?')
    .get(examId, Number(student.id)) as Record<string, unknown> | undefined;

  if (!attempt) {
    const info = db
      .prepare("INSERT INTO exam_attempts (exam_id, student_id, started_at, eval_status) VALUES (?, ?, datetime('now'), 'In Progress')")
      .run(examId, Number(student.id));
    attempt = db.prepare('SELECT * FROM exam_attempts WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  }

  if (attempt.is_submitted) {
    res.status(400).json({ error: 'You have already submitted this examination.' });
    return;
  }

  // Strip correct_answer & model_answer from student payload
  const questions = db.prepare(`
    SELECT id, exam_id, q_type, question_text, option_a, option_b, option_c, option_d, marks, negative_marks
    FROM exam_questions WHERE exam_id = ? ORDER BY id ASC
  `).all(examId);

  const savedResponses = db.prepare('SELECT question_id, student_response FROM exam_responses WHERE attempt_id = ?').all(Number(attempt.id));

  res.json({ exam, attempt, questions, saved_responses: savedResponses });
});

router.post('/student/exams/:examId/save', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const examId = Number(req.params.examId);
  const attempt = db
    .prepare('SELECT * FROM exam_attempts WHERE exam_id = ? AND student_id = ?')
    .get(examId, Number(student.id)) as Record<string, unknown> | undefined;

  if (!attempt || attempt.is_submitted) {
    res.status(400).json({ error: 'Active exam attempt not found or already submitted.' });
    return;
  }

  const answers = (req.body?.answers || {}) as Record<string, string>;
  const upsert = db.prepare(`
    INSERT INTO exam_responses (attempt_id, question_id, student_response)
    VALUES (?, ?, ?)
    ON CONFLICT(attempt_id, question_id) DO UPDATE SET student_response = excluded.student_response
  `);
  const allowedQuestions = new Set(db.prepare('SELECT id FROM exam_questions WHERE exam_id=?').all(examId).map(q=>String(q.id)));
  if (Object.keys(answers).some(key=>!allowedQuestions.has(key))) { res.status(400).json({error:'Invalid question for this exam.'}); return; }
  for (const [qidStr, ans] of Object.entries(answers)) {
    upsert.run(Number(attempt.id), Number(qidStr), String(ans ?? ''));
  }

  res.json({ saved_at: new Date().toISOString() });
});

router.post('/student/exams/:examId/submit', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const examId = Number(req.params.examId);
  const attempt = db
    .prepare('SELECT * FROM exam_attempts WHERE exam_id = ? AND student_id = ?')
    .get(examId, Number(student.id)) as Record<string, unknown> | undefined;

  if (!attempt || attempt.is_submitted) {
    res.status(400).json({ error: 'Exam attempt already submitted or missing.' });
    return;
  }

  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId) as Record<string, unknown>;
  const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ?').all(examId) as Record<string, unknown>[];
  const answers = (req.body?.answers || {}) as Record<string, string>;

  const upsertResp = db.prepare(`
    INSERT INTO exam_responses (attempt_id, question_id, student_response, marks_awarded)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(attempt_id, question_id) DO UPDATE SET student_response = excluded.student_response, marks_awarded = excluded.marks_awarded
  `);

  let mcqScore = 0;
  let hasQa = false;

  for (const q of questions) {
    const qid = Number(q.id);
    const resp = String(answers[String(qid)] || '').trim();
    if (q.q_type === 'MCQ') {
      let awarded = 0;
      if (resp) {
        if (resp.toUpperCase() === String(q.correct_answer).toUpperCase()) {
          awarded = Number(q.marks || 1);
        } else {
          awarded = -Number(q.negative_marks || 0);
        }
      }
      mcqScore += awarded;
      upsertResp.run(Number(attempt.id), qid, resp.toUpperCase(), awarded);
    } else {
      hasQa = true;
      upsertResp.run(Number(attempt.id), qid, resp, 0);
    }
  }

  const clampedMcq = Math.max(0, mcqScore);
  const totalPossible = Math.max(1, Number(exam.total_marks || 100));
  const evalStatus = hasQa ? 'Pending Evaluation' : 'Evaluated';
  const pct = Number(((clampedMcq / totalPossible) * 100).toFixed(2));
  const grade = hasQa ? 'Pending' : computeGrade(pct);
  const passStatus = hasQa ? 'Pending' : clampedMcq >= Number(exam.passing_marks || 35) ? 'Pass' : 'Fail';

  db.prepare(`
    UPDATE exam_attempts SET
      submitted_at = datetime('now'), is_submitted = 1, eval_status = ?,
      mcq_score = ?, descriptive_score = 0, total_score = ?, percentage = ?, grade = ?, pass_status = ?
    WHERE id = ?
  `).run(evalStatus, clampedMcq, clampedMcq, pct, grade, passStatus, Number(attempt.id));

  res.json({
    message: hasQa
      ? 'Exam submitted! MCQs auto-scored; descriptive Q&As await Exam Controller evaluation.'
      : 'Exam submitted and auto-evaluated!',
    eval_status: evalStatus,
  });
});

router.get('/student/results/:attemptId', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }

  const attemptId = Number(req.params.attemptId);
  const row = db.prepare(`
    SELECT ea.*, e.exam_name, e.exam_date, e.total_marks, e.passing_marks, e.results_published,
           c.class_name, s.subject_name
    FROM exam_attempts ea
    JOIN exams e ON e.id = ea.exam_id
    JOIN classes c ON c.id = e.class_id
    JOIN subjects s ON s.id = e.subject_id
    WHERE ea.id = ? AND ea.student_id = ?
  `).get(attemptId, Number(student.id)) as Record<string, unknown> | undefined;

  if (!row || !row.results_published || !row.is_submitted || row.eval_status !== 'Evaluated') {
    res.status(404).json({ error: 'Published result sheet not found.' });
    return;
  }

  const details = db.prepare(`
    SELECT q.question_text, q.q_type, q.marks, er.student_response, er.marks_awarded
    FROM exam_questions q
    LEFT JOIN exam_responses er ON er.question_id = q.id AND er.attempt_id = ?
    WHERE q.exam_id = ?
    ORDER BY q.id ASC
  `).all(attemptId, Number(row.exam_id));

  res.json({ result: row, student, details });
});

router.post('/student/homeworks/:homeworkId/submit', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const homeworkId = Number(req.params.homeworkId);
  if (!db.prepare('SELECT id FROM homeworks WHERE id=? AND class_id=?').get(homeworkId,Number(student.class_id))) { res.status(404).json({error:'Homework not found for your class.'}); return; }
  const answerText = String(req.body?.answer_text || '').trim();
  if (!answerText) {
    res.status(400).json({ error: 'Please write your homework answer or submission notes.' });
    return;
  }

  db.prepare(`
    INSERT INTO homework_submissions (homework_id, student_id, answer_text, submitted_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(homework_id, student_id) DO UPDATE SET answer_text = excluded.answer_text, submitted_at = datetime('now')
  `).run(homeworkId, Number(student.id), answerText);

  res.json({ message: 'Homework submitted successfully.' });
});

router.post('/student/fees/:feeId/pay', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const feeId = Number(req.params.feeId);
  const fee = db
    .prepare('SELECT * FROM student_fees WHERE id = ? AND student_id = ?')
    .get(feeId, Number(student.id)) as Record<string, unknown> | undefined;

  if (!fee) {
    res.status(404).json({ error: 'Fee invoice not found.' });
    return;
  }

  const remaining = Math.max(0, Number(fee.total_fee) - Number(fee.paid_amount));
  if (remaining <= 0) {
    res.status(400).json({ error: 'This invoice is already paid in full.' });
    return;
  }

  res.status(503).json({error:'Online payment gateway is not configured. Please contact the school accounts office.'});
});

router.post('/student/complaints', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const subject = String(req.body?.subject || '').trim();
  const description = String(req.body?.description || '').trim();
  if (!subject || !description) {
    res.status(400).json({ error: 'Subject and description are required.' });
    return;
  }
  db.prepare("INSERT INTO complaints (submitted_by, subject, description, status) VALUES (?, ?, ?, 'Pending')").run(
    `${req.authUser!.fullName} (${req.authUser!.loginId})`,
    subject,
    description
  );
  res.status(201).json({ message: 'Complaint submitted to school leadership.' });
});


// Offline examinations: never expose draft results or another student's documents.
// Resolve PDFs using the same private storage as the document generator.
function readPublishedPdf(file: string): Buffer | null {
  try {
    const target = resolvePrivateExamFile(file);
    const stat = fs.statSync(target);
    if (!stat.isFile() || stat.size > 20 * 1024 * 1024) return null;
    const bytes = fs.readFileSync(target);
    return bytes.subarray(0, 5).toString() === '%PDF-' ? bytes : null;
  } catch { return null; }
}
router.get('/student/offline-examinations', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const student = getStudentForUser(req.authUser!.userId);
  if (!student) { res.status(404).json({error:'Student profile not found.'}); return; }
  const studentId = Number(student.id);
  const archived = req.query.archived === '1';
  const rows = db.prepare(`
    SELECT e.id,e.exam_name,a.session_name AS session_year,s.class_id,s.class_name,s.section_name,e.schedule_published,
      (SELECT published FROM exam_admit_cards d WHERE d.exam_id=e.id AND d.student_id=s.student_id ORDER BY version DESC LIMIT 1) AS admit_published,
      (SELECT published FROM exam_marksheets d WHERE d.exam_id=e.id AND d.student_id=s.student_id ORDER BY version DESC LIMIT 1) AS sheet_published
    FROM offline_exam_students s JOIN offline_examinations e ON e.id=s.exam_id
    JOIN academic_sessions a ON a.id=e.session_id
    WHERE s.student_id=? AND e.status IN ('Published','Active','Closed','Archived')
      AND (CASE WHEN lower(a.status)='archived' OR e.status='Archived' THEN 1 ELSE 0 END)=?
    ORDER BY a.start_date DESC,e.start_date DESC,e.id DESC
  `).all(studentId, archived ? 1 : 0);
  const exams = rows.map(row => {
    const id=Number(row.id);
    const result = db.prepare(`SELECT total_max,total_obtained,percentage,grade,division,result_status AS pass_status,subjects_json
      FROM offline_exam_results WHERE exam_id=? AND student_id=? AND approved=1 AND published=1`).get(id,studentId);
    const schedule = row.schedule_published ? db.prepare(`SELECT t.id,b.subject_name,t.exam_date,t.start_time,t.end_time,t.component,t.max_marks AS maximum_marks
      FROM offline_exam_schedules t JOIN offline_exam_subjects b ON b.exam_id=t.exam_id AND b.class_id=t.class_id AND b.subject_id=t.subject_id
      WHERE t.exam_id=? AND t.class_id=? ORDER BY t.exam_date,t.start_time`).all(id,Number(row.class_id)) : [];
    let publicResult;
    if(result) {
      const {subjects_json,...summary}=result;
      const subjects: unknown=JSON.parse(String(subjects_json));
      if(!Array.isArray(subjects)) throw new Error('Invalid stored result subjects.');
      const promotion=db.prepare('SELECT status FROM student_promotion_records WHERE exam_id=? AND student_id=? ORDER BY id DESC LIMIT 1').get(id,studentId);
      publicResult={...summary,subjects,promotion_status:promotion?.status};
    }
    return {id,exam_name:row.exam_name,session_year:row.session_year,class_name:row.class_name,section_name:row.section_name,schedule,
      admit_card_published:Boolean(row.admit_published),result_published:Boolean(result),marksheet_published:Boolean(result && row.sheet_published),result:publicResult};
  }).filter(row=>row.schedule.length || row.admit_card_published || row.result_published || row.marksheet_published);
  res.set('Cache-Control','no-store').json({exams});
});
for (const kind of ['admit-card','marksheet'] as const) {
  router.get(`/student/offline-examinations/:id/${kind}`, requireAuth, requireRole('student'), (req: AuthenticatedRequest,res) => {
    const student=getStudentForUser(req.authUser!.userId);
    const id=Number(req.params.id);
    if(!student || !Number.isSafeInteger(id) || id<=0) {res.status(404).json({error:'Document not found.'});return;}
    const studentId=Number(student.id);
    const table=kind==='admit-card'?'exam_admit_cards':'exam_marksheets';
    const doc=db.prepare(`SELECT d.pdf_path,d.published FROM ${table} d JOIN offline_examinations e ON e.id=d.exam_id
      WHERE d.exam_id=? AND d.student_id=? AND e.status IN ('Published','Active','Closed','Archived') ORDER BY d.version DESC LIMIT 1`).get(id,studentId);
    const resultAllowed=kind==='admit-card' || Boolean(db.prepare('SELECT id FROM offline_exam_results WHERE exam_id=? AND student_id=? AND approved=1 AND published=1').get(id,studentId));
    if(!doc?.published || !resultAllowed) {res.status(404).json({error:'Published document not found.'});return;}
    const bytes=readPublishedPdf(String(doc.pdf_path));
    if(!bytes) {res.status(409).json({error:'PDF is not available. Please contact the examination office.'});return;}
    res.set('Cache-Control','no-store').json({pdf_base64:bytes.toString('base64')});
  });
}

export default router;