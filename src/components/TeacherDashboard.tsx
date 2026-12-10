import React, { useEffect, useState } from 'react';

import {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  FileUp,
  NotebookPen,
  Users,
  GraduationCap,
  CalendarDays,
  CalendarPlus,
  BarChart3,
  Clock,
  LockKeyhole,
  Search,
  Printer,
  RefreshCw,
  Menu,
  X,
  ChevronRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Trash2,
  Pencil,
  Save
} from 'lucide-react';

import { apiRequest } from '../lib/api';

interface TeacherDashboardPayload {
  assignments: {
    id: number;
    class_id: number;
    class_name: string;
    subject_id: number;
    subject_name: string;
    subject_code: string;
    timetable_slot: string;
    is_class_teacher: number;
    note: string;
  }[];

  students: {
    id: number;
    admission_no: string;
    full_name: string;
    class_id: number;
    class_name: string;
    roll_no: string;
  }[];

  homeworks: {
    id: number;
    title: string;
    description: string;
    due_date: string;
    class_name: string;
    subject_name: string;
    submission_count: number;
  }[];

  materials: {
    id: number;
    title: string;
    resource_link_or_note: string;
    attachment_path: string;
    class_name: string;
    subject_name: string;
    created_at: string;
  }[];
}

interface AttendanceRow {
  student_id: number;
  admission_no: string;
  full_name: string;
  roll_no: string;
  status: string;
}

interface Holiday {
  id: number;
  class_id: number;
  holiday_date: string;
  holiday_name: string;
}

interface ReportRow {
  student_id: number;
  admission_no: string;
  full_name: string;
  roll_no: string;
  total_days: number;
  present_days: number;
  absent_days: number;
  late_days: number;
  percentage: number | null;
}

interface AttendanceReport {
  records: ReportRow[];
  holidays: Holiday[];
  total_holidays: number;
  from: string;
  to: string;
}

type TeacherSection =
  | 'overview'
  | 'assignments'
  | 'students'
  | 'timetable'
  | 'attendance'
  | 'holidays'
  | 'monthly'
  | 'yearly'
  | 'homework'
  | 'materials'
  | 'examinations'
  | 'theory_marks'
  | 'practical_marks'
  | 'cross_list'
  | 'marks_status'
  | 'password';

const localDate = () => {
  const d = new Date();

  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
};

export const TeacherDashboard: React.FC<{
  showToast: (
    type: 'success' | 'error',
    text: string
  ) => void;
}> = ({ showToast }) => {

  // GENERAL STATES

  const [section, setSection] =
    useState<TeacherSection>('overview');

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [data, setData] =
    useState<TeacherDashboardPayload | null>(null);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');

  const [studentClassId, setStudentClassId] =
    useState(0);

  // ATTENDANCE STATES

  const [attClassId, setAttClassId] =
    useState(0);

  const [attDate, setAttDate] =
    useState(localDate());

  const [attEntries, setAttEntries] =
    useState<AttendanceRow[]>([]);

  const [attendanceLoading, setAttendanceLoading] =
    useState(false);

  const [attendanceBusy, setAttendanceBusy] =
    useState(false);

  const [currentHoliday, setCurrentHoliday] =
    useState<Holiday | null>(null);

  const [attendanceRefresh, setAttendanceRefresh] =
    useState(0);

  // HOLIDAY STATES

  const [holidays, setHolidays] =
    useState<Holiday[]>([]);

  const [holidayDate, setHolidayDate] =
    useState(localDate());

  const [holidayName, setHolidayName] =
    useState('');

  const [holidayBusy, setHolidayBusy] =
    useState(false);

  const [holidayLoading, setHolidayLoading] =
    useState(false);

  const [editingHoliday, setEditingHoliday] =
    useState(false);

  // REPORT STATES

  const [reportMonth, setReportMonth] =
    useState(localDate().slice(0, 7));

  const [reportYear, setReportYear] =
    useState(new Date().getFullYear());

  const [report, setReport] =
    useState<AttendanceReport | null>(null);

  const [reportBusy, setReportBusy] =
    useState(false);

  // HOMEWORK STATES

  const [homeworkBusy, setHomeworkBusy] =
    useState(false);

  const [hwForm, setHwForm] = useState({
    class_id: '',
    subject_id: '',
    title: '',
    description: '',
    due_date: localDate()
  });

  // STUDY MATERIAL STATES

  const [materialBusy, setMaterialBusy] =
    useState(false);

  const [matForm, setMatForm] = useState({
    class_id: '',
    subject_id: '',
    title: '',
    resource_link_or_note: ''
  });

  const [matFile, setMatFile] =
    useState<File | null>(null);

  const [fileKey, setFileKey] =
    useState(0);

  // PASSWORD STATES

  const [currentPassword, setCurrentPassword] =
    useState('');

  const [newPassword, setNewPassword] =
    useState('');

  const [confirmPassword, setConfirmPassword] =
    useState('');

  const [showPassword, setShowPassword] =
    useState(false);

  const [passwordBusy, setPasswordBusy] =
    useState(false);

  // DESIGN CLASSES

  const cardClass =
    'rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6';

  const inputClass =
    'w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#95652f] focus:ring-2 focus:ring-amber-100';

  const primaryButton =
    'rounded-lg bg-[#694321] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4b2e18] disabled:cursor-not-allowed disabled:opacity-50';

  const secondaryButton =
    'rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50';

  const tableHead =
    'bg-[#694321] text-left text-xs font-semibold uppercase text-white';

  const busy =
    attendanceBusy ||
    holidayBusy ||
    reportBusy ||
    homeworkBusy ||
    materialBusy ||
    passwordBusy;

  // LOAD DASHBOARD

  const loadDashboard = async () => {

    setLoading(true);

    try {

      const res =
        await apiRequest<TeacherDashboardPayload>(
          '/api/teacher/dashboard'
        );

      setData(res);

      const first = res.assignments[0];

      setAttClassId(previous =>
        res.assignments.some(
          a => a.class_id === previous
        )
          ? previous
          : first?.class_id || 0
      );

      setHwForm(previous =>
        res.assignments.some(a =>
          String(a.class_id) === previous.class_id &&
          String(a.subject_id) === previous.subject_id
        )
          ? previous
          : {
              ...previous,
              class_id: first
                ? String(first.class_id)
                : '',
              subject_id: first
                ? String(first.subject_id)
                : ''
            }
      );

      setMatForm(previous =>
        res.assignments.some(a =>
          String(a.class_id) === previous.class_id &&
          String(a.subject_id) === previous.subject_id
        )
          ? previous
          : {
              ...previous,
              class_id: first
                ? String(first.class_id)
                : '',
              subject_id: first
                ? String(first.subject_id)
                : ''
            }
      );

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setLoading(false);

    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // DASHBOARD DATA

  const assignments = data?.assignments || [];
  const students = data?.students || [];
  const homeworks = data?.homeworks || [];
  const materials = data?.materials || [];

  const uniqueClasses = Array.from(
    new Map(
      assignments.map(a => [
        a.class_id,
        {
          id: a.class_id,
          name: a.class_name
        }
      ])
    ).values()
  );

  const uniqueStudents = Array.from(
    new Map(
      students.map(s => [s.id, s])
    ).values()
  );

  const uniqueSubjects = new Set(
    assignments.map(a => a.subject_id)
  ).size;

  const totalSubmissions = homeworks.reduce(
    (sum, h) => sum + Number(h.submission_count || 0),
    0
  );

  const selectedClassName =
    uniqueClasses.find(
      c => c.id === attClassId
    )?.name || '';

  const filteredStudents = uniqueStudents.filter(s => {

    const query = search.trim().toLowerCase();

    return (
      (!studentClassId ||
        s.class_id === studentClassId) &&
      (
        s.full_name.toLowerCase().includes(query) ||
        s.admission_no.toLowerCase().includes(query) ||
        String(s.roll_no || '').includes(query)
      )
    );

  });

  const filteredAttendance = attEntries.filter(s => {

    const query = search.trim().toLowerCase();

    return (
      s.full_name.toLowerCase().includes(query) ||
      s.admission_no.toLowerCase().includes(query) ||
      String(s.roll_no || '').includes(query)
    );

  });

  const classOptions = uniqueClasses.map(c => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  ));

  const assignmentOptions = assignments.map(a => (
    <option
      key={a.id}
      value={`${a.class_id}:${a.subject_id}`}
    >
      {a.class_name} — {a.subject_name}
    </option>
  ));

  // LOAD DAILY ATTENDANCE

  useEffect(() => {

    let cancelled = false;

    setAttEntries([]);
    setCurrentHoliday(null);

    if (
      section !== 'attendance' ||
      !attClassId ||
      !attDate
    ) {
      setAttendanceLoading(false);
      return;
    }

    setAttendanceLoading(true);

    apiRequest<{
      records: AttendanceRow[];
      holiday: Holiday | null;
    }>(
      `/api/teacher/attendance?class_id=${attClassId}&att_date=${encodeURIComponent(attDate)}`
    )
      .then(res => {

        if (!cancelled) {

          setAttEntries(res.records || []);
          setCurrentHoliday(res.holiday || null);

        }

      })
      .catch(err => {

        if (!cancelled) {
          showToast('error', err.message);
        }

      })
      .finally(() => {

        if (!cancelled) {
          setAttendanceLoading(false);
        }

      });

    return () => {
      cancelled = true;
    };

  }, [
    section,
    attClassId,
    attDate,
    attendanceRefresh
  ]);

  // ATTENDANCE COUNTS

  const presentCount = attEntries.filter(
    r => r.status === 'Present'
  ).length;

  const absentCount = attEntries.filter(
    r => r.status === 'Absent'
  ).length;

  const lateCount = attEntries.filter(
    r => r.status === 'Late'
  ).length;

  const unmarkedCount =
    attEntries.length -
    presentCount -
    absentCount -
    lateCount;

  // MARK ALL STUDENTS

  const markAllAttendance = (status: string) => {

    if (
      attendanceBusy ||
      attendanceLoading ||
      currentHoliday
    ) return;

    setAttEntries(previous =>
      previous.map(student => ({
        ...student,
        status
      }))
    );

  };

  // SAVE ATTENDANCE

  const saveAttendance = async () => {

    if (
      attendanceBusy ||
      attendanceLoading ||
      !attClassId ||
      !attDate ||
      !attEntries.length ||
      currentHoliday
    ) return;

    if (
      attEntries.some(r =>
        !['Present', 'Absent', 'Late'].includes(r.status)
      )
    ) {

      showToast(
        'error',
        'Mark attendance for every student.'
      );

      return;

    }

    setAttendanceBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>('/api/teacher/attendance', {

        method: 'POST',

        body: JSON.stringify({

          class_id: attClassId,

          att_date: attDate,

          entries: attEntries.map(r => ({
            student_id: r.student_id,
            status: r.status
          }))

        })

      });

      showToast('success', res.message);

      setAttendanceRefresh(v => v + 1);

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setAttendanceBusy(false);

    }
  };

  // LOAD HOLIDAYS

  useEffect(() => {

    let cancelled = false;

    setHolidays([]);

    if (
      section !== 'holidays' ||
      !attClassId
    ) {
      setHolidayLoading(false);
      return;
    }

    setHolidayLoading(true);

    apiRequest<{ holidays: Holiday[] }>(
      `/api/teacher/holidays?class_id=${attClassId}`
    )
      .then(res => {

        if (!cancelled) {
          setHolidays(res.holidays || []);
        }

      })
      .catch(err => {

        if (!cancelled) {
          showToast('error', err.message);
        }

      })
      .finally(() => {

        if (!cancelled) {
          setHolidayLoading(false);
        }

      });

    return () => {
      cancelled = true;
    };

  }, [
    section,
    attClassId,
    attendanceRefresh
  ]);

  // SAVE HOLIDAY

  const saveHoliday = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    if (holidayBusy || holidayLoading) return;

    if (
      !attClassId ||
      !holidayDate ||
      !holidayName.trim()
    ) {

      showToast(
        'error',
        'Select class, holiday date and holiday name.'
      );

      return;

    }

    if (!window.confirm(
      `Save ${holidayName} as a holiday for ${selectedClassName}?`
    )) return;

    setHolidayBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>('/api/teacher/holidays', {

        method: 'POST',

        body: JSON.stringify({
          class_id: attClassId,
          holiday_date: holidayDate,
          holiday_name: holidayName.trim()
        })

      });

      showToast('success', res.message);

      setHolidayName('');
      setEditingHoliday(false);
      setAttendanceRefresh(v => v + 1);

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setHolidayBusy(false);

    }
  };

  // EDIT HOLIDAY

  const editHoliday = (holiday: Holiday) => {

    setHolidayDate(holiday.holiday_date);
    setHolidayName(holiday.holiday_name);
    setEditingHoliday(true);

  };

  // DELETE HOLIDAY

  const deleteHoliday = async (id: number) => {

    if (holidayBusy) return;

    if (!window.confirm(
      'Delete this holiday? Existing attendance for this date will count again.'
    )) return;

    setHolidayBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>(`/api/teacher/holidays/${id}`, {

        method: 'DELETE'

      });

      showToast('success', res.message);

      setEditingHoliday(false);
      setHolidayName('');
      setAttendanceRefresh(v => v + 1);

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setHolidayBusy(false);

    }
  };

  // CLEAR PREVIOUS REPORT

  useEffect(() => {

    setReport(null);

  }, [
    section,
    attClassId,
    reportMonth,
    reportYear,
    attendanceRefresh
  ]);

  // GENERATE ATTENDANCE REPORT

  const generateReport = async () => {

    if (!attClassId || reportBusy) return;

    let from = '';
    let to = '';

    if (section === 'monthly') {

      if (!/^\d{4}-\d{2}$/.test(reportMonth)) {

        showToast('error', 'Select a valid month.');

        return;

      }

      const [year, month] =
        reportMonth.split('-').map(Number);

      if (
        month < 1 ||
        month > 12 ||
        year < 2000 ||
        year > 2100
      ) {

        showToast('error', 'Invalid report month.');

        return;

      }

      const lastDay =
        new Date(year, month, 0).getDate();

      from = `${reportMonth}-01`;
      to = `${reportMonth}-${lastDay}`;

    } else {

      if (
        !Number.isInteger(reportYear) ||
        reportYear < 2000 ||
        reportYear > 2100
      ) {

        showToast('error', 'Select a valid year.');

        return;

      }

      from = `${reportYear}-01-01`;
      to = `${reportYear}-12-31`;

    }

    setReportBusy(true);
    setReport(null);

    try {

      const res =
        await apiRequest<AttendanceReport>(
          `/api/teacher/attendance/report?class_id=${attClassId}&from=${from}&to=${to}`
        );

      setReport(res);

      showToast(
        'success',
        'Attendance report generated successfully.'
      );

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setReportBusy(false);

    }
  };

  const totalRecordedDays = report?.records.reduce(
    (sum, r) => sum + r.total_days,
    0
  ) || 0;

  const totalPresentDays = report?.records.reduce(
    (sum, r) => sum + r.present_days + r.late_days,
    0
  ) || 0;

  const classAttendancePercentage =
    totalRecordedDays
      ? (
          totalPresentDays *
          100 /
          totalRecordedDays
        ).toFixed(2)
      : 'N/A';

  // ASSIGN HOMEWORK

  const assignHomework = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    if (homeworkBusy) return;

    if (
      !hwForm.class_id ||
      !hwForm.subject_id ||
      !hwForm.title.trim() ||
      !hwForm.due_date
    ) {

      showToast('error', 'Complete all required fields.');

      return;

    }

    setHomeworkBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>('/api/teacher/homeworks', {

        method: 'POST',

        body: JSON.stringify({

          ...hwForm,

          class_id: Number(hwForm.class_id),

          subject_id: Number(hwForm.subject_id)

        })

      });

      showToast('success', res.message);

      setHwForm(previous => ({
        ...previous,
        title: '',
        description: ''
      }));

      await loadDashboard();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setHomeworkBusy(false);

    }
  };

  // UPLOAD STUDY MATERIAL

  const uploadMaterial = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    if (materialBusy) return;

    if (
      !matForm.class_id ||
      !matForm.subject_id ||
      !matForm.title.trim()
    ) {

      showToast('error', 'Complete all required fields.');

      return;

    }

    if (
      !matFile &&
      !matForm.resource_link_or_note.trim()
    ) {

      showToast(
        'error',
        'Add study notes, link or attachment.'
      );

      return;

    }

    setMaterialBusy(true);

    try {

      const fd = new FormData();

      fd.append('class_id', matForm.class_id);

      fd.append('subject_id', matForm.subject_id);

      fd.append('title', matForm.title);

      fd.append(
        'resource_link_or_note',
        matForm.resource_link_or_note
      );

      if (matFile) {

        fd.append('attachment', matFile);

      }

      const res = await apiRequest<{
        message: string;
      }>('/api/teacher/materials', {

        method: 'POST',

        body: fd

      });

      showToast('success', res.message);

      setMatForm(previous => ({
        ...previous,
        title: '',
        resource_link_or_note: ''
      }));

      setMatFile(null);

      setFileKey(v => v + 1);

      await loadDashboard();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setMaterialBusy(false);

    }
  };

  // CHANGE PASSWORD

  const clearPasswords = () => {

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);

  };

  const changePassword = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    if (passwordBusy) return;

    if (!currentPassword) {

      showToast('error', 'Enter current password.');

      return;

    }

    if (
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {

      showToast(
        'error',
        'Password must contain 8 to 128 characters.'
      );

      return;

    }

    if (newPassword === currentPassword) {

      showToast('error', 'Choose a different password.');

      return;

    }

    if (newPassword !== confirmPassword) {

      showToast('error', 'Passwords do not match.');

      return;

    }

    setPasswordBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>('/api/auth/change-password', {

        method: 'POST',

        body: JSON.stringify({

          current_password: currentPassword,

          new_password: newPassword

        })

      });

      showToast('success', res.message);

      clearPasswords();

    } catch (err) {

      showToast('error', (err as Error).message);

    } finally {

      setPasswordBusy(false);

    }
  };

  // SAFE ATTACHMENT LINK

  const safeLink = (value: string) => {

    try {

      const url = new URL(
        value,
        window.location.origin
      );

      return ['http:', 'https:'].includes(url.protocol)
        ? url.href
        : undefined;

    } catch {

      return undefined;

    }
  };

  // NAVIGATION ITEMS

  const navItems = [

    {
      id: 'overview' as const,
      label: 'Dashboard',
      icon: LayoutDashboard
    },

    {
      id: 'assignments' as const,
      label: 'Assigned Classes',
      icon: GraduationCap
    },

    {
      id: 'students' as const,
      label: 'Student Directory',
      icon: Users
    },

    {
      id: 'timetable' as const,
      label: 'My Timetable',
      icon: CalendarDays
    },

    {
      id: 'attendance' as const,
      label: 'Daily Attendance',
      icon: ClipboardCheck
    },

    {
      id: 'holidays' as const,
      label: 'Holiday Entry',
      icon: CalendarPlus
    },

    {
      id: 'monthly' as const,
      label: 'Monthly Attendance Report',
      icon: CalendarDays
    },

    {
      id: 'yearly' as const,
      label: 'Yearly Attendance Report',
      icon: BarChart3
    },

    {
      id: 'homework' as const,
      label: 'Homework Management',
      icon: NotebookPen
    },

    {
      id: 'materials' as const,
      label: 'Study Materials',
      icon: BookOpen
    },

    { id: 'examinations' as const, label: 'Examination Schedule', icon: CalendarDays },
    { id: 'theory_marks' as const, label: 'Theory Marks Entry', icon: NotebookPen },
    { id: 'practical_marks' as const, label: 'Practical Marks Entry', icon: NotebookPen },
    { id: 'cross_list' as const, label: 'Subject Cross List', icon: Printer },
    { id: 'marks_status' as const, label: 'Marks Submission Status', icon: ClipboardCheck },
    {
      id: 'password' as const,
      label: 'Change Password',
      icon: LockKeyhole
    }

  ];

  const navigate = (next: TeacherSection) => {

    if (busy) return;

    if (section === 'password') {
      clearPasswords();
    }

    if (section === 'holidays') {
      setHolidayName('');
      setEditingHoliday(false);
    }

    setSearch('');
    setSection(next);
    setSidebarOpen(false);

  };

  const activeTitle =
    navItems.find(item => item.id === section)?.label ||
    'Dashboard';

  const stats = [

    {
      label: 'Assigned Classes',
      value: uniqueClasses.length,
      icon: GraduationCap
    },

    {
      label: 'Total Students',
      value: uniqueStudents.length,
      icon: Users
    },

    {
      label: 'Assigned Subjects',
      value: uniqueSubjects,
      icon: BookOpen
    },

    {
      label: 'Homework Assigned',
      value: homeworks.length,
      icon: NotebookPen
    },

    {
      label: 'Study Materials',
      value: materials.length,
      icon: FileUp
    },

    {
      label: 'Homework Submissions',
      value: totalSubmissions,
      icon: ClipboardCheck
    }

  ];

  // LOADING SCREEN

  if (loading && !data) {

    return (

      <div className="flex min-h-[400px] items-center justify-center">

        <div className="text-center">

          <RefreshCw className="mx-auto h-10 w-10 animate-spin text-[#694321]" />

          <h2 className="mt-4 font-bold">
            Loading Teacher Dashboard
          </h2>

        </div>

      </div>

    );
  }

  if (!data) {

    return (

      <div className="space-y-4 p-10 text-center">

        <h2 className="font-bold">
          Unable to load Teacher Dashboard.
        </h2>

        <button
          onClick={loadDashboard}
          className={primaryButton}
        >
          Try Again
        </button>

      </div>

    );
  }

  return (

    <div className="min-h-screen bg-[#f1f2f4] text-gray-800">

      {/* PRINT SETTINGS */}

      <style>{`

        @media print {

          body * {
            visibility: hidden;
          }

          #teacher-print-area,
          #teacher-print-area * {
            visibility: visible;
          }

          #teacher-print-area {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 0 !important;
            margin: 0 !important;
            background: white;
          }

          .teacher-no-print {
            display: none !important;
          }

          #teacher-print-area table {
            width: 100%;
            border-collapse: collapse;
          }

          #teacher-print-area th,
          #teacher-print-area td {
            border: 1px solid #999;
          }

          #teacher-print-area tr {
            break-inside: avoid;
          }

          #teacher-print-area thead {
            display: table-header-group;
          }

        }

      `}</style>

      {/* TOP HEADER */}

      <header className="teacher-no-print border-b-4 border-[#c99a50] bg-[#694321] px-5 py-4 text-white">

        <div className="flex items-center justify-between gap-4">

          <div className="flex items-center gap-3">

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-lg bg-white/10 p-2 lg:hidden"
              aria-label="Toggle navigation"
            >

              {sidebarOpen
                ? <X size={24} />
                : <Menu size={24} />}

            </button>

            <div className="rounded-xl border border-amber-300 bg-[#382414] p-3">

              <GraduationCap className="h-8 w-8 text-amber-300" />

            </div>

            <div>

              <h1 className="text-xl font-bold sm:text-2xl">
                ROY SCHOOL PORTAL
              </h1>

              <p className="text-xs text-amber-100">
                Faculty & Teacher Management System
              </p>

            </div>

          </div>

          <div className="hidden text-right sm:block">

            <p className="font-bold">
              Teacher Account
            </p>

            <p className="text-xs text-amber-100">
              Faculty Portal
            </p>

          </div>

        </div>

      </header>

      <div className="flex min-h-screen">

        {/* SIDEBAR */}

        <aside className={`
          teacher-no-print
          ${sidebarOpen ? 'block' : 'hidden'}
          fixed bottom-0 left-0 top-0 z-40
          w-72 overflow-y-auto border-r bg-white
          shadow-xl lg:static lg:block lg:w-64
          lg:shrink-0 lg:shadow-none
        `}>

          <div className="p-4">

            <div className="mb-5 rounded-xl bg-gradient-to-br from-[#392414] to-[#80552e] p-5 text-white">

              <div className="flex justify-between">

                <GraduationCap className="h-10 w-10 text-amber-300" />

                <button
                  onClick={() => setSidebarOpen(false)}
                  className="lg:hidden"
                  aria-label="Close navigation"
                >
                  <X />
                </button>

              </div>

              <h2 className="mt-3 text-lg font-bold">
                Teacher Portal
              </h2>

              <p className="text-xs text-amber-100">
                Faculty Management
              </p>

              <p className="mt-4 text-xs">
                Account Active
              </p>

            </div>

            <p className="mb-3 px-3 text-xs font-bold uppercase text-gray-400">
              Main Navigation
            </p>

            <nav className="space-y-1">

              {navItems.map(item => {

                const Icon = item.icon;

                return (

                  <button
                    key={item.id}
                    disabled={busy}
                    onClick={() => navigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3.5 text-left text-sm font-semibold ${
                      section === item.id
                        ? 'bg-[#694321] text-white'
                        : 'text-gray-600 hover:bg-amber-50'
                    }`}
                  >

                    <Icon className="h-5 w-5 shrink-0" />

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

            <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4">

              <ShieldCheck className="mb-2 text-[#694321]" />

              <h3 className="text-sm font-bold">
                Secure Faculty Portal
              </h3>

              <p className="mt-2 text-xs text-gray-600">
                Manage your assigned classes, subjects
                and academic records.
              </p>

            </div>

          </div>

        </aside>

        {sidebarOpen && (

          <div
            onClick={() => setSidebarOpen(false)}
            className="teacher-no-print fixed inset-0 z-30 bg-black/40 lg:hidden"
          />

        )}

        {/* MAIN CONTENT */}

        <main
          id="teacher-print-area"
          className="min-w-0 flex-1 space-y-6 p-4 lg:p-6"
        >

          <div className="teacher-no-print flex flex-wrap items-center justify-between gap-3">

            <div>

              <p className="text-xs text-gray-500">
                Teacher Portal / {activeTitle}
              </p>

              <h2 className="mt-2 text-2xl font-bold text-[#694321]">
                {activeTitle}
              </h2>

            </div>

            <button
              disabled={loading || busy}
              onClick={() => {
                loadDashboard();
                setAttendanceRefresh(v => v + 1);
              }}
              className={secondaryButton}
            >

              <RefreshCw
                className={`mr-2 inline h-4 w-4 ${
                  loading ? 'animate-spin' : ''
                }`}
              />

              Refresh

            </button>

          </div>

          {/* DASHBOARD OVERVIEW */}

          {section === 'overview' && (

            <>

              <div className="rounded-2xl border-b-4 border-[#c99a50] bg-gradient-to-r from-[#21150d] via-[#52351e] to-[#95652f] p-8 text-white shadow-lg">

                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Faculty Dashboard
                </p>

                <h2 className="mt-3 text-4xl font-bold">
                  Welcome, Teacher
                </h2>

                <p className="mt-3 text-sm text-amber-100">
                  Manage attendance, holidays, reports,
                  homework and academic activities.
                </p>

                <p className="mt-5 text-sm">

                  <CalendarDays className="mr-2 inline h-4 w-4" />

                  {new Date().toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}

                </p>

              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                {stats.map(stat => {

                  const Icon = stat.icon;

                  return (

                    <div
                      key={stat.label}
                      className="rounded-xl border-b-4 border-[#c99a50] bg-[#252525] p-5 text-white"
                    >

                      <div className="flex justify-between">

                        <div>

                          <p className="text-xs font-bold uppercase text-amber-200">
                            {stat.label}
                          </p>

                          <h3 className="mt-3 text-3xl font-bold">
                            {stat.value}
                          </h3>

                        </div>

                        <div className="rounded-xl bg-[#694321] p-3">

                          <Icon className="h-6 w-6 text-amber-200" />

                        </div>

                      </div>

                    </div>

                  );

                })}

              </div>

              <section className={cardClass}>

                <h2 className="mb-5 border-b pb-4 text-lg font-bold text-[#694321]">
                  Quick Access Modules
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                  {navItems
                    .filter(item => item.id !== 'overview')
                    .map(item => {

                      const Icon = item.icon;

                      return (

                        <button
                          key={item.id}
                          onClick={() => navigate(item.id)}
                          className="flex items-center gap-4 rounded-xl border p-4 text-left hover:border-amber-400 hover:bg-amber-50"
                        >

                          <div className="rounded-xl bg-[#694321] p-3 text-white">

                            <Icon className="h-6 w-6" />

                          </div>

                          <div className="flex-1">

                            <h3 className="text-sm font-bold">
                              {item.label}
                            </h3>

                            <p className="mt-1 text-xs text-gray-500">
                              Open Module
                            </p>

                          </div>

                          <ChevronRight size={16} />

                        </button>

                      );

                    })}

                </div>

              </section>

              <section className={cardClass}>

                <h2 className="mb-4 border-b pb-3 font-bold text-[#694321]">
                  Recent Homework
                </h2>

                {homeworks.slice(0, 5).map(h => (

                  <div
                    key={h.id}
                    className="flex flex-wrap justify-between gap-3 border-b py-4"
                  >

                    <div>

                      <p className="font-semibold">
                        {h.title}
                      </p>

                      <p className="text-xs text-gray-500">
                        {h.class_name} — {h.subject_name}
                      </p>

                      <p className="text-xs">
                        Due: {h.due_date}
                      </p>

                    </div>

                    <span className="rounded-lg bg-green-50 p-2 text-sm text-green-700">
                      {h.submission_count} Submitted
                    </span>

                  </div>

                ))}

                {!homeworks.length && (
                  <p>No homework assigned yet.</p>
                )}

              </section>

            </>

          )}

          {/* ASSIGNED CLASSES */}

          {section === 'assignments' && (

            <section className={cardClass}>

              <h2 className="mb-5 border-b pb-4 text-lg font-bold text-[#694321]">
                My Assigned Classes & Subjects
              </h2>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                {assignments.map(a => (

                  <div
                    key={a.id}
                    className="overflow-hidden rounded-xl border"
                  >

                    <div className="bg-[#694321] p-4 text-white">

                      <h3 className="text-lg font-bold">
                        {a.class_name}
                      </h3>

                      <p className="text-sm text-amber-100">
                        {a.subject_name}
                      </p>

                    </div>

                    <div className="space-y-3 p-4 text-sm">

                      <p>
                        <strong>Subject Code:</strong> {a.subject_code}
                      </p>

                      <p>
                        <strong>Timetable:</strong> {a.timetable_slot || 'Not assigned'}
                      </p>

                      <p>
                        <strong>Role:</strong>{' '}
                        {a.is_class_teacher
                          ? 'Class Teacher'
                          : 'Subject Teacher'}
                      </p>

                      <p>
                        {a.note || 'Standard schedule'}
                      </p>

                      <button
                        onClick={() => {
                          setAttClassId(a.class_id);
                          navigate('attendance');
                        }}
                        className={`${primaryButton} w-full`}
                      >
                        Mark Attendance
                      </button>

                    </div>

                  </div>

                ))}

              </div>

              {!assignments.length && (
                <p>No assigned classes.</p>
              )}

            </section>

          )}

          {/* STUDENT DIRECTORY */}

          {section === 'students' && (

            <section className={cardClass}>

              <div className="mb-5 flex justify-between gap-3">

                <h2 className="text-lg font-bold text-[#694321]">
                  Student Directory
                </h2>

                <button
                  onClick={() => window.print()}
                  className={`${secondaryButton} teacher-no-print`}
                >

                  <Printer className="mr-2 inline h-4 w-4" />

                  Print List

                </button>

              </div>

              <div className="teacher-no-print mb-5 grid gap-3 sm:grid-cols-2">

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search student name, roll or admission no."
                  className={inputClass}
                />

                <select
                  value={studentClassId}
                  onChange={e => setStudentClassId(Number(e.target.value))}
                  className={inputClass}
                >

                  <option value={0}>
                    All Assigned Classes
                  </option>

                  {classOptions}

                </select>

              </div>

              <p className="mb-4 text-sm">
                Total Students: {filteredStudents.length}
              </p>

              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  <thead className={tableHead}>

                    <tr>
                      <th className="p-3">S.No.</th>
                      <th className="p-3">Admission No.</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Class</th>
                      <th className="p-3">Roll No.</th>
                    </tr>

                  </thead>

                  <tbody className="divide-y">

                    {filteredStudents.map((s, index) => (

                      <tr key={s.id}>

                        <td className="p-3">{index + 1}</td>
                        <td className="p-3">{s.admission_no}</td>
                        <td className="p-3">{s.full_name}</td>
                        <td className="p-3">{s.class_name}</td>
                        <td className="p-3">{s.roll_no}</td>

                      </tr>

                    ))}

                    {!filteredStudents.length && (

                      <tr>
                        <td colSpan={5} className="p-8 text-center">
                          No students found.
                        </td>
                      </tr>

                    )}

                  </tbody>

                </table>

              </div>

            </section>

          )}

          {/* TIMETABLE */}

          {section === 'timetable' && (

            <section className={cardClass}>

              <div className="mb-5 flex justify-between">

                <h2 className="text-lg font-bold text-[#694321]">
                  My Teaching Timetable
                </h2>

                <button
                  onClick={() => window.print()}
                  className={`${primaryButton} teacher-no-print`}
                >

                  <Printer className="mr-2 inline h-4 w-4" />

                  Print

                </button>

              </div>

              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  <thead className={tableHead}>

                    <tr>
                      <th className="p-3">Class</th>
                      <th className="p-3">Subject</th>
                      <th className="p-3">Subject Code</th>
                      <th className="p-3">Time / Period</th>
                      <th className="p-3">Principal Note</th>
                    </tr>

                  </thead>

                  <tbody className="divide-y">

                    {assignments.map(a => (

                      <tr key={a.id}>

                        <td className="p-3">{a.class_name}</td>

                        <td className="p-3">{a.subject_name}</td>

                        <td className="p-3">{a.subject_code}</td>

                        <td className="p-3">

                          <Clock className="mr-2 inline h-4 w-4" />

                          {a.timetable_slot || 'Not assigned'}

                        </td>

                        <td className="p-3">
                          {a.note || 'Standard schedule'}
                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              {!assignments.length && (
                <p className="p-5 text-center">
                  No timetable available.
                </p>
              )}

            </section>

          )}

          {/* ATTENDANCE MODULE NAVIGATION */}

          {[
            'attendance',
            'holidays',
            'monthly',
            'yearly'
          ].includes(section) && (

            <div className="teacher-no-print grid grid-cols-2 gap-3 xl:grid-cols-4">

              {navItems
                .filter(item =>
                  [
                    'attendance',
                    'holidays',
                    'monthly',
                    'yearly'
                  ].includes(item.id)
                )
                .map(item => {

                  const Icon = item.icon;

                  return (

                    <button
                      key={item.id}
                      disabled={busy}
                      onClick={() => navigate(item.id)}
                      className={`rounded-xl border p-4 text-sm font-bold ${
                        section === item.id
                          ? 'bg-[#694321] text-white'
                          : 'bg-white text-[#694321]'
                      }`}
                    >

                      <Icon className="mx-auto mb-2 h-7 w-7" />

                      {item.label}

                    </button>

                  );

                })}

            </div>

          )}

          {/* ATTENDANCE CLASS SELECTION */}

          {[
            'attendance',
            'holidays',
            'monthly',
            'yearly'
          ].includes(section) && (

            <div className={`${cardClass} teacher-no-print`}>

              <label className="text-sm font-bold">

                Select Class

                <select
                  value={attClassId}
                  disabled={busy}
                  onChange={e => {

                    setAttClassId(Number(e.target.value));
                    setHolidayName('');
                    setEditingHoliday(false);

                  }}
                  className={`${inputClass} mt-2`}
                >

                  <option value={0}>
                    Select Class
                  </option>

                  {classOptions}

                </select>

              </label>

              {!attClassId && (

                <p className="mt-3 text-sm text-amber-700">
                  Select an assigned class to continue.
                </p>

              )}

            </div>

          )}

          {/* DAILY ATTENDANCE */}

          {section === 'attendance' && attClassId > 0 && (

            <section className={cardClass}>

              <h2 className="mb-5 text-xl font-bold text-[#694321]">
                Daily Student Attendance
              </h2>

              <p className="mb-4 text-sm">
                Class: {selectedClassName} | Date: {attDate}
              </p>

              <div className="teacher-no-print mb-6 grid gap-4 sm:grid-cols-2">

                <label className="text-sm font-semibold">

                  Attendance Date

                  <input
                    type="date"
                    value={attDate}
                    disabled={busy}
                    onChange={e => setAttDate(e.target.value)}
                    className={`${inputClass} mt-2`}
                  />

                </label>

                <label className="text-sm font-semibold">

                  Search Student

                  <div className="relative mt-2">

                    <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />

                    <input
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Search student"
                      className={`${inputClass} pl-10`}
                    />

                  </div>

                </label>

              </div>

              {attendanceLoading ? (

                <p className="p-8 text-center">
                  Loading attendance...
                </p>

              ) : currentHoliday ? (

                <div className="rounded-xl border border-amber-300 bg-amber-50 p-10 text-center">

                  <CalendarDays className="mx-auto mb-4 h-12 w-12 text-amber-700" />

                  <h2 className="text-2xl font-bold text-amber-800">
                    SCHOOL HOLIDAY
                  </h2>

                  <p className="mt-3 text-lg font-bold">
                    {currentHoliday.holiday_name}
                  </p>

                  <p>
                    {currentHoliday.holiday_date}
                  </p>

                  <p className="mt-4 text-sm">
                    Attendance is not required on this date.
                  </p>

                  <button
                    onClick={() => navigate('holidays')}
                    className={`${primaryButton} teacher-no-print mt-5`}
                  >
                    Manage Holiday
                  </button>

                </div>

              ) : (

                <>

                  <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5">

                    {[
                      {
                        label: 'Total Students',
                        value: attEntries.length,
                        color: 'bg-blue-50 text-blue-800'
                      },
                      {
                        label: 'Present',
                        value: presentCount,
                        color: 'bg-green-50 text-green-800'
                      },
                      {
                        label: 'Absent',
                        value: absentCount,
                        color: 'bg-red-50 text-red-800'
                      },
                      {
                        label: 'Late',
                        value: lateCount,
                        color: 'bg-amber-50 text-amber-800'
                      },
                      {
                        label: 'Not Marked',
                        value: unmarkedCount,
                        color: 'bg-gray-100 text-gray-800'
                      }
                    ].map(item => (

                      <div
                        key={item.label}
                        className={`rounded-xl p-4 ${item.color}`}
                      >

                        <p className="text-xs font-bold">
                          {item.label}
                        </p>

                        <h3 className="mt-2 text-3xl font-bold">
                          {item.value}
                        </h3>

                      </div>

                    ))}

                  </div>

                  <div className="teacher-no-print mb-5 flex flex-wrap gap-2">

                    <button
                      disabled={busy || !attEntries.length}
                      onClick={() => markAllAttendance('Present')}
                      className="rounded-lg bg-green-600 px-4 py-3 text-sm font-bold text-white"
                    >
                      All Present
                    </button>

                    <button
                      disabled={busy || !attEntries.length}
                      onClick={() => {

                        if (window.confirm('Mark all students absent?')) {
                          markAllAttendance('Absent');
                        }

                      }}
                      className="rounded-lg bg-red-600 px-4 py-3 text-sm font-bold text-white"
                    >
                      All Absent
                    </button>

                    <button
                      disabled={busy || !attEntries.length}
                      onClick={() => markAllAttendance('Late')}
                      className="rounded-lg bg-amber-600 px-4 py-3 text-sm font-bold text-white"
                    >
                      All Late
                    </button>

                    <button
                      disabled={busy}
                      onClick={() => {

                        setHolidayDate(attDate);
                        setHolidayName('');
                        setEditingHoliday(false);
                        navigate('holidays');

                      }}
                      className={secondaryButton}
                    >

                      <CalendarPlus className="mr-2 inline h-4 w-4" />

                      Mark Date as Holiday

                    </button>

                  </div>

                  <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                      <thead className={tableHead}>

                        <tr>
                          <th className="p-3">Roll No.</th>
                          <th className="p-3">Admission No.</th>
                          <th className="p-3">Student Name</th>
                          <th className="p-3">Status</th>
                        </tr>

                      </thead>

                      <tbody className="divide-y">

                        {filteredAttendance.map(r => (

                          <tr key={r.student_id}>

                            <td className="p-3">
                              {r.roll_no}
                            </td>

                            <td className="p-3">
                              {r.admission_no}
                            </td>

                            <td className="p-3 font-semibold">
                              {r.full_name}
                            </td>

                            <td className="p-3">

                              <select
                                value={r.status}
                                disabled={busy}
                                onChange={e => {

                                  const status = e.target.value;

                                  setAttEntries(previous =>
                                    previous.map(item =>
                                      item.student_id === r.student_id
                                        ? { ...item, status }
                                        : item
                                    )
                                  );

                                }}
                                className={`teacher-no-print rounded-lg border p-2 font-bold ${
                                  r.status === 'Present'
                                    ? 'bg-green-50 text-green-700'
                                    : r.status === 'Absent'
                                      ? 'bg-red-50 text-red-700'
                                      : r.status === 'Late'
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-gray-100'
                                }`}
                              >

                                <option value="Not Marked">
                                  Not Marked
                                </option>

                                <option value="Present">
                                  Present
                                </option>

                                <option value="Absent">
                                  Absent
                                </option>

                                <option value="Late">
                                  Late
                                </option>

                              </select>

                              <span className="hidden print:inline">
                                {r.status}
                              </span>

                            </td>

                          </tr>

                        ))}

                        {!filteredAttendance.length && (

                          <tr>
                            <td colSpan={4} className="p-8 text-center">
                              No students found.
                            </td>
                          </tr>

                        )}

                      </tbody>

                    </table>

                  </div>

                  <div className="teacher-no-print mt-6 flex flex-wrap gap-3">

                    <button
                      disabled={busy || !attEntries.length}
                      onClick={saveAttendance}
                      className={primaryButton}
                    >

                      <Save className="mr-2 inline h-4 w-4" />

                      {attendanceBusy
                        ? 'Saving...'
                        : 'Save Attendance'}

                    </button>

                    <button
                      disabled={busy || !attEntries.length}
                      onClick={() => window.print()}
                      className={secondaryButton}
                    >

                      <Printer className="mr-2 inline h-4 w-4" />

                      Print Attendance

                    </button>

                  </div>

                </>

              )}

            </section>

          )}

          {/* HOLIDAY ENTRY */}

          {section === 'holidays' && attClassId > 0 && (

            <section className={cardClass}>

              <div className="mb-5 flex items-center gap-3 border-b pb-4">

                <CalendarPlus className="h-8 w-8 text-[#694321]" />

                <div>

                  <h2 className="text-xl font-bold text-[#694321]">
                    Holiday Entry & Management
                  </h2>

                  <p className="text-sm text-gray-500">
                    Register holidays for {selectedClassName}.
                  </p>

                </div>

              </div>

              <form
                onSubmit={saveHoliday}
                className="teacher-no-print mb-8"
              >

                <fieldset
                  disabled={holidayBusy || holidayLoading}
                  className="grid gap-4 sm:grid-cols-2"
                >

                  <label className="text-sm font-semibold">

                    Holiday Date

                    <input
                      type="date"
                      required
                      value={holidayDate}
                      readOnly={editingHoliday}
                      onChange={e => setHolidayDate(e.target.value)}
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <label className="text-sm font-semibold">

                    Holiday Name / Reason

                    <input
                      required
                      maxLength={150}
                      value={holidayName}
                      onChange={e => setHolidayName(e.target.value)}
                      placeholder="Example: Christmas"
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <div className="flex flex-wrap gap-3 sm:col-span-2">

                    <button
                      type="submit"
                      className={primaryButton}
                    >

                      <Save className="mr-2 inline h-4 w-4" />

                      {holidayBusy
                        ? 'Saving...'
                        : editingHoliday
                          ? 'Update Holiday'
                          : 'Save Holiday'}

                    </button>

                    <button
                      type="button"
                      onClick={() => {

                        setHolidayDate(localDate());
                        setHolidayName('');
                        setEditingHoliday(false);

                      }}
                      className={secondaryButton}
                    >
                      Clear Form
                    </button>

                  </div>

                </fieldset>

              </form>

              <div className="mb-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">

                Registered holidays are excluded from
                monthly and yearly attendance reports.
                Existing attendance records are preserved.

              </div>

              <div className="mb-5 flex flex-wrap justify-between gap-3">

                <h3 className="font-bold text-[#694321]">
                  Holiday Register ({holidays.length})
                </h3>

                <button
                  disabled={holidayLoading || busy}
                  onClick={() => window.print()}
                  className={`${secondaryButton} teacher-no-print`}
                >

                  <Printer className="mr-2 inline h-4 w-4" />

                  Print Holiday List

                </button>

              </div>

              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  <thead className={tableHead}>

                    <tr>
                      <th className="p-3">S.No.</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Holiday Name</th>
                      <th className="p-3">Class</th>
                      <th className="teacher-no-print p-3">Action</th>
                    </tr>

                  </thead>

                  <tbody className="divide-y">

                    {holidays.map((h, index) => (

                      <tr key={h.id}>

                        <td className="p-3">{index + 1}</td>

                        <td className="p-3">{h.holiday_date}</td>

                        <td className="p-3 font-bold">
                          {h.holiday_name}
                        </td>

                        <td className="p-3">
                          {selectedClassName}
                        </td>

                        <td className="teacher-no-print p-3">

                          <div className="flex gap-2">

                            <button
                              disabled={busy}
                              onClick={() => editHoliday(h)}
                              className="rounded-lg bg-blue-50 p-2 text-blue-700"
                              title="Edit Holiday"
                            >

                              <Pencil size={17} />

                            </button>

                            <button
                              disabled={busy}
                              onClick={() => deleteHoliday(h.id)}
                              className="rounded-lg bg-red-50 p-2 text-red-700"
                              title="Delete Holiday"
                            >

                              <Trash2 size={17} />

                            </button>

                          </div>

                        </td>

                      </tr>

                    ))}

                    {!holidays.length && (

                      <tr>

                        <td colSpan={5} className="p-8 text-center text-gray-500">

                          {holidayLoading
                            ? 'Loading holidays...'
                            : 'No holidays registered.'}

                        </td>

                      </tr>

                    )}

                  </tbody>

                </table>

              </div>

            </section>

          )}

          {/* MONTHLY AND YEARLY REPORTS */}

          {(section === 'monthly' || section === 'yearly') &&
            attClassId > 0 && (

            <section className={cardClass}>

              <h2 className="teacher-no-print mb-5 text-xl font-bold text-[#694321]">

                {section === 'monthly'
                  ? 'Monthly Attendance Report'
                  : 'Yearly Attendance Report'}

              </h2>

              <div className="teacher-no-print mb-6 flex flex-wrap items-end gap-4">

                <label className="min-w-[180px] flex-1 text-sm font-bold">

                  {section === 'monthly'
                    ? 'Select Month'
                    : 'Select Year'}

                  {section === 'monthly' ? (

                    <input
                      type="month"
                      value={reportMonth}
                      disabled={reportBusy}
                      onChange={e => setReportMonth(e.target.value)}
                      className={`${inputClass} mt-2`}
                    />

                  ) : (

                    <input
                      type="number"
                      min={2000}
                      max={2100}
                      value={reportYear}
                      disabled={reportBusy}
                      onChange={e => setReportYear(Number(e.target.value))}
                      className={`${inputClass} mt-2`}
                    />

                  )}

                </label>

                <button
                  disabled={reportBusy}
                  onClick={generateReport}
                  className={primaryButton}
                >

                  <BarChart3 className="mr-2 inline h-4 w-4" />

                  {reportBusy
                    ? 'Generating...'
                    : 'Generate Report'}

                </button>

                <button
                  disabled={!report || reportBusy}
                  onClick={() => window.print()}
                  className={secondaryButton}
                >

                  <Printer className="mr-2 inline h-4 w-4" />

                  Print / Save PDF

                </button>

              </div>

              {report && (

                <>

                  <div className="mb-6 border-b pb-5 text-center">

                    <GraduationCap className="mx-auto mb-3 h-12 w-12 text-[#694321]" />

                    <h1 className="text-3xl font-bold text-[#694321]">
                      ROY SCHOOL
                    </h1>

                    <h2 className="mt-2 text-lg font-bold">

                      {section === 'monthly'
                        ? 'MONTHLY ATTENDANCE REPORT'
                        : 'YEARLY ATTENDANCE REPORT'}

                    </h2>

                    <p className="mt-2">
                      Class: {selectedClassName}
                    </p>

                    <p className="text-sm">
                      Period: {report.from} to {report.to}
                    </p>

                  </div>

                  <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">

                    {[
                      {
                        label: 'Total Students',
                        value: report.records.length,
                        color: 'bg-blue-50 text-blue-800'
                      },
                      {
                        label: 'Total Holidays',
                        value: report.total_holidays,
                        color: 'bg-amber-50 text-amber-800'
                      },
                      {
                        label: 'Recorded Student-Days',
                        value: totalRecordedDays,
                        color: 'bg-gray-100 text-gray-800'
                      },
                      {
                        label: 'Class Attendance',
                        value: classAttendancePercentage === 'N/A'
                          ? 'N/A'
                          : `${classAttendancePercentage}%`,
                        color: 'bg-green-50 text-green-800'
                      }
                    ].map(item => (

                      <div
                        key={item.label}
                        className={`rounded-xl p-4 ${item.color}`}
                      >

                        <p className="text-xs font-bold">
                          {item.label}
                        </p>

                        <h3 className="mt-2 text-2xl font-bold">
                          {item.value}
                        </h3>

                      </div>

                    ))}

                  </div>

                  <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                      <thead className={tableHead}>

                        <tr>

                          {[
                            'Roll No.',
                            'Admission No.',
                            'Student Name',
                            'Recorded Days',
                            'Present',
                            'Absent',
                            'Late',
                            'Attendance %'
                          ].map(label => (

                            <th key={label} className="p-3">
                              {label}
                            </th>

                          ))}

                        </tr>

                      </thead>

                      <tbody className="divide-y">

                        {report.records.map(r => (

                          <tr key={r.student_id}>

                            <td className="p-3">
                              {r.roll_no}
                            </td>

                            <td className="p-3">
                              {r.admission_no}
                            </td>

                            <td className="p-3 font-bold">
                              {r.full_name}
                            </td>

                            <td className="p-3">
                              {r.total_days}
                            </td>

                            <td className="p-3 font-bold text-green-700">
                              {r.present_days}
                            </td>

                            <td className="p-3 font-bold text-red-700">
                              {r.absent_days}
                            </td>

                            <td className="p-3 font-bold text-amber-700">
                              {r.late_days}
                            </td>

                            <td className={`p-3 font-bold ${
                              r.percentage === null
                                ? 'text-gray-500'
                                : r.percentage >= 75
                                  ? 'text-green-700'
                                  : 'text-red-700'
                            }`}>

                              {r.percentage === null
                                ? 'N/A'
                                : `${Number(r.percentage).toFixed(2)}%`}

                            </td>

                          </tr>

                        ))}

                        {!report.records.length && (

                          <tr>

                            <td colSpan={8} className="p-8 text-center">
                              No attendance records found.
                            </td>

                          </tr>

                        )}

                      </tbody>

                    </table>

                  </div>

                  <div className="mt-6 rounded-lg bg-gray-50 p-4 text-sm">

                    <h3 className="font-bold">
                      Attendance Calculation
                    </h3>

                    <p className="mt-2">
                      Attendance % = (Present + Late)
                      ÷ Recorded Days × 100
                    </p>

                    <p className="mt-2">
                      Holidays and unmarked days are excluded.
                    </p>

                  </div>

                  <h3 className="mb-4 mt-6 font-bold text-[#694321]">
                    Holiday Details During This Period
                  </h3>

                  <table className="w-full text-left text-sm">

                    <thead className={tableHead}>

                      <tr>
                        <th className="p-3">S.No.</th>
                        <th className="p-3">Holiday Date</th>
                        <th className="p-3">Holiday Name</th>
                      </tr>

                    </thead>

                    <tbody className="divide-y">

                      {report.holidays.map((h, index) => (

                        <tr key={h.id}>

                          <td className="p-3">{index + 1}</td>

                          <td className="p-3">{h.holiday_date}</td>

                          <td className="p-3">{h.holiday_name}</td>

                        </tr>

                      ))}

                      {!report.holidays.length && (

                        <tr>
                          <td colSpan={3} className="p-4 text-center">
                            No holidays registered.
                          </td>
                        </tr>

                      )}

                    </tbody>

                  </table>

                  <div className="mt-20 flex justify-between text-sm font-bold">

                    <div className="border-t border-gray-500 pt-2">
                      Class Teacher Signature
                    </div>

                    <div className="border-t border-gray-500 pt-2">
                      Principal Signature
                    </div>

                  </div>

                </>

              )}

              {!report && !reportBusy && (

                <div className="rounded-xl border border-dashed p-10 text-center text-gray-500">

                  <BarChart3 className="mx-auto mb-3 h-10 w-10" />

                  Select the report period and click
                  Generate Report.

                </div>

              )}

            </section>

          )}

          {/* HOMEWORK MANAGEMENT */}

          {section === 'homework' && (

            <div className="space-y-6">

              <section className={cardClass}>

                <h2 className="mb-5 border-b pb-4 text-lg font-bold text-[#694321]">
                  Assign New Homework
                </h2>

                <form onSubmit={assignHomework}>

                  <fieldset
                    disabled={homeworkBusy || !assignments.length}
                    className="space-y-5"
                  >

                    <div className="grid gap-4 sm:grid-cols-2">

                      <label className="text-sm font-bold">

                        Class & Subject

                        <select
                          required
                          value={`${hwForm.class_id}:${hwForm.subject_id}`}
                          onChange={e => {

                            const [cid, sid] =
                              e.target.value.split(':');

                            setHwForm(previous => ({
                              ...previous,
                              class_id: cid,
                              subject_id: sid
                            }));

                          }}
                          className={`${inputClass} mt-2`}
                        >

                          {!assignments.length && (
                            <option value=":">
                              No assigned classes
                            </option>
                          )}

                          {assignmentOptions}

                        </select>

                      </label>

                      <label className="text-sm font-bold">

                        Submission Due Date

                        <input
                          type="date"
                          required
                          value={hwForm.due_date}
                          onChange={e => setHwForm(previous => ({
                            ...previous,
                            due_date: e.target.value
                          }))}
                          className={`${inputClass} mt-2`}
                        />

                      </label>

                    </div>

                    <label className="block text-sm font-bold">

                      Homework Title

                      <input
                        required
                        value={hwForm.title}
                        onChange={e => setHwForm(previous => ({
                          ...previous,
                          title: e.target.value
                        }))}
                        className={`${inputClass} mt-2`}
                        placeholder="Enter homework title"
                      />

                    </label>

                    <label className="block text-sm font-bold">

                      Homework Description

                      <textarea
                        rows={6}
                        value={hwForm.description}
                        onChange={e => setHwForm(previous => ({
                          ...previous,
                          description: e.target.value
                        }))}
                        className={`${inputClass} mt-2`}
                        placeholder="Write homework instructions..."
                      />

                    </label>

                    <button
                      type="submit"
                      className={primaryButton}
                    >

                      {homeworkBusy
                        ? 'Publishing...'
                        : 'Publish Homework'}

                    </button>

                  </fieldset>

                </form>

              </section>

              <section className={cardClass}>

                <h2 className="mb-5 border-b pb-4 font-bold text-[#694321]">
                  Homework History
                </h2>

                <div className="overflow-x-auto">

                  <table className="w-full text-left text-sm">

                    <thead className={tableHead}>

                      <tr>
                        <th className="p-3">Homework</th>
                        <th className="p-3">Class</th>
                        <th className="p-3">Subject</th>
                        <th className="p-3">Due Date</th>
                        <th className="p-3">Submissions</th>
                      </tr>

                    </thead>

                    <tbody className="divide-y">

                      {homeworks.map(h => (

                        <tr key={h.id}>

                          <td className="p-3">

                            <p className="font-bold">
                              {h.title}
                            </p>

                            <p className="mt-1 max-w-xs whitespace-pre-wrap text-xs text-gray-500">
                              {h.description}
                            </p>

                          </td>

                          <td className="p-3">{h.class_name}</td>

                          <td className="p-3">{h.subject_name}</td>

                          <td className="p-3">{h.due_date}</td>

                          <td className="p-3 text-green-700">
                            {h.submission_count} Submitted
                          </td>

                        </tr>

                      ))}

                      {!homeworks.length && (

                        <tr>
                          <td colSpan={5} className="p-8 text-center">
                            No homework assigned.
                          </td>
                        </tr>

                      )}

                    </tbody>

                  </table>

                </div>

              </section>

            </div>

          )}

          {/* STUDY MATERIALS */}

          {section === 'materials' && (

            <div className="space-y-6">

              <section className={cardClass}>

                <h2 className="mb-5 border-b pb-4 text-lg font-bold text-[#694321]">
                  Upload Study Materials
                </h2>

                <form onSubmit={uploadMaterial}>

                  <fieldset
                    disabled={materialBusy || !assignments.length}
                    className="space-y-5"
                  >

                    <label className="block text-sm font-bold">

                      Class & Subject

                      <select
                        required
                        value={`${matForm.class_id}:${matForm.subject_id}`}
                        onChange={e => {

                          const [cid, sid] =
                            e.target.value.split(':');

                          setMatForm(previous => ({
                            ...previous,
                            class_id: cid,
                            subject_id: sid
                          }));

                        }}
                        className={`${inputClass} mt-2`}
                      >

                        {!assignments.length && (
                          <option value=":">
                            No assigned classes
                          </option>
                        )}

                        {assignmentOptions}

                      </select>

                    </label>

                    <label className="block text-sm font-bold">

                      Material Title

                      <input
                        required
                        value={matForm.title}
                        onChange={e => setMatForm(previous => ({
                          ...previous,
                          title: e.target.value
                        }))}
                        className={`${inputClass} mt-2`}
                        placeholder="Enter material title"
                      />

                    </label>

                    <label className="block text-sm font-bold">

                      Study Notes / Resource Link

                      <textarea
                        rows={5}
                        value={matForm.resource_link_or_note}
                        onChange={e => setMatForm(previous => ({
                          ...previous,
                          resource_link_or_note: e.target.value
                        }))}
                        className={`${inputClass} mt-2`}
                        placeholder="Write notes or paste resource link"
                      />

                    </label>

                    <div className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-6 text-center">

                      <FileUp className="mx-auto h-10 w-10 text-[#694321]" />

                      <h3 className="mt-3 font-bold">
                        Upload Attachment
                      </h3>

                      <p className="text-xs text-gray-500">
                        PDF, JPG, JPEG, PNG
                      </p>

                      <input
                        key={fileKey}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={e => setMatFile(
                          e.target.files?.[0] || null
                        )}
                        className="mt-4 w-full rounded-lg border bg-white p-3"
                      />

                      {matFile && (

                        <p className="mt-3 text-sm text-green-700">
                          Selected: {matFile.name}
                        </p>

                      )}

                    </div>

                    <button
                      type="submit"
                      className={primaryButton}
                    >

                      {materialBusy
                        ? 'Uploading...'
                        : 'Publish Study Material'}

                    </button>

                  </fieldset>

                </form>

              </section>

              <section className={cardClass}>

                <h2 className="mb-5 border-b pb-4 font-bold text-[#694321]">
                  Uploaded Study Materials
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                  {materials.map(m => (

                    <div
                      key={m.id}
                      className="space-y-3 rounded-xl border p-5"
                    >

                      <BookOpen className="h-8 w-8 text-[#694321]" />

                      <h3 className="font-bold">
                        {m.title}
                      </h3>

                      <p className="text-xs text-gray-500">
                        {m.class_name} — {m.subject_name}
                      </p>

                      <p className="whitespace-pre-wrap break-words text-sm">
                        {m.resource_link_or_note}
                      </p>

                      <p className="text-xs text-gray-500">
                        Uploaded: {m.created_at}
                      </p>

                      {m.attachment_path &&
                        safeLink(m.attachment_path) && (

                        <a
                          href={safeLink(m.attachment_path)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block rounded-lg bg-[#694321] px-4 py-2 text-sm text-white"
                        >
                          View Attachment
                        </a>

                      )}

                    </div>

                  ))}

                </div>

                {!materials.length && (

                  <p className="p-5 text-center text-gray-500">
                    No study materials uploaded.
                  </p>

                )}

              </section>

            </div>

          )}

          {/* CHANGE PASSWORD */}

          {section === 'password' && (

            <section className={cardClass}>

              <div className="mb-6 flex items-center gap-4 border-b pb-5">

                <div className="rounded-xl bg-[#694321] p-4 text-white">

                  <LockKeyhole className="h-7 w-7" />

                </div>

                <div>

                  <h2 className="text-xl font-bold text-[#694321]">
                    Change Account Password
                  </h2>

                  <p className="text-sm text-gray-500">
                    Update your teacher login password.
                  </p>

                </div>

              </div>

              <form
                onSubmit={changePassword}
                className="max-w-xl"
              >

                <fieldset
                  disabled={passwordBusy}
                  className="space-y-5"
                >

                  <label className="block text-sm font-bold">

                    Current Password

                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <label className="block text-sm font-bold">

                    New Password

                    <input
                      required
                      minLength={8}
                      maxLength={128}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <label className="block text-sm font-bold">

                    Confirm New Password

                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      className={`${inputClass} mt-2`}
                    />

                  </label>

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="flex items-center gap-2 text-sm text-[#694321]"
                  >

                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}

                    {showPassword
                      ? 'Hide Password'
                      : 'Show Password'}

                  </button>

                  <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">

                    Your new password must contain at
                    least 8 characters.

                  </div>

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="submit"
                      className={primaryButton}
                    >

                      {passwordBusy
                        ? 'Updating...'
                        : 'Update Password'}

                    </button>

                    <button
                      type="button"
                      onClick={clearPasswords}
                      className={secondaryButton}
                    >
                      Clear
                    </button>

                  </div>

                </fieldset>

              </form>

            </section>

          )}

          {(['examinations','theory_marks','practical_marks','cross_list','marks_status'] as string[]).includes(section) && (
            <TeacherExamination section={section} showToast={showToast} />
          )}

          {/* FOOTER */}

          <footer className="teacher-no-print border-t py-6 text-center text-xs text-gray-500">

            <p className="font-bold text-[#694321]">
              ROY SCHOOL PORTAL
            </p>

            <p className="mt-1">
              Faculty & Academic Management System
            </p>

            <p className="mt-1">
              © {new Date().getFullYear()} ROY SCHOOL
            </p>

          </footer>

        </main>

      </div>

    </div>

  );
};

export default TeacherDashboard;


type MarkComponent = 'theory' | 'practical';
interface AssignedExam {
  id: number; exam_name: string; session_year: string; class_name: string;
  subject_name: string; exam_date: string; theory_max: number; practical_max: number;
  theory_status: string; practical_status: string;
}
interface ExamStudent {
  student_id: number; admission_no: string; roll_no: string; full_name: string;
  father_name: string; mother_name: string; photo_path: string;
  theory_marks: number | null; practical_marks: number | null;
  theory_absent: boolean; practical_absent: boolean;
}
interface ExamPayload {
  exam: AssignedExam; students: ExamStudent[]; teacher_name: string;
  teacher_signature_url: string; theory_remarks?: string; practical_remarks?: string;
  header: { school_name: string; school_address: string; school_information: string;
    affiliation_no: string; udise_code: string; logo_url: string; school_seal_url?: string;
    principal_signature_url?: string; exam_controller_signature_url?: string };
}
function TeacherExamination({section, showToast}: {section: TeacherSection; showToast: (type: 'success' | 'error', text: string) => void}) {
  const [exams,setExams] = useState<AssignedExam[]>([]);
  const [id,setId] = useState(0);
  const [data,setData] = useState<ExamPayload|null>(null);
  const [rows,setRows] = useState<ExamStudent[]>([]);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(false);
  const [dirty,setDirty] = useState(false);
  const [query,setQuery] = useState('');
  const [signature,setSignature] = useState<File|null>(null);
  const [error,setError] = useState('');
  const button = 'rounded-lg bg-[#694321] px-4 py-2 text-white disabled:opacity-50';
  const input = 'rounded border p-2';
  const component: MarkComponent = section === 'practical_marks' ? 'practical' : 'theory';
  const field = component === 'theory' ? 'theory_marks' : 'practical_marks';
  const absent = component === 'theory' ? 'theory_absent' : 'practical_absent';
  const status = data?.exam[component === 'theory' ? 'theory_status' : 'practical_status'];
  const max = data?.exam[component === 'theory' ? 'theory_max' : 'practical_max'] ?? 0;
  const editable = !busy && !loading && max > 0 && ['draft','returned','not submitted','not_submitted'].includes((status || '').toLowerCase());
  const reportError = (e: unknown) => { const message = e instanceof Error ? e.message : String(e); setError(message); showToast('error',message); };
  const refresh = async () => { setLoading(true); setError(''); try { const r = await apiRequest<{exams: AssignedExam[]}>('/api/teacher/examinations'); setExams(r.exams || []); } catch(e) { reportError(e); } finally {setLoading(false);} };
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { const guard = (e: BeforeUnloadEvent) => { if(dirty) {e.preventDefault(); e.returnValue='';} }; window.addEventListener('beforeunload',guard); return () => window.removeEventListener('beforeunload',guard); }, [dirty]);
  const open = async (next: number) => { if(busy || loading || (dirty && !window.confirm('Discard unsaved marks?'))) return; setId(next); setData(null); setRows([]); setDirty(false); setError(''); if(!next)return; setLoading(true); try { const r=await apiRequest<ExamPayload>(`/api/teacher/examinations/${next}/marks`); setData(r); setRows(r.students || []); } catch(e){reportError(e);} finally{setLoading(false);} };
  const update = (studentId:number, patch:Partial<ExamStudent>) => { if(!editable)return; setRows(old=>old.map(r=>r.student_id===studentId?{...r,...patch}:r)); setDirty(true); };
  const save = async (action:'draft'|'submit') => { if(!editable || !id || !rows.length)return; if(rows.some(r=>!r[absent] && r[field]!==null && (!Number.isFinite(r[field]) || Number(r[field])<0 || Number(r[field])>max))) {showToast('error','Invalid marks.');return;} if(action==='submit' && rows.some(r=>!r[absent] && r[field]===null)){showToast('error','Complete all marks first.');return;} if(action==='submit'&&!window.confirm(`Submit ${component} marks for approval?`))return; setBusy(true); try { const r=await apiRequest<ExamPayload & {message:string}>(`/api/teacher/examinations/${id}/marks`,{method:'POST',body:JSON.stringify({component,action,marks:rows.map(x=>({student_id:x.student_id,marks:x[field],absent:x[absent]}))})}); setData(r); setRows(r.students || []); setDirty(false); showToast('success',r.message); await refresh(); }catch(e){reportError(e);}finally{setBusy(false);} };
  const upload = async () => {if(!signature || busy)return; if(!['image/png','image/jpeg'].includes(signature.type)||signature.size>2*1024*1024){showToast('error','Choose PNG or JPEG up to 2 MB.');return;} setBusy(true); try{const fd=new FormData();fd.append('signature',signature);const r=await apiRequest<{message:string;signature_url:string}>('/api/teacher/signature',{method:'POST',body:fd});setData(old=>old?{...old,teacher_signature_url:r.signature_url}:old);setSignature(null);showToast('success',r.message);}catch(e){reportError(e);}finally{setBusy(false);} };
  const filtered=rows.filter(r=>`${r.full_name} ${r.admission_no} ${r.roll_no}`.toLowerCase().includes(query.toLowerCase()));
  const approved = !!data && [data.exam.theory_max===0 || data.exam.theory_status?.toLowerCase()==='approved',data.exam.practical_max===0 || data.exam.practical_status?.toLowerCase()==='approved'].every(Boolean);
  return <section className="rounded-xl border bg-white p-5 space-y-4">
    <div className="teacher-no-print space-y-3"><button className={button} disabled={busy||loading} onClick={refresh}>Refresh examinations</button>{error&&<p role="alert" className="text-red-700">{error}</p>}{loading&&<p>Loading examination records...</p>}
    <select className={input+' w-full'} value={id} disabled={busy||loading} onChange={e=>open(Number(e.target.value))}><option value={0}>Select examination, class and subject</option>{exams.map(e=><option key={e.id} value={e.id}>{e.exam_name} — {e.class_name} — {e.subject_name} — {e.session_year}</option>)}</select></div>
    {(section==='examinations'||section==='marks_status')&&<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Exam','Session','Class','Subject','Date','Theory maximum','Practical maximum','Theory status','Practical status'].map(h=><th className="border p-2" key={h}>{h}</th>)}</tr></thead><tbody>{exams.map(e=><tr key={e.id}>{[e.exam_name,e.session_year,e.class_name,e.subject_name,e.exam_date,e.theory_max,e.practical_max,e.theory_status,e.practical_status].map((v,i)=><td className="border p-2" key={i}>{v}</td>)}</tr>)}</tbody></table>{!exams.length&&!loading&&<p>No assigned examinations.</p>}</div>}
    {data&&(section==='theory_marks'||section==='practical_marks')&&<><h2 className="font-bold text-xl">{component==='theory'?'Theory':'Practical'} marks — {data.exam.subject_name}</h2><p>Maximum: {max} | Status: {status}</p><p>{component==='theory'?data.theory_remarks:data.practical_remarks}</p><input className={input+' teacher-no-print'} placeholder="Search student" value={query} onChange={e=>setQuery(e.target.value)}/><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Roll','Admission','Student','Marks','Absent'].map(h=><th className="border p-2" key={h}>{h}</th>)}</tr></thead><tbody>{filtered.map(r=><tr key={r.student_id}><td className="border p-2">{r.roll_no}</td><td className="border p-2">{r.admission_no}</td><td className="border p-2">{r.full_name}</td><td className="border p-2"><input aria-label={`Marks for ${r.full_name}`} className={input+' w-24'} type="number" min={0} max={max} step="0.01" disabled={!editable||r[absent]} value={r[field]??''} onChange={e=>{const v=e.target.value===''?null:Number(e.target.value);if(v===null||(Number.isFinite(v)&&v>=0&&v<=max))update(r.student_id,{[field]:v});}}/></td><td className="border p-2"><input aria-label={`Absent: ${r.full_name}`} type="checkbox" checked={!!r[absent]} disabled={!editable} onChange={e=>update(r.student_id,{[absent]:e.target.checked,...(e.target.checked?{[field]:null}:{})})}/></td></tr>)}</tbody></table></div><div className="teacher-no-print flex gap-3"><button className={button} disabled={!editable} onClick={()=>save('draft')}>Save Draft</button><button className={button} disabled={!editable} onClick={()=>save('submit')}>Submit {component} Marks</button></div></>}
    {data&&section==='cross_list'&&<><div className="teacher-no-print flex flex-wrap gap-3"><input type="file" accept="image/png,image/jpeg" onChange={e=>setSignature(e.target.files?.[0]||null)}/><button className={button} disabled={!signature||busy} onClick={upload}>Upload Teacher Signature</button><button className={button} disabled={dirty||busy} onClick={()=>window.print()}>Print / Save PDF</button></div><div className="border-b-2 border-[#14294b] pb-4 text-center">{data.header.logo_url&&<img className="float-left h-20 w-20 object-contain" src={data.header.logo_url} alt="School logo"/>}<h1 className="text-3xl font-bold text-[#14294b]">{data.header.school_name}</h1><p>{data.header.school_information}</p><p>{data.header.school_address}</p><p>{data.header.affiliation_no} {data.header.udise_code}</p><h2 className="mt-4 font-bold text-xl">EXAMINATION MARKS CROSS LIST</h2><p>{approved?'Approved':'Provisional / Not fully approved'}</p></div><p>{data.exam.exam_name} | {data.exam.session_year} | {data.exam.class_name} | {data.exam.subject_name}</p><p>Maximum theory: {data.exam.theory_max} | Maximum practical: {data.exam.practical_max} | Students: {rows.length}</p><div className="overflow-x-auto print:overflow-visible"><table className="w-full border-collapse text-xs"><thead><tr>{['Photo','Admission','Roll','Student','Father','Mother','Theory','Practical','Total'].map(h=><th key={h} className="border p-2">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.student_id}><td className="border p-2">{r.photo_path&&<img src={r.photo_path} alt="Student" className="h-12 w-10 object-cover"/>}</td>{[r.admission_no,r.roll_no,r.full_name,r.father_name,r.mother_name,r.theory_absent?'AB':r.theory_marks??'—',r.practical_absent?'AB':r.practical_marks??'—',r.theory_absent||r.practical_absent||(data.exam.theory_max>0&&r.theory_marks===null)||(data.exam.practical_max>0&&r.practical_marks===null)?'—':Number(r.theory_marks||0)+Number(r.practical_marks||0)].map((v,i)=><td className="border p-2" key={i}>{v}</td>)}</tr>)}</tbody></table></div><div className="grid grid-cols-4 gap-4 mt-10 text-center text-xs">{[['Subject Teacher',data.teacher_signature_url],['Exam Controller',approved?data.header.exam_controller_signature_url:''],['School Seal',approved?data.header.school_seal_url:''],['Principal',approved?data.header.principal_signature_url:'']].map(([label,url])=><div key={label}><div className="h-20 flex justify-center items-end">{url&&<img src={url} alt={label} className="max-h-20 max-w-full object-contain"/>}</div><p className="border-t pt-2">{label}</p></div>)}</div></>}
  </section>;
}