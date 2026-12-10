import React, { useEffect, useState, useRef } from 'react';

import {
  LayoutDashboard,
  User,
  CalendarCheck,
  ClipboardList,
  Award,
  BookOpen,
  FileText,
  CreditCard,
  MessageSquare,
  LockKeyhole,
  Printer,
} from 'lucide-react';

import { apiRequest } from '../lib/api';

type StudentSection =
  | 'overview'
  | 'profile'
  | 'attendance'
  | 'exams'
  | 'results'
  | 'offline_schedule'
  | 'admit_cards'
  | 'offline_results'
  | 'marksheets'
  | 'previous_records'
  | 'homework'
  | 'materials'
  | 'fees'
  | 'complaints'
  | 'password';

interface StudentProfile {
  id: number;
  admission_no: string;
  full_name: string;
  class_name: string;
  section_name: string;
  roll_no: string;
}

interface ExamRow {
  id: number;
  exam_name: string;
  subject_name: string;
  duration_mins: number;
  total_marks: number;
  exam_date: string;
  results_published: number;
  attempt_id: number | null;
  is_submitted: number;
  eval_status: string;
  total_score: number;
  percentage: number;
  grade: string;
  pass_status: string;
}

interface HomeworkRow {
  id: number;
  title: string;
  description: string;
  due_date: string;
  subject_name: string;
  teacher_name: string;
  submitted_answer: string;
}

interface MaterialRow {
  id: number;
  title: string;
  subject_name: string;
  resource_link_or_note: string;
  attachment_path: string;
  teacher_name: string;
}

interface FeeRow {
  id: number;
  invoice_no: string;
  title: string;
  total_fee: number;
  paid_amount: number;
  due_date: string;
  status: string;
  receipt_no: string;
}

interface DashboardData {
  student: StudentProfile;

  attendance: {
    total_days: number;
    present_days: number;
    absent_days: number;
    late_days: number;
    percentage: number;
  };

  exams: ExamRow[];
  homeworks: HomeworkRow[];
  materials: MaterialRow[];
  fees: FeeRow[];
}

interface Question {
  id: number;
  question_text: string;
  q_type?: string;
  question_type?: string;
  marks: number;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
}

interface ActiveExam {
  exam: ExamRow;
  questions: Question[];
  attempt?: {
    started_at: string;
  };
  saved_responses?: {
    question_id: number;
    student_response: string;
  }[];
}

interface ResultSheet {
  student: StudentProfile;
  result: {
    exam_name: string;
    exam_date: string;
    class_name: string;
    subject_name: string;
    total_marks: number;
    passing_marks: number;
    mcq_score: number;
    descriptive_score: number;
    total_score: number;
    percentage: number;
    grade: string;
    pass_status: string;
  };
}

export const StudentDashboard: React.FC<{
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ showToast }) => {

  const [section, setSection] =
    useState<StudentSection>('overview');

  const [data, setData] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);

  const [activeExam, setActiveExam] =
    useState<ActiveExam | null>(null);

  const [answers, setAnswers] =
    useState<Record<string, string>>({});

  const answersRef = useRef<Record<string, string>>({});

  const [secondsLeft, setSecondsLeft] = useState(0);

  const deadlineRef = useRef(0);
  const submittingRef = useRef(false);

  const [examBusy, setExamBusy] = useState(false);

  const [resultSheet, setResultSheet] =
    useState<ResultSheet | null>(null);

  const [hwDrafts, setHwDrafts] =
    useState<Record<number, string>>({});

  const [homeworkBusy, setHomeworkBusy] =
    useState<number | null>(null);

  const [compSubj, setCompSubj] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [complaintBusy, setComplaintBusy] = useState(false);

  // PASSWORD MANAGEMENT

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const cardClass =
    'rounded-xl border border-gray-200 bg-white p-6 shadow-sm';

  const inputClass =
    'w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#694321]';

  const primaryButton =
    'rounded-lg bg-[#694321] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#503219] disabled:opacity-50';

  const secondaryButton =
    'rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700';

  const loadDashboard = async () => {
    try {
      const res = await apiRequest<DashboardData>(
        '/api/student/dashboard'
      );

      setData(res);

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const student = data?.student;

  const attendance = data?.attendance;

  const totalFee = (data?.fees || []).reduce(
    (sum, fee) => sum + Number(fee.total_fee || 0),
    0
  );

  const totalPaid = (data?.fees || []).reduce(
    (sum, fee) => sum + Number(fee.paid_amount || 0),
    0
  );

  const pendingFee = Math.max(0, totalFee - totalPaid);

  const navItems: {
    id: StudentSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'exams', label: 'Online Examination', icon: ClipboardList },
    { id: 'results', label: 'Online Examination Results', icon: Award },
    { id: 'offline_schedule', label: 'School Examination Schedule', icon: CalendarCheck },
    { id: 'admit_cards', label: 'Admit Cards', icon: FileText },
    { id: 'offline_results', label: 'School Examination Results', icon: Award },
    { id: 'marksheets', label: 'Marksheets', icon: FileText },
    { id: 'previous_records', label: 'Previous Academic Records', icon: BookOpen },
    { id: 'homework', label: 'Homework', icon: BookOpen },
    { id: 'materials', label: 'Study Materials', icon: FileText },
    { id: 'fees', label: 'Fee Management', icon: CreditCard },
    { id: 'complaints', label: 'Complaints', icon: MessageSquare },
    { id: 'password', label: 'Change Password', icon: LockKeyhole },
  ];

  const clearPasswords = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  useEffect(() => {
    if (section !== 'password') {
      clearPasswords();
    }
  }, [section]);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (passwordBusy) return;

    if (!currentPassword) {
      showToast('error', 'Enter your current password.');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      showToast('error', 'Password must contain 8 to 128 characters.');
      return;
    }

    if (currentPassword === newPassword) {
      showToast('error', 'Choose a different password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.');
      return;
    }

    setPasswordBusy(true);

    try {

      const res = await apiRequest<{ message: string }>(
        '/api/auth/change-password',
        {
          method: 'POST',
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
          }),
        }
      );

      showToast('success', res.message);

      clearPasswords();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setPasswordBusy(false);

    }
  };

  // ONLINE EXAMINATION

  const startExam = async (examId: number) => {

    if (examBusy || activeExam) return;

    if (!window.confirm('Start this examination?')) return;

    setExamBusy(true);

    try {

      const res = await apiRequest<ActiveExam>(
        `/api/student/exams/${examId}/start`,
        { method: 'POST' }
      );

      const saved: Record<string, string> = {};

      for (const item of res.saved_responses || []) {
        saved[String(item.question_id)] = item.student_response;
      }

      answersRef.current = saved;
      setAnswers(saved);

      const rawStart = res.attempt?.started_at;

      const startTime = rawStart
        ? Date.parse(
            rawStart.includes('T')
              ? rawStart
              : rawStart.replace(' ', 'T') + 'Z'
          )
        : Date.now();

      deadlineRef.current =
        (Number.isFinite(startTime) ? startTime : Date.now()) +
        Number(res.exam.duration_mins) * 60000;

      setSecondsLeft(
        Math.max(
          0,
          Math.ceil((deadlineRef.current - Date.now()) / 1000)
        )
      );

      setActiveExam(res);
      setSection('exams');

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setExamBusy(false);

    }
  };

  const updateAnswer = (id: number, value: string) => {

    const next = {
      ...answersRef.current,
      [String(id)]: value,
    };

    answersRef.current = next;
    setAnswers(next);
  };

  const saveExam = async () => {

    if (!activeExam || submittingRef.current) return;

    try {

      await apiRequest(
        `/api/student/exams/${activeExam.exam.id}/save`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: answersRef.current,
          }),
        }
      );

      showToast('success', 'Answers saved.');

    } catch (err) {

      showToast('error', (err as Error).message);

    }
  };

  const submitExam = async (automatic = false) => {

    if (!activeExam || submittingRef.current) return;

    if (
      !automatic &&
      !window.confirm('Submit your final examination answers?')
    ) return;

    submittingRef.current = true;
    setExamBusy(true);

    try {

      const res = await apiRequest<{ message: string }>(
        `/api/student/exams/${activeExam.exam.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: answersRef.current,
          }),
        }
      );

      showToast('success', res.message);

      setActiveExam(null);
      setAnswers({});
      answersRef.current = {};

      await loadDashboard();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      submittingRef.current = false;
      setExamBusy(false);

    }
  };

  useEffect(() => {

    if (!activeExam) return;

    let automaticAttempted = false;

    const timer = window.setInterval(() => {

      const remaining = Math.max(
        0,
        Math.ceil((deadlineRef.current - Date.now()) / 1000)
      );

      setSecondsLeft(remaining);

      if (remaining === 0 && !automaticAttempted) {
        automaticAttempted = true;
        submitExam(true);
      }

    }, 1000);

    const autoSave = window.setInterval(() => {

      if (
        submittingRef.current ||
        Date.now() >= deadlineRef.current
      ) return;

      apiRequest(
        `/api/student/exams/${activeExam.exam.id}/save`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: answersRef.current,
          }),
        }
      ).catch(() => {
        showToast('error', 'Automatic save failed. Please save again.');
      });

    }, 15000);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(autoSave);
    };

  }, [activeExam]);

  const openResult = async (attemptId: number) => {

    try {

      const res = await apiRequest<ResultSheet>(
        `/api/student/results/${attemptId}`
      );

      setResultSheet(res);

    } catch (err) {

      showToast('error', (err as Error).message);

    }
  };

  // HOMEWORK

  const submitHomework = async (id: number) => {

    const answer = (hwDrafts[id] ?? data?.homeworks.find(h => h.id === id)?.submitted_answer ?? '').trim();

    if (!answer) {
      showToast('error', 'Write your homework answer.');
      return;
    }

    setHomeworkBusy(id);

    try {

      const res = await apiRequest<{ message: string }>(
        `/api/student/homeworks/${id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answer_text: answer,
          }),
        }
      );

      showToast('success', res.message);

      await loadDashboard();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setHomeworkBusy(null);

    }
  };

  // COMPLAINTS

  const submitComplaint = async (e: React.FormEvent) => {

    e.preventDefault();

    if (complaintBusy) return;

    if (!compSubj.trim() || !compDesc.trim()) {
      showToast('error', 'Enter subject and description.');
      return;
    }

    setComplaintBusy(true);

    try {

      const res = await apiRequest<{ message: string }>(
        '/api/student/complaints',
        {
          method: 'POST',
          body: JSON.stringify({
            subject: compSubj,
            description: compDesc,
          }),
        }
      );

      showToast('success', res.message);

      setCompSubj('');
      setCompDesc('');

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setComplaintBusy(false);

    }
  };

  const safeLink = (url: string) => {
    try {
      const parsed = new URL(url, window.location.origin);
      return ['http:', 'https:'].includes(parsed.protocol)
        ? parsed.href
        : undefined;
    } catch {
      return undefined;
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center font-semibold">
        Loading Student Dashboard...
      </div>
    );
  }

  if (!data || !student) {
    return (
      <div className="space-y-4 p-10 text-center">
        <p>Student profile could not be loaded.</p>
        <button onClick={loadDashboard} className={primaryButton}>
          Retry
        </button>
      </div>
    );
  }

  return (

    <div className="min-h-screen bg-[#f1f2f4]">

      {/* HEADER */}

      <style>{`@media print { .no-print {display:none!important} body:has(.print-container) * {visibility:hidden} .print-container,.print-container * {visibility:visible!important} .print-container {position:absolute;left:0;top:0;width:100%;box-sizing:border-box} }`}</style>
      <header className="no-print bg-[#694321] px-6 py-4 text-white">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h1 className="text-2xl font-bold">
              ROY SCHOOL PORTAL
            </h1>
            <p className="text-xs text-amber-100">
              Student Management System
            </p>
          </div>

          <div className="text-right text-sm">
            <p className="font-bold">{student.full_name}</p>
            <p>{student.admission_no}</p>
          </div>

        </div>

      </header>

      <div className="flex flex-col lg:flex-row">

        {/* SIDEBAR */}

        <aside className="no-print w-full border-r bg-white p-4 lg:min-h-screen lg:w-64">

          <div className="mb-5 rounded-xl bg-[#694321] p-4 text-white">

            <User className="mb-2 h-8 w-8" />

            <h3 className="font-bold">{student.full_name}</h3>

            <p className="mt-1 text-xs">
              Class: {student.class_name}
            </p>

            <p className="text-xs">
              Admission No: {student.admission_no}
            </p>

          </div>

          <nav className="space-y-1">

            {navItems.map(item => {

              const Icon = item.icon;

              return (

                <button
                  key={item.id}
                  disabled={!!activeExam && item.id !== 'exams'}
                  onClick={() => {
                    setSection(item.id);
                    setResultSheet(null);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold disabled:opacity-50 ${
                    section === item.id
                      ? 'bg-[#694321] text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >

                  <Icon className="h-5 w-5" />

                  {item.label}

                </button>

              );
            })}

          </nav>

        </aside>

        {/* MAIN CONTENT */}

        <main className="min-w-0 flex-1 space-y-6 p-4 lg:p-6">

          {/* OVERVIEW */}

          {section === 'overview' && (

            <>

              <div className="rounded-xl bg-gradient-to-r from-[#24170f] to-[#80552f] p-7 text-white">

                <p className="text-sm text-amber-200">
                  STUDENT DASHBOARD
                </p>

                <h2 className="mt-2 text-3xl font-bold">
                  Welcome, {student.full_name}
                </h2>

                <p className="mt-2 text-sm">
                  Class {student.class_name} |
                  Section {student.section_name} |
                  Roll No {student.roll_no}
                </p>

              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                {[
                  {
                    title: 'Attendance',
                    value: `${Number(attendance?.percentage || 0).toFixed(1)}%`,
                  },
                  {
                    title: 'Examinations',
                    value: data.exams.length,
                  },
                  {
                    title: 'Homework',
                    value: data.homeworks.length,
                  },
                  {
                    title: 'Pending Fees',
                    value: `₹${pendingFee.toLocaleString('en-IN')}`,
                  },
                ].map(item => (

                  <div
                    key={item.title}
                    className="rounded-xl bg-[#242424] p-5 text-white"
                  >

                    <p className="text-sm text-amber-200">
                      {item.title}
                    </p>

                    <h3 className="mt-3 text-2xl font-bold">
                      {item.value}
                    </h3>

                  </div>

                ))}

              </div>

              <div className={cardClass}>

                <h2 className="mb-5 text-lg font-bold text-[#694321]">
                  Quick Access
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                  {navItems.filter(n => n.id !== 'overview').map(item => {

                    const Icon = item.icon;

                    return (

                      <button
                        key={item.id}
                        onClick={() => setSection(item.id)}
                        className="flex items-center gap-3 rounded-xl border p-5 text-left font-semibold hover:bg-amber-50"
                      >

                        <Icon className="h-6 w-6 text-[#694321]" />

                        {item.label}

                      </button>

                    );
                  })}

                </div>

              </div>

            </>

          )}

          {/* PROFILE */}

          {section === 'profile' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                My Profile
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">

                {[
                  ['Full Name', student.full_name],
                  ['Admission Number', student.admission_no],
                  ['Class', student.class_name],
                  ['Section', student.section_name],
                  ['Roll Number', student.roll_no],
                ].map(([label, value]) => (

                  <div key={label}>

                    <label className="mb-2 block text-sm font-semibold">
                      {label}
                    </label>

                    <input
                      readOnly
                      value={value || ''}
                      className={`${inputClass} bg-gray-50`}
                    />

                  </div>

                ))}

              </div>

              <button
                onClick={() => setSection('password')}
                className={`${primaryButton} mt-6`}
              >

                <LockKeyhole className="mr-2 inline h-4 w-4" />

                Change Password

              </button>

            </section>

          )}

          {/* CHANGE PASSWORD */}

          {section === 'password' && (

            <section className={cardClass}>

              <div className="flex items-center gap-3 border-b pb-4">

                <LockKeyhole className="h-8 w-8 text-[#694321]" />

                <div>

                  <h2 className="text-xl font-bold text-[#694321]">
                    Change Password
                  </h2>

                  <p className="text-sm text-gray-500">
                    Manage your account security
                  </p>

                </div>

              </div>

              <form
                onSubmit={changePassword}
                className="mt-6 max-w-xl"
              >

                <fieldset
                  disabled={passwordBusy}
                  className="space-y-5"
                >

                  <label className="block text-sm font-semibold">

                    Admission Number

                    <input
                      value={student.admission_no}
                      readOnly
                      className={`${inputClass} mt-2 bg-gray-100`}
                    />

                  </label>

                  <label className="block text-sm font-semibold">

                    Current Password

                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      autoComplete="current-password"
                      required
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <label className="block text-sm font-semibold">

                    New Password

                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <label className="block text-sm font-semibold">

                    Confirm New Password

                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  {confirmPassword && (

                    <p className={`text-sm font-semibold ${
                      newPassword === confirmPassword
                        ? 'text-green-700'
                        : 'text-red-600'
                    }`}>

                      {newPassword === confirmPassword
                        ? 'Passwords match'
                        : 'Passwords do not match'}

                    </p>

                  )}

                  <label className="flex items-center gap-2 text-sm">

                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={e => setShowPassword(e.target.checked)}
                    />

                    Show Passwords

                  </label>

                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">

                    Keep your password confidential.
                    Use your new password when signing in again.

                  </div>

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className={primaryButton}
                    >

                      {passwordBusy
                        ? 'Updating Password...'
                        : 'Update Password'}

                    </button>

                    <button
                      type="button"
                      onClick={clearPasswords}
                      className={secondaryButton}
                    >
                      Clear Form
                    </button>

                  </div>

                </fieldset>

              </form>

            </section>

          )}

          {/* ATTENDANCE */}

          {section === 'attendance' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                My Attendance
              </h2>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                {[
                  ['Total Days', attendance?.total_days || 0],
                  ['Present', attendance?.present_days || 0],
                  ['Absent', attendance?.absent_days || 0],
                  ['Late', attendance?.late_days || 0],
                ].map(([label, value]) => (

                  <div
                    key={label}
                    className="rounded-xl border bg-gray-50 p-5"
                  >

                    <p className="text-sm text-gray-500">{label}</p>

                    <h3 className="mt-2 text-3xl font-bold text-[#694321]">
                      {value}
                    </h3>

                  </div>

                ))}

              </div>

              <div className="mt-6">

                <p className="mb-2 font-semibold">
                  Attendance Percentage:
                  {' '}
                  {Number(attendance?.percentage || 0).toFixed(2)}%
                </p>

                <div className="h-4 overflow-hidden rounded-full bg-gray-200">

                  <div
                    className="h-full rounded-full bg-green-600"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, Number(attendance?.percentage || 0))
                      )}%`,
                    }}
                  />

                </div>

              </div>

            </section>

          )}

          {/* ONLINE EXAMINATION */}

          {section === 'exams' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Online Examination
              </h2>

              {!activeExam ? (

                <div className="space-y-4">

                  {data.exams.map(exam => (

                    <div
                      key={exam.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5"
                    >

                      <div>

                        <h3 className="font-bold">
                          {exam.exam_name}
                        </h3>

                        <p className="text-sm">
                          Subject: {exam.subject_name}
                        </p>

                        <p className="text-sm">
                          Date: {exam.exam_date}
                        </p>

                        <p className="text-sm">
                          Marks: {exam.total_marks} |
                          Duration: {exam.duration_mins} minutes
                        </p>

                      </div>

                      {exam.is_submitted ? (

                        <span className="rounded-lg bg-green-100 px-4 py-2 text-sm font-bold text-green-700">
                          Submitted
                        </span>

                      ) : (

                        <button
                          disabled={examBusy}
                          onClick={() => startExam(exam.id)}
                          className={primaryButton}
                        >

                          {exam.attempt_id
                            ? 'Resume Examination'
                            : 'Start Examination'}

                        </button>

                      )}

                    </div>

                  ))}

                  {!data.exams.length && (
                    <p>No examinations available.</p>
                  )}

                </div>

              ) : (

                <div className="space-y-5">

                  <div className="sticky top-0 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#694321] p-4 text-white">

                    <h3 className="font-bold">
                      {activeExam.exam.exam_name}
                    </h3>

                    <span className="text-xl font-bold tabular-nums">

                      {Math.floor(secondsLeft / 60)}
                      :
                      {String(secondsLeft % 60).padStart(2, '0')}

                    </span>

                  </div>

                  {activeExam.questions.map((q, index) => (

                    <div key={q.id} className="rounded-lg border p-5">

                      <h3 className="mb-4 font-semibold">

                        {index + 1}. {q.question_text}

                        <span className="ml-2 text-xs text-gray-500">
                          ({q.marks} Marks)
                        </span>

                      </h3>

                      {(q.q_type || q.question_type || '').toLowerCase() === 'mcq' ? (

                        <div className="space-y-3">

                          {[
                            ['A', q.option_a],
                            ['B', q.option_b],
                            ['C', q.option_c],
                            ['D', q.option_d],
                          ].filter(([, value]) => value).map(([key, value]) => (

                            <label
                              key={key}
                              className="flex items-center gap-3 rounded-lg border p-3"
                            >

                              <input
                                type="radio"
                                name={`question-${q.id}`}
                                checked={answers[String(q.id)] === key}
                                disabled={examBusy || secondsLeft === 0}
                                onChange={() => updateAnswer(q.id, key || '')}
                              />

                              {key}. {value}

                            </label>

                          ))}

                        </div>

                      ) : (

                        <textarea
                          rows={5}
                          disabled={examBusy || secondsLeft === 0}
                          value={answers[String(q.id)] || ''}
                          onChange={e => updateAnswer(q.id, e.target.value)}
                          placeholder="Write your answer"
                          className={inputClass}
                        />

                      )}

                    </div>

                  ))}

                  <div className="flex flex-wrap gap-3">

                    <button
                      disabled={examBusy || secondsLeft === 0}
                      onClick={saveExam}
                      className={secondaryButton}
                    >
                      Save Answers
                    </button>

                    <button
                      disabled={examBusy}
                      onClick={() => submitExam(false)}
                      className={primaryButton}
                    >
                      Submit Examination
                    </button>

                  </div>

                </div>

              )}

            </section>

          )}

          {/* RESULTS */}

          {section === 'results' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Examination Results
              </h2>

              <div className="no-print space-y-4">

                {data.exams.filter(
                  e => e.results_published && e.is_submitted
                ).map(exam => (

                  <div
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                  >

                    <div>

                      <h3 className="font-bold">{exam.exam_name}</h3>

                      <p className="text-sm">
                        Subject: {exam.subject_name}
                      </p>

                      <p className="text-sm">
                        Score: {exam.total_score}/{exam.total_marks}
                      </p>

                      <p className="text-sm">
                        Grade: {exam.grade} | {exam.pass_status}
                      </p>

                    </div>

                    <button
                      disabled={!exam.attempt_id}
                      onClick={() => exam.attempt_id && openResult(exam.attempt_id)}
                      className={primaryButton}
                    >
                      View Result
                    </button>

                  </div>

                ))}

                {!data.exams.some(
                  e => e.results_published && e.is_submitted
                ) && (
                  <p>No published results available.</p>
                )}

              </div>

              {resultSheet && (

                <div className="print-container mt-6 rounded-xl border-2 border-[#694321] p-6">

                  <div className="border-b pb-5 text-center">

                    <h1 className="text-2xl font-bold">
                      ROY SCHOOL
                    </h1>

                    <p className="mt-2 font-semibold">
                      EXAMINATION RESULT
                    </p>

                  </div>

                  <div className="my-5 space-y-2 text-sm">

                    <p>Name: {resultSheet.student.full_name}</p>

                    <p>
                      Admission No: {resultSheet.student.admission_no}
                    </p>

                    <p>Class: {resultSheet.result.class_name}</p>

                    <p>Exam: {resultSheet.result.exam_name}</p>

                    <p>Subject: {resultSheet.result.subject_name}</p>

                  </div>

                  <table className="w-full border text-sm">

                    <tbody>

                      {[
                        ['Total Marks', resultSheet.result.total_marks],
                        ['Passing Marks', resultSheet.result.passing_marks],
                        ['MCQ Score', resultSheet.result.mcq_score],
                        ['Descriptive Score', resultSheet.result.descriptive_score],
                        ['Obtained Marks', resultSheet.result.total_score],
                        ['Percentage', `${resultSheet.result.percentage}%`],
                        ['Grade', resultSheet.result.grade],
                        ['Result', resultSheet.result.pass_status],
                      ].map(([label, value]) => (

                        <tr key={label} className="border-b">

                          <td className="p-3 font-semibold">{label}</td>

                          <td className="p-3">{value}</td>

                        </tr>

                      ))}

                    </tbody>

                  </table>

                  <button
                    onClick={() => window.print()}
                    className={`${primaryButton} no-print mt-5`}
                  >

                    <Printer className="mr-2 inline h-4 w-4" />

                    Print / Save as PDF

                  </button>

                </div>

              )}

            </section>

          )}

          {(['offline_schedule', 'admit_cards', 'offline_results', 'marksheets', 'previous_records'] as string[]).includes(section) && (
            <StudentSchoolExams key={section} section={section} />
          )}

          {/* HOMEWORK */}

          {section === 'homework' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Homework
              </h2>

              <div className="space-y-5">

                {data.homeworks.map(hw => (

                  <div key={hw.id} className="rounded-xl border p-5">

                    <h3 className="font-bold">{hw.title}</h3>

                    <p className="mt-1 text-sm">
                      Subject: {hw.subject_name}
                    </p>

                    <p className="text-sm">
                      Teacher: {hw.teacher_name}
                    </p>

                    <p className="text-sm text-red-600">
                      Due Date: {hw.due_date}
                    </p>

                    <p className="my-4 whitespace-pre-wrap text-sm">
                      {hw.description}
                    </p>

                    {hw.submitted_answer && (
                      <p className="mb-3 text-sm font-semibold text-green-700">
                        Previously submitted
                      </p>
                    )}

                    <textarea
                      rows={5}
                      value={hwDrafts[hw.id] ?? hw.submitted_answer ?? ''}
                      onChange={e => setHwDrafts(prev => ({
                        ...prev,
                        [hw.id]: e.target.value,
                      }))}
                      placeholder="Write your answer"
                      className={inputClass}
                    />

                    <button
                      disabled={homeworkBusy !== null}
                      onClick={() => submitHomework(hw.id)}
                      className={`${primaryButton} mt-3`}
                    >

                      {homeworkBusy === hw.id
                        ? 'Submitting...'
                        : 'Submit Homework'}

                    </button>

                  </div>

                ))}

                {!data.homeworks.length && (
                  <p>No homework available.</p>
                )}

              </div>

            </section>

          )}

          {/* STUDY MATERIALS */}

          {section === 'materials' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Study Materials
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">

                {data.materials.map(material => (

                  <div
                    key={material.id}
                    className="space-y-3 rounded-xl border p-5"
                  >

                    <BookOpen className="h-8 w-8 text-[#694321]" />

                    <h3 className="font-bold">
                      {material.title}
                    </h3>

                    <p className="text-sm">
                      Subject: {material.subject_name}
                    </p>

                    <p className="text-sm">
                      Teacher: {material.teacher_name}
                    </p>

                    <p className="break-words whitespace-pre-wrap text-sm">
                      {material.resource_link_or_note}
                    </p>

                    {material.attachment_path &&
                      safeLink(material.attachment_path) && (

                      <a
                        href={safeLink(material.attachment_path)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block rounded-lg bg-[#694321] px-4 py-2 text-sm font-semibold text-white"
                      >
                        Open Attachment
                      </a>

                    )}

                  </div>

                ))}

                {!data.materials.length && (
                  <p>No study materials available.</p>
                )}

              </div>

            </section>

          )}

          {/* FEE MANAGEMENT */}

          {section === 'fees' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Fee Management
              </h2>

              <div className="mb-6 grid gap-4 sm:grid-cols-3">

                {[
                  ['Total Fees', totalFee],
                  ['Paid Fees', totalPaid],
                  ['Pending Fees', pendingFee],
                ].map(([label, value]) => (

                  <div
                    key={label}
                    className="rounded-lg border bg-gray-50 p-5"
                  >

                    <p className="text-sm">{label}</p>

                    <h3 className="mt-2 text-xl font-bold">
                      ₹{Number(value).toLocaleString('en-IN')}
                    </h3>

                  </div>

                ))}

              </div>

              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  <thead className="bg-gray-100">

                    <tr>

                      {[
                        'Invoice',
                        'Fee Title',
                        'Amount',
                        'Paid',
                        'Due Date',
                        'Status',
                        'Receipt',
                      ].map(label => (

                        <th key={label} className="p-3">{label}</th>

                      ))}

                    </tr>

                  </thead>

                  <tbody className="divide-y">

                    {data.fees.map(fee => (

                      <tr key={fee.id}>

                        <td className="p-3">{fee.invoice_no}</td>
                        <td className="p-3">{fee.title}</td>
                        <td className="p-3">₹{fee.total_fee}</td>
                        <td className="p-3">₹{fee.paid_amount}</td>
                        <td className="p-3">{fee.due_date}</td>
                        <td className="p-3">{fee.status}</td>
                        <td className="p-3">{fee.receipt_no || '-'}</td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm">
                Contact the school accounts office to pay pending fees.
              </p>

              <button
                onClick={() => window.print()}
                className={`${primaryButton} no-print mt-5`}
              >

                Print Fee Statement

              </button>

            </section>

          )}

          {/* COMPLAINTS */}

          {section === 'complaints' && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Submit Complaint
              </h2>

              <form
                onSubmit={submitComplaint}
                className="max-w-2xl space-y-4"
              >

                <label className="block text-sm font-semibold">

                  Subject

                  <input
                    value={compSubj}
                    onChange={e => setCompSubj(e.target.value)}
                    placeholder="Complaint subject"
                    required
                    className={`${inputClass} mt-2`}
                  />

                </label>

                <label className="block text-sm font-semibold">

                  Description

                  <textarea
                    rows={6}
                    value={compDesc}
                    onChange={e => setCompDesc(e.target.value)}
                    placeholder="Describe your complaint"
                    required
                    className={`${inputClass} mt-2`}
                  />

                </label>

                <button
                  type="submit"
                  disabled={complaintBusy}
                  className={primaryButton}
                >

                  {complaintBusy
                    ? 'Submitting...'
                    : 'Submit Complaint'}

                </button>

              </form>

            </section>

          )}

        </main>

      </div>

    </div>

  );
};

export default StudentDashboard;

// Offline examination API contract: authenticated student, published records only.
// Backend must enforce ownership and publication for every request.
interface SchoolExamRecord {
  id: number;
  exam_name: string;
  session_year: string;
  class_name: string;
  schedule?: { id: number; subject_name: string; exam_date: string; start_time: string; end_time: string; component: string; maximum_marks: number }[];
  admit_card_published?: boolean;
  result_published?: boolean;
  marksheet_published?: boolean;
  result?: { total_max: number; total_obtained: number; percentage: number; grade: string; division: string; pass_status: string; promotion_status?: string; subjects: { subject_name: string; theory_max: number; practical_max: number; theory_marks: number | null; practical_marks: number | null; remarks: string }[] };
}
function StudentSchoolExams({section}: {section: StudentSection}) {
  const [records, setRecords] = useState<SchoolExamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [session, setSession] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setRecords([]);
    apiRequest<{exams: SchoolExamRecord[]}>(`/api/student/offline-examinations${section === 'previous_records' ? '?archived=1' : ''}`)
      .then(r => { if (!cancelled) setRecords(r.exams || []); })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [section, refresh]);
  const download = async (id: number, kind: 'admit-card' | 'marksheet') => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      // Authenticated API returns PDF bytes encoded as base64, not a public student-data URL.
      const r = await apiRequest<{pdf_base64: string}>(`/api/student/offline-examinations/${id}/${kind}`);
      const bytes = Uint8Array.from(atob(r.pdf_base64), c => c.charCodeAt(0));
      if (String.fromCharCode(...bytes.slice(0,5)) !== '%PDF-') throw new Error('Invalid PDF response.');
      const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      const a = document.createElement('a'); a.href = url; a.download = `${kind}-${id}.pdf`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch(e) { setError(e instanceof Error ? e.message : String(e)); }
    finally {setBusy(false);}
  };
  const button = 'rounded-lg bg-[#694321] px-4 py-2 text-white disabled:opacity-50';
  const visible = records.filter(r => (!session || r.session_year === session) && (section !== 'admit_cards' || r.admit_card_published) && (section !== 'offline_results' || r.result_published) && (section !== 'marksheets' || r.marksheet_published));
  return <section className="rounded-xl border bg-white p-5 space-y-5">
    <div className="no-print flex flex-wrap items-center gap-3">
      <h2 className="flex-1 text-xl font-bold text-[#694321]">{({offline_schedule:'Examination Schedule',admit_cards:'Admit Cards',offline_results:'Published Results',marksheets:'Official Marksheets',previous_records:'Previous Academic Records'} as Record<string,string>)[section]}</h2>
      <select aria-label="Academic session" className="rounded border p-2" value={session} onChange={e=>setSession(e.target.value)}><option value="">All sessions</option>{Array.from(new Set(records.map(r=>r.session_year))).map(y=><option key={y}>{y}</option>)}</select>
      <button className={button} disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh</button>
    </div>
    {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-800">{error}</p>}
    {loading && <p>Loading examination records...</p>}
    {!loading && !error && !visible.length && <p>No published records available.</p>}
    {visible.map(r=><article key={r.id} className="rounded-xl border p-4 space-y-4">
      <h3 className="font-bold text-lg">{r.exam_name}</h3><p>Session: {r.session_year} | Class: {r.class_name}</p>
      {section==='offline_schedule' && <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-[#694321] text-white"><tr>{['Subject','Component','Date','Start','End','Maximum'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{(r.schedule||[]).map(t=><tr key={t.id} className="border-b">{[t.subject_name,t.component,t.exam_date,t.start_time,t.end_time,t.maximum_marks].map((v,i)=><td key={i} className="p-2">{v}</td>)}</tr>)}</tbody></table>{!r.schedule?.length && <p>Schedule not published.</p>}</div>}
      {(section==='offline_results'||section==='previous_records') && r.result_published && r.result && <>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-[#694321] text-white"><tr>{['Subject','Theory','Practical','Remarks'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{r.result.subjects.map((t,i)=><tr key={i} className="border-b"><td className="p-2">{t.subject_name}</td><td className="p-2">{t.theory_max ? `${t.theory_marks ?? '—'} / ${t.theory_max}`:'N/A'}</td><td className="p-2">{t.practical_max ? `${t.practical_marks ?? '—'} / ${t.practical_max}`:'N/A'}</td><td className="p-2">{t.remarks}</td></tr>)}</tbody></table></div>
        <p className="font-semibold">Total: {r.result.total_obtained}/{r.result.total_max} | Percentage: {r.result.percentage}% | Grade: {r.result.grade} | Division: {r.result.division} | Result: {r.result.pass_status}</p>
        {r.result.promotion_status && <p>Promotion: {r.result.promotion_status}</p>}
      </>}
      <div className="no-print flex flex-wrap gap-3">
        {r.admit_card_published && <button disabled={busy} className={button} onClick={()=>download(r.id,'admit-card')}>Download Admit Card PDF</button>}
        {r.marksheet_published && <button disabled={busy} className={button} onClick={()=>download(r.id,'marksheet')}>Download Marksheet PDF</button>}
      </div>
    </article>)}
  </section>;
}