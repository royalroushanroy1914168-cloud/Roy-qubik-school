import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CalendarPlus,
  CalendarDays,
  FolderOpen,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  FileText,
  FileSpreadsheet,
  Award,
  Settings,
  PenTool,
  School,
  Archive,
  RefreshCw,
  LockKeyhole,
  Menu,
  X,
  ChevronRight,
  Search,
  Plus,
  Trash2,
  Send,
  Eye,
  EyeOff,
  CheckCircle2,
  Monitor,
  IdCard,
} from 'lucide-react';

import { ExamStudentRecords } from './exam-controller/ExamStudentRecords';
import { SubjectMarksConfig } from './exam-controller/SubjectMarksConfig';
import { ExaminationSchedule } from './exam-controller/ExaminationSchedule';
import { AdmitCardManagement } from './exam-controller/AdmitCardManagement';
import { TheoryMarksEntry } from './exam-controller/TheoryMarksEntry';
import { PracticalMarksEntry } from './exam-controller/PracticalMarksEntry';
import { MarksSubmission } from './exam-controller/MarksSubmission';
import { SubjectCrossList } from './exam-controller/SubjectCrossList';
import { ConsolidatedCrossList } from './exam-controller/ConsolidatedCrossList';
import { ResultManagement } from './exam-controller/ResultManagement';
import { MarksheetManagement } from './exam-controller/MarksheetManagement';
import { StudentPromotion } from './exam-controller/StudentPromotion';
import { CreateExamination } from './exam-controller/CreateExamination';
import { ManageExamination } from './exam-controller/ManageExamination';
import { ExamPDFSettings } from './exam-controller/ExamPDFSettings';
import { GradingManagement } from './exam-controller/GradingManagement';
import { SignatureManagement } from './exam-controller/SignatureManagement';
import { SessionManagement } from './exam-controller/SessionManagement';
import { PreviousSessionRecords } from './exam-controller/PreviousSessionRecords';
import type { ExaminationModule } from './exam-controller/ManageExamination';

import { apiRequest } from '../lib/api';
import type { SchoolClass, SubjectItem } from '../types';

interface ExamRow {
  id: number;
  exam_name: string;
  class_id: number;
  class_name: string;
  subject_id: number;
  subject_name: string;
  duration_mins: number;
  total_marks: number;
  passing_marks: number;
  exam_date: string;
  start_time: string;
  status: 'Draft' | 'Published';
  results_published: number;
  question_count: number;
  attempt_count: number;
  pending_eval_count: number;
}

interface QuestionRow {
  id: number;
  q_type: 'MCQ' | 'QA';
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  model_answer: string;
  marks: number;
  negative_marks: number;
}

interface AttemptRow {
  id: number;
  student_name: string;
  admission_no: string;
  mcq_score: number;
  descriptive_score: number;
  total_score: number;
  percentage: number;
  grade: string;
  pass_status: string;
  eval_status: string;
  responses: {
    question_id: number;
    student_response: string;
    marks_awarded: number;
  }[];
}

type Section =
  | 'dashboard'
  | 'create_exam'
  | 'manage_exam'
  | 'students'
  | 'subject_config'
  | 'schedule'
  | 'admit_cards'
  | 'theory_marks'
  | 'practical_marks'
  | 'marks_approval'
  | 'subject_cross_list'
  | 'class_cross_list'
  | 'results'
  | 'marksheets'
  | 'pdf_settings'
  | 'signatures'
  | 'grading'
  | 'promotion'
  | 'session'
  | 'session_reset'
  | 'archive'
  | 'online_exam'
  | 'questions'
  | 'evaluate'
  | 'password';

const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'create_exam', label: 'Create Examination', icon: CalendarPlus },
  { id: 'manage_exam', label: 'Manage Examinations', icon: FolderOpen },
  { id: 'students', label: 'Student Records', icon: Users },
  { id: 'subject_config', label: 'Subjects & Marks', icon: BookOpen },
  { id: 'schedule', label: 'Exam Schedule', icon: CalendarDays },
  { id: 'admit_cards', label: 'Admit Cards', icon: IdCard },
  { id: 'theory_marks', label: 'Theory Marks', icon: BookOpen },
  { id: 'practical_marks', label: 'Practical Marks', icon: ClipboardCheck },
  { id: 'marks_approval', label: 'Marks Approval', icon: CheckCircle2 },
  { id: 'subject_cross_list', label: 'Subject Cross List', icon: FileText },
  { id: 'class_cross_list', label: 'Class Cross List', icon: FileSpreadsheet },
  { id: 'results', label: 'Result Management', icon: Award },
  { id: 'marksheets', label: 'Marksheet Management', icon: FileText },
  { id: 'pdf_settings', label: 'PDF Settings', icon: Settings },
  { id: 'signatures', label: 'Signature & Seal', icon: PenTool },
  { id: 'grading', label: 'Grading Management', icon: Award },
  { id: 'promotion', label: 'Student Promotion', icon: GraduationCap },
  { id: 'session', label: 'Academic Session', icon: CalendarDays },
  { id: 'session_reset', label: 'Session Reset', icon: RefreshCw },
  { id: 'archive', label: 'Previous Records', icon: Archive },
  { id: 'online_exam', label: 'Online Examination', icon: Monitor },
  { id: 'password', label: 'Change Password', icon: LockKeyhole },
] as const;

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#956c37]';

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#694321] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#503217] disabled:opacity-50';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50';

const panelClass =
  'rounded-xl border border-slate-200 bg-white p-5 shadow-sm';

const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(
    d.getMonth() + 1
  ).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const Field: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <label className="block space-y-1.5">
    <span className="block text-sm font-semibold text-slate-700">
      {label}
    </span>
    {children}
  </label>
);

const Panel: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => (
  <section className={panelClass}>
    <h2 className="mb-5 border-b border-slate-200 pb-3 text-lg font-bold text-[#694321]">
      {title}
    </h2>
    {children}
  </section>
);

const StatCard: React.FC<{
  label: string;
  value: string | number;
  icon: React.ElementType;
}> = ({ label, value, icon: Icon }) => (
  <div className="rounded-xl border border-[#a47c40] bg-[#252525] p-4 shadow">
    <Icon className="mb-3 h-6 w-6 text-[#d5b16b]" />
    <div className="text-3xl font-bold text-white">{value}</div>
    <div className="mt-1 text-xs font-medium text-[#e5c891]">
      {label}
    </div>
  </div>
);

export const ExamControllerDashboard: React.FC<{
  showToast: (
    type: 'success' | 'error',
    text: string
  ) => void;
}> = ({ showToast }) => {

  const [section, setSection] =
    useState<Section>('dashboard');

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);

  const [activeExamId, setActiveExamId] =
    useState<number | null>(null);

  const [questions, setQuestions] =
    useState<QuestionRow[]>([]);

  const [attempts, setAttempts] =
    useState<AttemptRow[]>([]);

  const [qaScores, setQaScores] = useState<
    Record<number, Record<number, string>>
  >({});

  const [examForm, setExamForm] = useState({
    exam_name: '',
    class_id: '',
    subject_id: '',
    duration_mins: '30',
    total_marks: '50',
    passing_marks: '18',
    exam_date: localDate(),
    start_time: '09:30',
    instructions:
      'All questions are mandatory. Avoid refreshing during the examination.',
  });

  const [qForm, setQForm] = useState({
    q_type: 'MCQ' as 'MCQ' | 'QA',
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: 'A',
    model_answer: '',
    marks: '2',
    negative_marks: '0',
  });

  // Password management

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [offlineExams, setOfflineExams] = useState<{id:number;exam_name:string;session_year:string;status:string}[]>([]);
  const [offlineId,setOfflineId] = useState<number|null>(null);
  const [offlineError,setOfflineError] = useState('');
  const [offlineLoading,setOfflineLoading] = useState(true);
  const [revision,setRevision] = useState(0);
  const loadOffline = async () => {
    setOfflineLoading(true); setOfflineError('');
    try {
      const r = await apiRequest<{examinations:typeof offlineExams}>('/api/exam-controller/offline-examinations');
      if (!Array.isArray(r?.examinations)) {
        throw new Error("Invalid offline examination API response: expected an examinations array. Check server.ts router registration and the Network response.");
      }
      const rows = r.examinations.filter(x => x && Number.isInteger(x.id));
      setOfflineExams(rows);
      setOfflineId(prev => Array.isArray(rows) && rows.some(x=>x.id===prev) ? prev : null);
    } catch(e) { setOfflineExams([]); setOfflineId(null); setOfflineError((e as Error).message); }
    finally { setOfflineLoading(false); }
  };
  const refreshAll = () => { void loadOverview(); void loadOffline(); setRevision(v=>v+1); };
  useEffect(()=>{void loadOffline();},[]);
  // Load existing online examination records

  const loadOverview = async () => {
    setLoading(true);

    try {
      const res = await apiRequest<{
        classes: SchoolClass[];
        subjects: SubjectItem[];
        exams: ExamRow[];
      }>('/api/exam-controller/overview');

      setClasses(Array.isArray(res?.classes) ? res.classes : []);
      setSubjects(Array.isArray(res?.subjects) ? res.subjects : []);
      setExams(Array.isArray(res?.exams) ? res.exams : []);

      setExamForm((prev) => {
        if (prev.class_id || !Array.isArray(res?.classes) || !res.classes.length) {
          return prev;
        }

        const cid = String(res.classes[0].id);

        const firstSubject = (Array.isArray(res.subjects) ? res.subjects : []).find(
          (s) => String(s.class_id) === cid
        );

        return {
          ...prev,
          class_id: cid,
          subject_id: firstSubject
            ? String(firstSubject.id)
            : '',
        };
      });

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const navigate = (next: Section) => {
    if (busy) return;

    setSection(next);
    setSearch('');
    setSidebarOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const activeExam =
    exams.find((e) => e.id === activeExamId) || null;

  const classSubjects = subjects.filter(
    (s) => String(s.class_id) === examForm.class_id
  );

  const filteredExams = exams.filter((e) =>
    `${e.exam_name} ${e.class_name} ${e.subject_name}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Existing online examination APIs

  const openQuestions = async (examId: number) => {
    setBusy(true);

    try {
      const res = await apiRequest<{
        questions: QuestionRow[];
      }>(`/api/exam-controller/exams/${examId}/questions`);

      setActiveExamId(examId);
      setQuestions(Array.isArray(res?.questions) ? res.questions : []);
      setSection('questions');

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const openEvaluate = async (examId: number) => {
    setBusy(true);

    try {
      const res = await apiRequest<{
        attempts: AttemptRow[];
        questions: QuestionRow[];
      }>(`/api/exam-controller/exams/${examId}/attempts`);

      setActiveExamId(examId);
      setAttempts(Array.isArray(res?.attempts) ? res.attempts : []);
      setQuestions(Array.isArray(res?.questions) ? res.questions : []);
      setQaScores({});
      setSection('evaluate');

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !examForm.exam_name.trim() ||
      !examForm.class_id ||
      !examForm.subject_id
    ) {
      showToast('error', 'Complete all required fields.');
      return;
    }

    if (
      Number(examForm.total_marks) <= 0 ||
      Number(examForm.passing_marks) < 0 ||
      Number(examForm.passing_marks) >
        Number(examForm.total_marks)
    ) {
      showToast('error', 'Invalid examination marks.');
      return;
    }

    setBusy(true);

    try {
      const res = await apiRequest<{
        message: string;
        id: number;
      }>('/api/exam-controller/exams', {
        method: 'POST',
        body: JSON.stringify({
          ...examForm,
          class_id: Number(examForm.class_id),
          subject_id: Number(examForm.subject_id),
          duration_mins: Number(examForm.duration_mins),
          total_marks: Number(examForm.total_marks),
          passing_marks: Number(examForm.passing_marks),
        }),
      });

      showToast('success', res.message);

      setExamForm((prev) => ({
        ...prev,
        exam_name: '',
      }));

      await loadOverview();
      await openQuestions(res.id);

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeExamId) return;

    const marks = Number(qForm.marks);
    const negative = Number(qForm.negative_marks);

    if (
      !Number.isFinite(marks) ||
      marks <= 0 ||
      !Number.isFinite(negative) ||
      negative < 0 ||
      negative > marks
    ) {
      showToast('error', 'Invalid question marks.');
      return;
    }

    if (
      activeExam &&
      questions.reduce((sum, q) => sum + q.marks, 0) +
        marks > activeExam.total_marks
    ) {
      showToast(
        'error',
        'Question marks exceed examination maximum marks.'
      );
      return;
    }

    if (qForm.q_type === 'MCQ') {
      const options = [
        qForm.option_a,
        qForm.option_b,
        qForm.option_c,
        qForm.option_d,
      ];

      const index = ['A', 'B', 'C', 'D'].indexOf(
        qForm.correct_answer
      );

      if (index < 0 || !options[index]?.trim()) {
        showToast('error', 'Enter the correct answer option.');
        return;
      }
    }

    setBusy(true);

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/exam-controller/exams/${activeExamId}/questions`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...qForm,
            marks,
            negative_marks:
              qForm.q_type === 'MCQ' ? negative : 0,
          }),
        }
      );

      showToast('success', res.message);

      setQForm((prev) => ({
        ...prev,
        question_text: '',
        option_a: '',
        option_b: '',
        option_c: '',
        option_d: '',
        model_answer: '',
      }));

      await openQuestions(activeExamId);
      await loadOverview();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const updateExam = async (
    id: number,
    payload: Record<string, unknown>
  ) => {
    setBusy(true);

    try {
      await apiRequest(
        `/api/exam-controller/exams/${id}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );

      showToast('success', 'Examination updated.');
      await loadOverview();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteExam = async (id: number) => {
    if (!window.confirm('Delete this examination?')) return;

    setBusy(true);

    try {
      await apiRequest(
        `/api/exam-controller/exams/${id}`,
        { method: 'DELETE' }
      );

      showToast('success', 'Examination deleted.');
      await loadOverview();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteQuestion = async (id: number) => {
    if (!activeExamId) return;
    if (!window.confirm('Delete this question?')) return;

    setBusy(true);

    try {
      await apiRequest(
        `/api/exam-controller/questions/${id}`,
        { method: 'DELETE' }
      );

      showToast('success', 'Question deleted.');
      await openQuestions(activeExamId);
      await loadOverview();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveEvaluation = async (attempt: AttemptRow) => {
    if (!activeExamId) return;

    const scores: Record<string, number> = {};

    for (const q of questions.filter(
      (item) => item.q_type === 'QA'
    )) {
      const response = attempt.responses.find(
        (r) => r.question_id === q.id
      );

      const value = Number(
        qaScores[attempt.id]?.[q.id] ??
          response?.marks_awarded ??
          0
      );

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > q.marks
      ) {
        showToast('error', 'Invalid awarded marks.');
        return;
      }

      scores[String(q.id)] = value;
    }

    setBusy(true);

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/exam-controller/attempts/${attempt.id}/grade`,
        {
          method: 'POST',
          body: JSON.stringify({ scores }),
        }
      );

      showToast('success', res.message);

      await openEvaluate(activeExamId);
      await loadOverview();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Change password

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8 || newPassword.length > 128) {
      showToast(
        'error',
        'Password must contain 8 to 128 characters.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.');
      return;
    }

    if (newPassword === currentPassword) {
      showToast('error', 'Choose a different new password.');
      return;
    }

    setBusy(true);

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

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const currentTitle = navigation.find(item=>item.id===section)?.label || (section==='questions'?'Question Bank':'Evaluate Student Answers');
  const moduleSections: Record<ExaminationModule,Section> = {
    'Student Records':'students','Subjects & Marks Configuration':'subject_config','Examination Schedule':'schedule','Admit Cards':'admit_cards','Theory Marks':'theory_marks','Practical Marks':'practical_marks','Marks Approval':'marks_approval','Subject Cross List':'subject_cross_list','Consolidated Cross List':'class_cross_list','Result Management':'results','Marksheet Management':'marksheets','Reports':'results','Student Promotion':'promotion'
  };
  const needsExam = ["students", "subject_config", "schedule", "admit_cards", "theory_marks", "practical_marks", "marks_approval", "subject_cross_list", "class_cross_list", "results", "marksheets", "promotion"].includes(section);
  const renderOffline = () => {
    const key = `${section}-${offlineId}-${revision}`;
    if(section==='create_exam') return <CreateExamination key={key} showToast={showToast} onCreated={id=>{setOfflineId(id);void loadOffline();navigate('manage_exam');}}/>;
    if(section==='manage_exam') return <ManageExamination key={key} showToast={showToast} onCreate={()=>navigate('create_exam')} onOpenModule={(id,m)=>{setOfflineId(id);navigate(moduleSections[m]);}}/>;
    if(section==='session'||section==='session_reset') return <SessionManagement key={key} showToast={showToast}/>;
    if(section==='archive') return <PreviousSessionRecords key={key} showToast={showToast}/>;
    if(section==='signatures') return <SignatureManagement key={key} showToast={showToast}/>;
    if(section==='pdf_settings') return <ExamPDFSettings key={key} examId={offlineId??undefined} showToast={showToast}/>;
    if(section==='grading') return <GradingManagement key={key} examId={offlineId??undefined} showToast={showToast}/>;
    if(!offlineId || offlineLoading || offlineError) return null;
    switch(section){
      case 'students': return <ExamStudentRecords key={key} examId={offlineId} showToast={showToast}/>;
      case 'subject_config': return <SubjectMarksConfig key={key} examId={offlineId} showToast={showToast}/>;
      case 'schedule': return <ExaminationSchedule key={key} examId={offlineId} showToast={showToast}/>;
      case 'admit_cards': return <AdmitCardManagement key={key} examId={offlineId} showToast={showToast}/>;
      case 'theory_marks': return <TheoryMarksEntry key={key} examId={offlineId} showToast={showToast}/>;
      case 'practical_marks': return <PracticalMarksEntry key={key} examId={offlineId} showToast={showToast}/>;
      case 'marks_approval': return <MarksSubmission key={key} examId={offlineId} showToast={showToast}/>;
      case 'subject_cross_list': return <SubjectCrossList key={key} examId={offlineId} showToast={showToast}/>;
      case 'class_cross_list': return <ConsolidatedCrossList key={key} examId={offlineId} showToast={showToast}/>;
      case 'results': return <ResultManagement key={key} examId={offlineId} showToast={showToast}/>;
      case 'marksheets': return <MarksheetManagement key={key} examId={offlineId} showToast={showToast}/>;
      case 'promotion': return <StudentPromotion key={key} examId={offlineId} showToast={showToast}/>;
      default:return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-slate-800">

      {/* TOP HEADER */}

      <header className="sticky top-0 z-40 flex items-center justify-between bg-[#694321] px-4 py-4 text-white shadow-lg">

        <div className="flex items-center gap-3">

          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-lg p-2 hover:bg-white/10 lg:hidden"
          >
            <Menu size={24} />
          </button>

          <School className="h-9 w-9 text-[#e8c99b]" />

          <div>
            <h1 className="text-lg font-bold md:text-xl">
              ROY SCHOOL PORTAL
            </h1>

            <p className="text-xs text-[#e8c99b]">
              Examination Management System
            </p>
          </div>

        </div>

        <div className="hidden items-center gap-3 md:flex">

          <button
            type="button"
            disabled={loading || busy}
            onClick={refreshAll}
            className="rounded-lg p-2 hover:bg-white/10"
            aria-label="Refresh dashboard"
          >
            <RefreshCw
              size={20}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          <button
            type="button"
            onClick={() => navigate('password')}
            className="flex items-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm"
          >
            <LockKeyhole size={16} />
            Exam Controller
          </button>

        </div>

      </header>

      <div className="flex min-h-screen">

        {/* MOBILE OVERLAY */}

        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          />
        )}

        {/* LEFT SIDEBAR */}

        <aside
          className={`fixed bottom-0 left-0 top-0 z-50 w-64 overflow-y-auto border-r border-slate-200 bg-white shadow-lg transition-transform lg:sticky lg:top-[76px] lg:z-20 lg:h-[calc(100vh-76px)] lg:translate-x-0 ${
            sidebarOpen
              ? 'translate-x-0'
              : '-translate-x-full'
          }`}
        >

          <div className="flex items-center justify-between border-b p-5">

            <div>
              <p className="text-xs font-bold tracking-wider text-[#956c37]">
                EXAM CONTROLLER
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Examination Department
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden"
              aria-label="Close sidebar"
            >
              <X size={20} />
            </button>

          </div>

          <nav className="space-y-1 p-3">

            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={busy}
                  onClick={() => navigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium transition ${
                    section === item.id
                      ? 'bg-[#694321] text-white shadow'
                      : 'text-slate-700 hover:bg-[#f5eee5]'
                  }`}
                >

                  <Icon
                    size={18}
                    className={
                      section === item.id
                        ? 'text-white'
                        : 'text-[#956c37]'
                    }
                  />

                  <span className="flex-1">
                    {item.label}
                  </span>

                  {section === item.id && (
                    <ChevronRight size={15} />
                  )}

                </button>
              );
            })}

          </nav>

        </aside>

        {/* MAIN CONTENT */}

        <main className="min-w-0 flex-1 space-y-6 p-4 md:p-6">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <p className="text-xs text-slate-500">
                Examination Department / {currentTitle}
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#694321]">
                {currentTitle}
              </h2>
            </div>

            <button
              type="button"
              disabled={loading || busy}
              onClick={refreshAll}
              className={secondaryButton}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

          </div>

          {loading && (
            <div className="rounded-lg bg-white p-3 text-sm text-slate-500">
              Loading examination records...
            </div>
          )}

          {/* MAIN DASHBOARD */}

          {section === 'dashboard' && (
            <>

              <div className="rounded-2xl bg-gradient-to-r from-[#30261c] via-[#694321] to-[#956c37] p-6 text-white shadow-lg">

                <p className="text-xs font-semibold tracking-widest text-[#e8c99b]">
                  ROY SCHOOL EXAMINATION DEPARTMENT
                </p>

                <h2 className="mt-3 text-2xl font-bold md:text-3xl">
                  Examination Controller Dashboard
                </h2>

                <p className="mt-2 max-w-2xl text-sm text-[#f1e2cc]">
                  Manage examinations, student records, admit
                  cards, teacher marks, results, marksheets and
                  academic session transitions.
                </p>

              </div>

              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

                <StatCard
                  label="Total Classes"
                  value={classes.length}
                  icon={School}
                />

                <StatCard
                  label="Configured Subjects"
                  value={subjects.length}
                  icon={BookOpen}
                />

                <StatCard
                  label="Online Examinations"
                  value={exams.length}
                  icon={Monitor}
                />

                <StatCard
                  label="Published Examinations"
                  value={
                    exams.filter(
                      (e) => e.status === 'Published'
                    ).length
                  }
                  icon={CalendarDays}
                />

                <StatCard
                  label="Online Exam Attempts"
                  value={exams.reduce(
                    (sum, e) => sum + e.attempt_count,
                    0
                  )}
                  icon={Users}
                />

                <StatCard
                  label="Pending Evaluations"
                  value={exams.reduce(
                    (sum, e) => sum + e.pending_eval_count,
                    0
                  )}
                  icon={ClipboardCheck}
                />

                <StatCard
                  label="Published Online Results"
                  value={
                    exams.filter(
                      (e) => e.results_published
                    ).length
                  }
                  icon={Award}
                />

                <StatCard
                  label="Offline Examinations"
                  value={offlineError ? "Unavailable" : offlineLoading ? "Loading" : offlineExams.length}
                  icon={FileText}
                />

              </div>

              <Panel title="Quick Access">

                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">

                  {navigation
                    .filter((item) => item.id !== 'dashboard')
                    .map((item) => {
                      const Icon = item.icon;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.id)}
                          className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-center transition hover:border-[#956c37] hover:bg-[#faf6ef] hover:shadow-md"
                        >
                          <Icon
                            size={29}
                            className="text-[#956c37]"
                          />

                          <span className="text-sm font-semibold">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}

                </div>

              </Panel>

              <Panel title="Recent Online Examinations">

                {exams.length === 0 ? (
                  <p className="py-5 text-center text-sm text-slate-500">
                    No examinations created.
                  </p>
                ) : (
                  <div className="space-y-3">

                    {exams.slice(0, 5).map((exam) => (
                      <div
                        key={exam.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                      >

                        <div>
                          <h3 className="font-semibold">
                            {exam.exam_name}
                          </h3>

                          <p className="text-sm text-slate-500">
                            {exam.class_name} · {exam.subject_name}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void openQuestions(exam.id)
                          }
                          className={secondaryButton}
                        >
                          Manage
                        </button>

                      </div>
                    ))}

                  </div>
                )}

              </Panel>

            </>
          )}

          {/* ONLINE EXAMINATION */}

          {section === 'online_exam' && (
            <>

              <Panel title="Create New Online Examination">

                <form
                  onSubmit={handleCreateExam}
                  className="space-y-5"
                >

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">

                    <Field label="Examination Name">
                      <input
                        required
                        className={inputClass}
                        value={examForm.exam_name}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            exam_name: e.target.value,
                          })
                        }
                      />
                    </Field>

                    <Field label="Class">
                      <select
                        required
                        className={inputClass}
                        value={examForm.class_id}
                        onChange={(e) => {
                          const cid = e.target.value;

                          const firstSubject = subjects.find(
                            (s) => String(s.class_id) === cid
                          );

                          setExamForm({
                            ...examForm,
                            class_id: cid,
                            subject_id: firstSubject
                              ? String(firstSubject.id)
                              : '',
                          });
                        }}
                      >
                        <option value="">Select Class</option>

                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.class_name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Subject">
                      <select
                        required
                        className={inputClass}
                        value={examForm.subject_id}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            subject_id: e.target.value,
                          })
                        }
                      >
                        <option value="">Select Subject</option>

                        {classSubjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.subject_name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Examination Date">
                      <input
                        required
                        type="date"
                        className={inputClass}
                        value={examForm.exam_date}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            exam_date: e.target.value,
                          })
                        }
                      />
                    </Field>

                    <Field label="Start Time">
                      <input
                        required
                        type="time"
                        className={inputClass}
                        value={examForm.start_time}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            start_time: e.target.value,
                          })
                        }
                      />
                    </Field>

                    {([
                      ['duration_mins', 'Duration (Minutes)', 5],
                      ['total_marks', 'Maximum Marks', 1],
                      ['passing_marks', 'Passing Marks', 0],
                    ] as const).map(([key, label, min]) => (

                      <Field key={key} label={label}>

                        <input
                          required
                          type="number"
                          min={min}
                          className={inputClass}
                          value={examForm[key]}
                          onChange={(e) =>
                            setExamForm({
                              ...examForm,
                              [key]: e.target.value,
                            })
                          }
                        />

                      </Field>

                    ))}

                  </div>

                  <Field label="Examination Instructions">
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={examForm.instructions}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          instructions: e.target.value,
                        })
                      }
                    />
                  </Field>

                  <button
                    type="submit"
                    disabled={busy}
                    className={primaryButton}
                  >
                    <Plus size={18} />
                    Create Exam & Add Questions
                  </button>

                </form>

              </Panel>

              <Panel title="Manage Online Examinations">

                <div className="relative mb-4">

                  <Search
                    size={18}
                    className="absolute left-3 top-3 text-slate-400"
                  />

                  <input
                    className={`${inputClass} pl-10`}
                    placeholder="Search examination, class or subject"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />

                </div>

                <div className="overflow-x-auto">

                  <table className="w-full min-w-[850px] border-collapse text-sm">

                    <thead className="bg-[#694321] text-white">
                      <tr>
                        {[
                          'Examination',
                          'Class / Subject',
                          'Date',
                          'Questions',
                          'Attempts',
                          'Status',
                          'Actions',
                        ].map((h) => (
                          <th
                            key={h}
                            className="p-3 text-left"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>

                      {filteredExams.map((exam) => (

                        <tr
                          key={exam.id}
                          className="border-b hover:bg-slate-50"
                        >

                          <td className="p-3 font-semibold">
                            {exam.exam_name}
                          </td>

                          <td className="p-3">
                            {exam.class_name}
                            <br />
                            {exam.subject_name}
                          </td>

                          <td className="p-3">
                            {exam.exam_date}
                            <br />
                            {exam.start_time}
                          </td>

                          <td className="p-3">
                            {exam.question_count}
                          </td>

                          <td className="p-3">
                            {exam.attempt_count}
                          </td>

                          <td className="p-3">
                            <span
                              className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                exam.status === 'Published'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {exam.status}
                            </span>
                          </td>

                          <td className="p-3">

                            <div className="flex flex-wrap gap-2">

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void openQuestions(exam.id)
                                }
                                className="rounded border px-2 py-1 text-xs"
                              >
                                Questions
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void openEvaluate(exam.id)
                                }
                                className="rounded border px-2 py-1 text-xs"
                              >
                                Evaluate
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void updateExam(exam.id, {
                                    status:
                                      exam.status === 'Draft'
                                        ? 'Published'
                                        : 'Draft',
                                  })
                                }
                                className="rounded bg-[#694321] px-2 py-1 text-xs text-white"
                              >
                                {exam.status === 'Draft'
                                  ? 'Publish'
                                  : 'Unpublish'}
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    !exam.results_published &&
                                    exam.pending_eval_count > 0
                                  ) {
                                    showToast(
                                      'error',
                                      'Complete pending evaluations first.'
                                    );
                                    return;
                                  }

                                  void updateExam(exam.id, {
                                    results_published:
                                      !exam.results_published,
                                  });
                                }}
                                className="rounded bg-green-700 px-2 py-1 text-xs text-white"
                              >
                                {exam.results_published
                                  ? 'Hide Results'
                                  : 'Publish Results'}
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void deleteExam(exam.id)
                                }
                                className="rounded bg-red-50 p-2 text-red-600"
                                aria-label="Delete examination"
                              >
                                <Trash2 size={15} />
                              </button>

                            </div>

                          </td>

                        </tr>

                      ))}

                      {!filteredExams.length && (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-8 text-center text-slate-500"
                          >
                            No examinations found.
                          </td>
                        </tr>
                      )}

                    </tbody>

                  </table>

                </div>

              </Panel>

            </>
          )}

          {/* QUESTION BANK */}

          {section === 'questions' && activeExam && (
            <>

              <button
                type="button"
                onClick={() => navigate('online_exam')}
                className={secondaryButton}
              >
                Back to Examinations
              </button>

              <Panel title={`Add Questions — ${activeExam.exam_name}`}>

                <form
                  onSubmit={handleAddQuestion}
                  className="space-y-4"
                >

                  <div className="grid gap-4 md:grid-cols-4">

                    <Field label="Question Type">
                      <select
                        className={inputClass}
                        value={qForm.q_type}
                        onChange={(e) =>
                          setQForm({
                            ...qForm,
                            q_type: e.target.value as 'MCQ' | 'QA',
                          })
                        }
                      >
                        <option value="MCQ">MCQ</option>
                        <option value="QA">Descriptive Q&A</option>
                      </select>
                    </Field>

                    <Field label="Marks">
                      <input
                        required
                        type="number"
                        min="0.5"
                        step="0.5"
                        className={inputClass}
                        value={qForm.marks}
                        onChange={(e) =>
                          setQForm({
                            ...qForm,
                            marks: e.target.value,
                          })
                        }
                      />
                    </Field>

                    {qForm.q_type === 'MCQ' && (
                      <>

                        <Field label="Negative Marks">
                          <input
                            type="number"
                            min="0"
                            step="0.25"
                            className={inputClass}
                            value={qForm.negative_marks}
                            onChange={(e) =>
                              setQForm({
                                ...qForm,
                                negative_marks: e.target.value,
                              })
                            }
                          />
                        </Field>

                        <Field label="Correct Answer">
                          <select
                            className={inputClass}
                            value={qForm.correct_answer}
                            onChange={(e) =>
                              setQForm({
                                ...qForm,
                                correct_answer: e.target.value,
                              })
                            }
                          >
                            {['A', 'B', 'C', 'D'].map((option) => (
                              <option key={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        </Field>

                      </>
                    )}

                  </div>

                  <Field label="Question">
                    <textarea
                      required
                      rows={3}
                      className={inputClass}
                      value={qForm.question_text}
                      onChange={(e) =>
                        setQForm({
                          ...qForm,
                          question_text: e.target.value,
                        })
                      }
                    />
                  </Field>

                  {qForm.q_type === 'MCQ' ? (

                    <div className="grid gap-4 md:grid-cols-2">

                      {([
                        ['option_a', 'Option A'],
                        ['option_b', 'Option B'],
                        ['option_c', 'Option C'],
                        ['option_d', 'Option D'],
                      ] as const).map(([key, label]) => (

                        <Field key={key} label={label}>

                          <input
                            required={
                              key === 'option_a' ||
                              key === 'option_b'
                            }
                            className={inputClass}
                            value={qForm[key]}
                            onChange={(e) =>
                              setQForm({
                                ...qForm,
                                [key]: e.target.value,
                              })
                            }
                          />

                        </Field>

                      ))}

                    </div>

                  ) : (

                    <Field label="Model Answer">
                      <textarea
                        rows={4}
                        className={inputClass}
                        value={qForm.model_answer}
                        onChange={(e) =>
                          setQForm({
                            ...qForm,
                            model_answer: e.target.value,
                          })
                        }
                      />
                    </Field>

                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className={primaryButton}
                  >
                    <Plus size={18} />
                    Add Question
                  </button>

                </form>

              </Panel>

              <Panel title={`Question Bank (${questions.length})`}>

                <div className="mb-4 rounded-lg bg-[#faf6ef] p-3 text-sm font-semibold">

                  Allocated Marks: {
                    questions.reduce((sum, q) => sum + q.marks, 0)
                  } / {activeExam.total_marks}

                </div>

                <div className="space-y-3">

                  {questions.map((q, index) => (

                    <div
                      key={q.id}
                      className="flex items-start justify-between gap-4 rounded-lg border p-4"
                    >

                      <div>

                        <h3 className="font-semibold">
                          Q{index + 1}. {q.question_text}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          {q.q_type} · {q.marks} Marks
                        </p>

                        {q.q_type === 'MCQ' ? (

                          <div className="mt-3 space-y-1 text-sm">

                            <p>A. {q.option_a}</p>
                            <p>B. {q.option_b}</p>

                            {q.option_c && <p>C. {q.option_c}</p>}
                            {q.option_d && <p>D. {q.option_d}</p>}

                            <p className="font-semibold text-green-700">
                              Correct Answer: {q.correct_answer}
                            </p>

                          </div>

                        ) : (

                          <p className="mt-2 text-sm">
                            Model Answer: {q.model_answer || 'Manual evaluation'}
                          </p>

                        )}

                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteQuestion(q.id)}
                        className="rounded-lg bg-red-50 p-2 text-red-600"
                        aria-label="Delete question"
                      >
                        <Trash2 size={18} />
                      </button>

                    </div>

                  ))}

                </div>

              </Panel>

            </>
          )}

          {/* EVALUATION */}

          {section === 'evaluate' && activeExam && (
            <>

              <button
                type="button"
                onClick={() => navigate('online_exam')}
                className={secondaryButton}
              >
                Back to Examinations
              </button>

              <Panel title={`Evaluate Answers — ${activeExam.exam_name}`}>

                <div className="space-y-5">

                  {attempts.map((attempt) => (

                    <div
                      key={attempt.id}
                      className="rounded-xl border p-5"
                    >

                      <div className="mb-4 border-b pb-4">

                        <h3 className="font-bold">
                          {attempt.student_name}
                        </h3>

                        <p className="text-sm text-slate-500">
                          Admission No: {attempt.admission_no}
                        </p>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">

                          <p>MCQ: {attempt.mcq_score}</p>
                          <p>Descriptive: {attempt.descriptive_score}</p>
                          <p>Total: {attempt.total_score}</p>
                          <p>Grade: {attempt.grade}</p>
                          <p>Percentage: {attempt.percentage}%</p>
                          <p>Result: {attempt.pass_status}</p>
                          <p>Status: {attempt.eval_status}</p>

                        </div>

                      </div>

                      {questions
                        .filter((q) => q.q_type === 'QA')
                        .map((q) => {

                          const response = attempt.responses.find(
                            (r) => r.question_id === q.id
                          );

                          return (

                            <div
                              key={q.id}
                              className="mb-4 rounded-lg bg-slate-50 p-4"
                            >

                              <h4 className="font-semibold">
                                {q.question_text}
                              </h4>

                              <p className="mt-2 text-sm">
                                Maximum Marks: {q.marks}
                              </p>

                              <p className="mt-2 whitespace-pre-wrap text-sm">
                                Student Answer: {
                                  response?.student_response ||
                                  'No response'
                                }
                              </p>

                              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">
                                Model Answer: {q.model_answer}
                              </p>

                              <div className="mt-3 max-w-40">

                                <Field label="Award Marks">

                                  <input
                                    type="number"
                                    min="0"
                                    max={q.marks}
                                    step="0.5"
                                    className={inputClass}
                                    value={
                                      qaScores[attempt.id]?.[q.id] ??
                                      String(response?.marks_awarded ?? 0)
                                    }
                                    onChange={(e) =>
                                      setQaScores((prev) => ({
                                        ...prev,
                                        [attempt.id]: {
                                          ...(prev[attempt.id] || {}),
                                          [q.id]: e.target.value,
                                        },
                                      }))
                                    }
                                  />

                                </Field>

                              </div>

                            </div>

                          );

                        })}

                      {(questions || []).some((q) => q.q_type === 'QA') ? (

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void saveEvaluation(attempt)
                          }
                          className={primaryButton}
                        >
                          <Send size={16} />
                          Save Evaluation
                        </button>

                      ) : (

                        <p className="text-sm font-semibold text-green-700">
                          Objective questions are auto-evaluated.
                        </p>

                      )}

                    </div>

                  ))}

                  {!attempts.length && (
                    <p className="p-6 text-center text-sm text-slate-500">
                      No student submissions available.
                    </p>
                  )}

                </div>

              </Panel>

            </>
          )}

          {/* PASSWORD MANAGEMENT */}

          {section === 'password' && (

            <div className="mx-auto max-w-2xl">

              <Panel title="Change Examination Controller Password">

                <div className="mb-5 flex items-center gap-3 rounded-xl bg-[#faf6ef] p-4">

                  <LockKeyhole className="h-8 w-8 text-[#956c37]" />

                  <div>
                    <h3 className="font-bold text-[#694321]">
                      Account Security
                    </h3>

                    <p className="text-sm text-slate-500">
                      Update your existing login password.
                    </p>
                  </div>

                </div>

                <form
                  onSubmit={changePassword}
                  className="space-y-5"
                >

                  <Field label="Current Password">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className={inputClass}
                      value={currentPassword}
                      onChange={(e) =>
                        setCurrentPassword(e.target.value)
                      }
                    />
                  </Field>

                  <Field label="New Password">
                    <input
                      required
                      minLength={8}
                      maxLength={128}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={inputClass}
                      value={newPassword}
                      onChange={(e) =>
                        setNewPassword(e.target.value)
                      }
                    />
                  </Field>

                  <Field label="Confirm New Password">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={inputClass}
                      value={confirmPassword}
                      onChange={(e) =>
                        setConfirmPassword(e.target.value)
                      }
                    />
                  </Field>

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    className="flex items-center gap-2 text-sm text-slate-600"
                  >

                    {showPassword
                      ? <EyeOff size={17} />
                      : <Eye size={17} />}

                    {showPassword
                      ? 'Hide Password'
                      : 'Show Password'}

                  </button>

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="submit"
                      disabled={busy}
                      className={primaryButton}
                    >
                      <LockKeyhole size={17} />

                      {busy
                        ? 'Updating...'
                        : 'Update Password'}

                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                      }}
                      className={secondaryButton}
                    >
                      Clear
                    </button>

                  </div>

                </form>

              </Panel>

            </div>

          )}

          {/* REMAINING EXAMINATION MODULES */}

          {(needsExam || section==='pdf_settings' || section==='grading') && <Panel title="Select Examination">
            {offlineError && <p role="alert" className="text-red-700">{offlineError}</p>}
            <select className={inputClass} value={offlineId??''} disabled={offlineLoading} onChange={e=>setOfflineId(e.target.value?Number(e.target.value):null)}>
              <option value="">{needsExam?'Select examination':'Default school settings'}</option>
              {offlineExams.map(x=><option key={x.id} value={x.id}>{x.exam_name} — {x.session_year} ({x.status})</option>)}
            </select>
            {needsExam&&!offlineId&&!offlineLoading&&<p className="mt-2 text-sm">Select an examination or create one first.</p>}
          </Panel>}
          {renderOffline()}

          {/* FOOTER */}

          <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-500">

            ROY SCHOOL PORTAL
            <span className="mx-2">•</span>
            Examination Management System

          </footer>

        </main>

      </div>

    </div>
  );
};

export default ExamControllerDashboard;