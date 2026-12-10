import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle,
  Download,
  FileCheck2,
  LayoutDashboard,
  MessageSquareWarning,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';

import { apiRequest, downloadAuthorizedFile } from '../../lib/api';
import type { NoticeItem, SchoolClass, SiteSettings } from '../../types';
import { AcademicManagementModule } from './AcademicManagementModule';
import { StudentManagementSuite } from './StudentManagementSuite';

interface PrincipalDashboardProps {
  site: SiteSettings | null;
  onNoticesChanged: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}

type PrincipalSection =
  | 'overview'
  | 'admissions'
  | 'academics'
  | 'students'
  | 'notices'
  | 'complaints'
  | 'reports'
  | 'examinations'
  | 'sessions';

interface AdmissionAppRow {
  id: number;
  app_ref_no: string;
  admission_no: string;
  status: string;
  student_full_name: string;
  class_name: string;
  section_name: string;
  date_of_birth: string;
  gender: string;
  father_name: string;
  father_mobile: string;
  academic_session: string;
  created_at: string;
}

interface ComplaintRow {
  id: number;
  submitted_by: string;
  subject: string;
  description: string;
  status: string;
  remarks: string;
  created_at: string;
}

interface EnquiryRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  created_at: string;
}

const emptyNotice = () => ({
  title: '',
  description: '',
  notice_date: new Date().toISOString().slice(0, 10),
  is_important: false,
  is_published: true,
  is_emergency: false,
});

export const PrincipalDashboard: React.FC<PrincipalDashboardProps> = ({
  site,
  onNoticesChanged,
  showToast,
}) => {

  const [section, setSection] =
    useState<PrincipalSection>('overview');

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionAppRow[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [noticeSaving, setNoticeSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const [admissionSearch, setAdmissionSearch] = useState('');
  const [admissionStatus, setAdmissionStatus] = useState('All');
  const [admissionClass, setAdmissionClass] = useState('All');

  const [issuedCredentials, setIssuedCredentials] = useState<{
    admission_no: string;
    password: string;
    student_name: string;
  } | null>(null);

  const [noticeForm, setNoticeForm] = useState(emptyNotice);
  const [noticePdf, setNoticePdf] = useState<File | null>(null);
  const [noticeImg, setNoticeImg] = useState<File | null>(null);
  const [noticeFormKey, setNoticeFormKey] = useState(0);

  const [remarksMap, setRemarksMap] =
    useState<Record<number, string>>({});

  const schoolName = site?.school_name || 'School Portal';
  const schoolAddress = site?.address || '';
  const sessionYear = site?.session_year || 'Academic Session';

  // LOAD ALL DATABASE RECORDS

  const loadAll = async () => {
    setLoading(true);

    try {
      const [ov, adm, acad, nots, comps] = await Promise.all([

        apiRequest<{
          kpis: Record<string, number>;
          enquiries: EnquiryRow[];
        }>('/api/principal/overview'),

        apiRequest<{
          applications: AdmissionAppRow[];
        }>('/api/principal/admissions'),

        apiRequest<{
          classes: SchoolClass[];
        }>('/api/academics'),

        apiRequest<{
          notices: NoticeItem[];
        }>('/api/principal/notices'),

        apiRequest<{
          complaints: ComplaintRow[];
        }>('/api/principal/complaints'),

      ]);

      setKpis(ov.kpis || {});
      setEnquiries(ov.enquiries || []);
      setAdmissions(adm.applications || []);
      setClasses(acad.classes || []);
      setNotices(nots.notices || []);
      setComplaints(comps.complaints || []);

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // APPROVE OR REJECT ADMISSION

  const handleReviewAdmission = async (
    app: AdmissionAppRow,
    decision: 'Approved' | 'Rejected'
  ) => {

    if (reviewingId !== null) return;

    if (!window.confirm(
      `Confirm ${decision.toLowerCase()} for ${app.student_full_name}?`
    )) return;

    setReviewingId(app.id);

    try {

      const res = await apiRequest<{
        message: string;
        admission_no?: string;
        initial_password?: string;
      }>(
        `/api/principal/admissions/${app.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision,
            remarks: decision === 'Approved'
              ? 'Verified by Principal'
              : 'Incomplete records',
          }),
        }
      );

      showToast('success', res.message);

      if (res.admission_no && res.initial_password) {
        setIssuedCredentials({
          admission_no: res.admission_no,
          password: res.initial_password,
          student_name: app.student_full_name,
        });
      }

      await loadAll();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setReviewingId(null);
    }
  };

  // CREATE SCHOOL NOTICE

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();

    if (noticeSaving) return;

    setNoticeSaving(true);

    try {

      const fd = new FormData();

      fd.append('title', noticeForm.title);
      fd.append('description', noticeForm.description);
      fd.append('notice_date', noticeForm.notice_date);
      fd.append('is_important', noticeForm.is_important ? '1' : '0');
      fd.append('is_published', noticeForm.is_published ? '1' : '0');
      fd.append('is_emergency', noticeForm.is_emergency ? '1' : '0');

      if (noticePdf) fd.append('pdf', noticePdf);
      if (noticeImg) fd.append('image', noticeImg);

      const res = await apiRequest<{ message: string }>(
        '/api/principal/notices',
        {
          method: 'POST',
          body: fd,
        }
      );

      showToast('success', res.message);

      setNoticeForm(emptyNotice());
      setNoticePdf(null);
      setNoticeImg(null);
      setNoticeFormKey(previous => previous + 1);

      await loadAll();
      onNoticesChanged();

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setNoticeSaving(false);
    }
  };

  // PUBLISH / UNPUBLISH NOTICE

  const toggleNoticeFlag = async (
    notice: NoticeItem,
    field: 'is_published' | 'is_important'
  ) => {

    try {

      await apiRequest(`/api/principal/notices/${notice.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          [field]: !notice[field],
        }),
      });

      showToast('success', 'Notice updated successfully.');

      await loadAll();
      onNoticesChanged();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  // DELETE NOTICE

  const handleDeleteNotice = async (id: number) => {

    if (!window.confirm('Delete this school notice?')) return;

    try {

      await apiRequest(`/api/principal/notices/${id}`, {
        method: 'DELETE',
      });

      showToast('success', 'Notice deleted successfully.');

      await loadAll();
      onNoticesChanged();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  // RESOLVE COMPLAINT

  const handleResolveComplaint = async (complaint: ComplaintRow) => {

    try {

      await apiRequest(
        `/api/principal/complaints/${complaint.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            status: 'Resolved',
            remarks: remarksMap[complaint.id] ?? complaint.remarks,
          }),
        }
      );

      showToast('success', 'Complaint marked Resolved.');

      await loadAll();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  // DOWNLOAD REPORTS

  const downloadReport = (
    type: 'students' | 'admissions' | 'attendance' | 'fees'
  ) => {

    downloadAuthorizedFile(
      `/api/principal/export/${type}`,
      `${type}_report.csv`
    ).catch(err => {
      showToast('error', (err as Error).message);
    });
  };

  // NAVIGATION ITEMS

  const navItems: {
    id: PrincipalSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [

    {
      id: 'overview',
      label: 'Principal Overview',
      icon: LayoutDashboard,
    },
    {
      id: 'admissions',
      label: 'Admission Reviews',
      icon: FileCheck2,
    },
    {
      id: 'academics',
      label: 'Academic Management',
      icon: BookOpen,
    },
    {
      id: 'students',
      label: 'Student Management',
      icon: Users,
    },
    {
      id: 'notices',
      label: 'Notice Board Management',
      icon: Bell,
    },
    {
      id: 'complaints',
      label: 'Complaints Desk',
      icon: MessageSquareWarning,
    },
    {
      id: 'examinations', label: 'Examination Monitoring', icon: FileCheck2,
    },
    { id: 'sessions', label: 'Academic Session Records', icon: BookOpen },
    {
      id: 'reports',
      label: 'Reports & Analytics',
      icon: Download,
    },

  ];

  // REPORT MODULES

  const reportItems = [
    {
      type: 'students',
      title: 'Student Strength Report',
      description: 'Export student records.',
    },
    {
      type: 'admissions',
      title: 'Admission Statistics',
      description: 'Export admission application records.',
    },
    {
      type: 'attendance',
      title: 'Attendance Report',
      description: 'Export attendance records.',
    },
    {
      type: 'fees',
      title: 'Fee Collection Report',
      description: 'Export school fee records.',
    },
  ] as const;

  // FILTER ADMISSION APPLICATIONS

  const filteredAdmissions = admissions.filter(app => {

    const search = admissionSearch.trim().toLowerCase();

    const matchesSearch = [
      app.student_full_name,
      app.app_ref_no,
      app.admission_no,
      app.father_name,
      app.father_mobile,
    ].some(value =>
      String(value || '').toLowerCase().includes(search)
    );

    const matchesStatus =
      admissionStatus === 'All' ||
      app.status === admissionStatus;

    const matchesClass =
      admissionClass === 'All' ||
      app.class_name === admissionClass;

    return matchesSearch && matchesStatus && matchesClass;
  });

  const admissionClasses = Array.from(
    new Set(admissions.map(app => app.class_name))
  ).filter(Boolean);

  // COMMON STYLES

  const inputClass =
    'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a66b25]';

  const labelClass =
    'mb-1 block text-sm font-semibold text-gray-700';

  const primaryButton =
    'rounded-md bg-[#694321] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#452a15] disabled:opacity-50';

  const sidebarClass =
    'block w-full border-b border-gray-100 px-3 py-2.5 text-left text-sm font-medium text-[#694321] hover:bg-amber-50';

  return (

    <div className="min-h-screen bg-[#f1f2f4] text-gray-900">

      {/* SCHOOL HEADER */}

      <header className="border-b bg-white px-6 py-4">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>

            <h1 className="text-2xl font-bold text-[#694321]">
              {schoolName}
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Principal & Academic Management Workspace
              {' • '}
              {sessionYear}
            </p>

          </div>

          <div className="text-right text-sm text-gray-600">
            Principal: <strong>Principal Office</strong>
          </div>

        </div>

      </header>

      {/* TOP NAVIGATION BAR */}

      <nav className="no-print flex flex-wrap bg-[#694321] px-6 text-white">

        {navItems.map(item => (

          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`px-5 py-3 text-sm font-semibold ${
              section === item.id
                ? 'bg-[#452a15]'
                : 'hover:bg-[#80552e]'
            }`}
          >
            {item.label}
          </button>

        ))}

      </nav>

      {/* LOGIN STATUS */}

      <div className="mx-6 mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400 bg-amber-100 px-4 py-3 text-sm text-[#694321]">

        <span>
          Signed in as Principal — Academic & Campus Control.
        </span>

        <button
          type="button"
          disabled={loading}
          onClick={loadAll}
          className="rounded border border-amber-500 bg-white px-3 py-1 text-xs font-semibold disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Refresh Dashboard'}
        </button>

      </div>

      {/* MAIN DASHBOARD LAYOUT */}

      <div className="mx-auto grid max-w-[1600px] gap-5 px-6 py-6 lg:grid-cols-12">

        {/* LEFT SIDEBAR */}

        <aside className="no-print lg:col-span-2">

          <div className="rounded-md border border-gray-200 bg-white p-4 shadow-sm">

            <h2 className="text-lg font-bold text-[#694321]">
              Principal Menu
            </h2>

            <div className="mb-3 mt-2 h-[2px] w-24 bg-[#c17b28]" />

            <nav className="space-y-1">

              {navItems.map(item => {

                const Icon = item.icon;

                return (

                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex w-full items-center gap-2 rounded px-3 py-2.5 text-left text-sm font-medium ${
                      section === item.id
                        ? 'bg-[#694321] text-white'
                        : 'border-b border-gray-100 text-[#694321] hover:bg-amber-50'
                    }`}
                  >

                    <Icon className="h-4 w-4 shrink-0" />

                    <span>{item.label}</span>

                  </button>

                );
              })}

              <button
                type="button"
                onClick={() => {
                  setAdmissionStatus('Pending');
                  setSection('admissions');
                }}
                className={sidebarClass}
              >
                Pending Admission Applications
              </button>

              <button
                type="button"
                onClick={() => setSection('academics')}
                className={sidebarClass}
              >
                Academic & Timetable Controls
              </button>

              <button
                type="button"
                onClick={() => setSection('notices')}
                className={sidebarClass}
              >
                + Publish New Notice
              </button>

              <button
                type="button"
                onClick={() => {
                  setSection('overview');

                  setTimeout(() => {
                    document
                      .getElementById('principal-modules')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className={sidebarClass}
              >
                Quick Module Launchers
              </button>

              <button
                type="button"
                onClick={() => {
                  setSection('overview');

                  setTimeout(() => {
                    document
                      .getElementById('public-enquiries')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className={sidebarClass}
              >
                Public Enquiries
              </button>

            </nav>

            {/* CSV EXPORT BUTTONS */}

            <div className="mt-5 border-t pt-4">

              <h3 className="mb-2 text-sm font-bold text-[#694321]">
                Download Reports
              </h3>

              {reportItems.map(report => (

                <button
                  key={report.type}
                  type="button"
                  onClick={() => downloadReport(report.type)}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs font-semibold capitalize text-[#694321] hover:bg-amber-50"
                >

                  <Download className="h-4 w-4 shrink-0" />

                  Export {report.type} CSV

                </button>

              ))}

            </div>

          </div>

        </aside>

        {/* RIGHT MAIN WORKSPACE */}

        <main className="min-w-0 lg:col-span-10">

          {/* STUDENT LOGIN CREDENTIALS */}

          {issuedCredentials && (

            <div className="mb-5 rounded-md border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">

              <div className="flex flex-wrap items-start justify-between gap-3">

                <div>

                  <h3 className="font-bold">
                    Student Portal Login Created
                  </h3>

                  <p className="mt-1 text-sm">
                    Student: {issuedCredentials.student_name}
                  </p>

                  <p className="mt-2 text-xs">
                    Share these initial credentials securely with the student or guardian.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-5 rounded border bg-white p-3 font-mono text-sm">

                    <span>
                      Admission No: {issuedCredentials.admission_no}
                    </span>

                    <span>
                      Password: {issuedCredentials.password}
                    </span>

                  </div>

                </div>

                <button
                  type="button"
                  onClick={() => setIssuedCredentials(null)}
                  className="rounded border border-emerald-400 bg-white px-3 py-2 text-xs font-semibold"
                >
                  Dismiss
                </button>

              </div>

            </div>

          )}

          {/* PRINCIPAL DASHBOARD OVERVIEW */}

          {section === 'overview' && (

            <div className="space-y-5">

              {/* SCHOOL BANNER */}

              <section className="overflow-hidden rounded-md shadow-sm">

                <div
                  className="flex min-h-[240px] flex-col items-center justify-center px-6 text-center"
                  style={{
                    background: 'linear-gradient(120deg, #3c291c, #1c2637)',
                  }}
                >

                  <h2 className="text-3xl font-bold text-[#ffe18a]">
                    {schoolName}
                  </h2>

                  <p className="mt-2 text-sm text-gray-200">
                    {schoolAddress}
                  </p>

                  <p className="mt-3 text-sm font-semibold text-[#ffe18a]">
                    Principal Office
                  </p>

                  <p className="mt-1 text-xs text-gray-300">
                    Academic & Campus Administration
                  </p>

                </div>

                {/* PRINCIPAL CONTROL SUMMARY */}

                <div className="border-t-2 border-[#dc8b24] bg-[#1c1b18] p-6">

                  <h3 className="mb-5 text-center text-lg font-bold text-[#ffe18a] underline">
                    Principal Control Summary — {sessionYear}
                  </h3>

                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">

                    {[
                      {
                        label: 'Active Students',
                        value: kpis.total_students,
                        target: 'students',
                      },
                      {
                        label: 'Faculty Members',
                        value: kpis.total_teachers,
                        target: 'academics',
                      },
                      {
                        label: 'Pending Admissions',
                        value: kpis.pending_admissions,
                        target: 'admissions',
                      },
                      {
                        label: 'Published Notices',
                        value: kpis.active_notices,
                        target: 'notices',
                      },
                      {
                        label: 'Open Complaints',
                        value: kpis.pending_complaints,
                        target: 'complaints',
                      },
                      {
                        label: 'Recent Public Enquiries',
                        value: enquiries.length,
                        target: 'overview',
                      },
                    ].map(item => (

                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {

                          if (item.target === 'admissions') {
                            setAdmissionStatus('Pending');
                          }

                          setSection(item.target as PrincipalSection);

                          if (item.label === 'Recent Public Enquiries') {
                            setTimeout(() => {
                              document
                                .getElementById('public-enquiries')
                                ?.scrollIntoView({ behavior: 'smooth' });
                            }, 100);
                          }

                        }}
                        className="rounded-md p-3 text-center hover:bg-white/10"
                      >

                        <p className="text-sm font-semibold text-[#efa45e]">
                          {item.label}
                        </p>

                        <p className="mt-2 text-3xl font-extrabold text-white">
                          {item.value ?? '—'}
                        </p>

                      </button>

                    ))}

                  </div>

                  <p className="mt-5 text-right text-xs font-semibold text-[#ffe18a]">
                    Date: {new Date().toLocaleDateString('en-IN')}
                  </p>

                </div>

              </section>

              {/* QUICK MODULE LAUNCHERS */}

              <section
                id="principal-modules"
                className="rounded-md border bg-white p-5"
              >

                <h2 className="mb-4 text-lg font-bold text-[#694321]">
                  Principal Management Modules
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                  {navItems
                    .filter(item => item.id !== 'overview')
                    .map(item => {

                      const Icon = item.icon;

                      return (

                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSection(item.id)}
                          className="flex items-center gap-4 rounded-md border border-[#d9c6ae] bg-[#fffdf9] p-5 text-left text-[#694321] transition hover:bg-amber-50 hover:shadow"
                        >

                          <Icon className="h-7 w-7 shrink-0" />

                          <div>

                            <p className="font-bold">
                              {item.label}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              Open Management Module
                            </p>

                          </div>

                        </button>

                      );
                    })}

                </div>

              </section>

              {/* ADMISSION AND NOTICE SUMMARY */}

              <div className="grid gap-5 md:grid-cols-2">

                <section className="rounded-md border bg-white p-5">

                  <div className="flex items-center justify-between border-b pb-3">

                    <h3 className="font-bold text-[#694321]">
                      Recent Admission Applications
                    </h3>

                    <button
                      type="button"
                      onClick={() => {
                        setAdmissionStatus('All');
                        setSection('admissions');
                      }}
                      className="text-xs font-semibold text-[#a66b25]"
                    >
                      View All
                    </button>

                  </div>

                  {[...admissions]
                    .sort((a, b) => b.created_at.localeCompare(a.created_at))
                    .slice(0, 5)
                    .map(app => (

                    <div
                      key={app.id}
                      className="flex justify-between gap-3 border-b py-3 text-sm"
                    >

                      <div>

                        <p className="font-semibold">
                          {app.student_full_name}
                        </p>

                        <p className="text-xs text-gray-500">
                          Class: {app.class_name} — {app.app_ref_no}
                        </p>

                      </div>

                      <span className="text-xs font-semibold text-[#694321]">
                        {app.status}
                      </span>

                    </div>

                  ))}

                  {admissions.length === 0 && (

                    <p className="py-4 text-sm text-gray-500">
                      No admission applications found.
                    </p>

                  )}

                </section>

                <section className="rounded-md border bg-white p-5">

                  <div className="flex items-center justify-between border-b pb-3">

                    <h3 className="font-bold text-[#694321]">
                      Recent School Notices
                    </h3>

                    <button
                      type="button"
                      onClick={() => setSection('notices')}
                      className="text-xs font-semibold text-[#a66b25]"
                    >
                      Manage
                    </button>

                  </div>

                  {[...notices]
                    .sort((a, b) => b.notice_date.localeCompare(a.notice_date))
                    .slice(0, 5)
                    .map(notice => (

                    <div
                      key={notice.id}
                      className="flex justify-between gap-3 border-b py-3 text-sm"
                    >

                      <div>

                        <p className="font-semibold">
                          {notice.title}
                        </p>

                        <p className="text-xs text-gray-500">
                          {notice.notice_date}
                        </p>

                      </div>

                      <span className="text-xs font-semibold text-[#694321]">
                        {notice.is_published ? 'Published' : 'Draft'}
                      </span>

                    </div>

                  ))}

                  {notices.length === 0 && (

                    <p className="py-4 text-sm text-gray-500">
                      No notices found.
                    </p>

                  )}

                </section>

              </div>

              {/* PUBLIC ENQUIRIES */}

              <section
                id="public-enquiries"
                className="rounded-md border bg-white p-5"
              >

                <h3 className="border-b pb-3 text-lg font-bold text-[#694321]">
                  Recent Public Enquiries
                </h3>

                {enquiries.map(eq => (

                  <div key={eq.id} className="border-b py-4 text-sm">

                    <div className="flex flex-wrap justify-between gap-2 font-semibold">

                      <span>
                        {eq.name}
                      </span>

                      <span className="text-xs text-gray-500">
                        {eq.created_at.slice(0, 10)}
                      </span>

                    </div>

                    <p className="mt-1 text-xs text-gray-500">
                      {eq.phone || eq.email || 'No contact information'}
                    </p>

                    <p className="mt-2 text-gray-700">
                      {eq.message}
                    </p>

                  </div>

                ))}

                {enquiries.length === 0 && (

                  <p className="py-5 text-sm text-gray-500">
                    No enquiries received yet.
                  </p>

                )}

              </section>

            </div>

          )}

          {/* ADMISSION MANAGEMENT */}

          {section === 'admissions' && (

            <section className="rounded-md border bg-white p-6">

              <h2 className="text-xl font-bold text-[#694321]">
                Admission Applications Review
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Approving an application automatically enrolls the student
                and generates the admission number and portal login.
              </p>

              {/* SEARCH AND FILTER */}

              <div className="my-5 grid gap-3 md:grid-cols-3">

                <div>

                  <label className={labelClass}>
                    Search Student
                  </label>

                  <input
                    value={admissionSearch}
                    onChange={e => setAdmissionSearch(e.target.value)}
                    placeholder="Name, admission no, mobile..."
                    className={inputClass}
                  />

                </div>

                <div>

                  <label className={labelClass}>
                    Select Class
                  </label>

                  <select
                    value={admissionClass}
                    onChange={e => setAdmissionClass(e.target.value)}
                    className={inputClass}
                  >

                    <option value="All">All Classes</option>

                    {admissionClasses.map(name => (

                      <option key={name} value={name}>
                        {name}
                      </option>

                    ))}

                  </select>

                </div>

                <div>

                  <label className={labelClass}>
                    Application Status
                  </label>

                  <select
                    value={admissionStatus}
                    onChange={e => setAdmissionStatus(e.target.value)}
                    className={inputClass}
                  >

                    <option value="All">All Applications</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>

                  </select>

                </div>

              </div>

              <div className="mb-4 flex flex-wrap justify-between gap-3">

                <p className="text-sm font-semibold text-gray-600">
                  Applications: {filteredAdmissions.length}
                </p>

                <button
                  type="button"
                  onClick={() => downloadReport('admissions')}
                  className={primaryButton}
                >
                  Download Admission CSV
                </button>

              </div>

              {/* ADMISSION TABLE */}

              <div className="overflow-x-auto">

                <table className="w-full border-collapse text-left text-sm">

                  <thead className="bg-[#694321] text-white">

                    <tr>

                      <th className="p-3">Reference / Admission No</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Class</th>
                      <th className="p-3">Guardian</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>

                    </tr>

                  </thead>

                  <tbody>

                    {filteredAdmissions.map(app => (

                      <tr
                        key={app.id}
                        className="border-b hover:bg-amber-50"
                      >

                        <td className="p-3">

                          <p className="font-semibold text-[#694321]">
                            {app.app_ref_no}
                          </p>

                          {app.admission_no && (

                            <p className="text-xs text-green-700">
                              {app.admission_no}
                            </p>

                          )}

                        </td>

                        <td className="p-3">

                          <p className="font-semibold">
                            {app.student_full_name}
                          </p>

                          <p className="text-xs text-gray-500">
                            {app.gender} · DOB: {app.date_of_birth}
                          </p>

                        </td>

                        <td className="p-3">
                          {app.class_name} ({app.section_name})
                        </td>

                        <td className="p-3">

                          <p>{app.father_name || '—'}</p>

                          <p className="text-xs text-gray-500">
                            {app.father_mobile || '—'}
                          </p>

                        </td>

                        <td className="p-3">

                          <span className={`rounded px-2 py-1 text-xs font-semibold ${
                            app.status === 'Approved'
                              ? 'bg-green-100 text-green-700'
                              : app.status === 'Rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}>
                            {app.status}
                          </span>

                        </td>

                        <td className="p-3 text-right">

                          {app.status !== 'Approved' ? (

                            <div className="inline-flex flex-wrap gap-2">

                              <button
                                type="button"
                                disabled={reviewingId !== null}
                                onClick={() => handleReviewAdmission(app, 'Approved')}
                                className="inline-flex items-center gap-1 rounded bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                              >

                                <CheckCircle className="h-4 w-4" />
                                Approve

                              </button>

                              {app.status !== 'Rejected' && (

                                <button
                                  type="button"
                                  disabled={reviewingId !== null}
                                  onClick={() => handleReviewAdmission(app, 'Rejected')}
                                  className="inline-flex items-center gap-1 rounded border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >

                                  <XCircle className="h-4 w-4" />
                                  Reject

                                </button>

                              )}

                            </div>

                          ) : (

                            <span className="font-semibold text-green-700">
                              Enrolled
                            </span>

                          )}

                        </td>

                      </tr>

                    ))}

                    {filteredAdmissions.length === 0 && (

                      <tr>

                        <td
                          colSpan={6}
                          className="p-8 text-center text-gray-500"
                        >
                          No matching admission applications found.
                        </td>

                      </tr>

                    )}

                  </tbody>

                </table>

              </div>

            </section>

          )}

          {/* ACADEMIC MANAGEMENT */}

          {section === 'academics' && (

            <AcademicManagementModule
              showToast={showToast}
            />

          )}

          {/* STUDENT MANAGEMENT */}

          {section === 'students' && (

            <StudentManagementSuite
              site={site}
              classes={classes}
              showToast={showToast}
            />

          )}

          {/* NOTICE BOARD MANAGEMENT */}

          {section === 'notices' && (

            <div className="space-y-5">

              <form
                key={noticeFormKey}
                onSubmit={handleCreateNotice}
                className="rounded-md border bg-white p-6"
              >

                <h2 className="border-b pb-4 text-xl font-bold text-[#694321]">
                  Publish Official Notice / Circular
                </h2>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">

                  <div className="sm:col-span-2">

                    <label className={labelClass}>
                      Notice Title *
                    </label>

                    <input
                      required
                      value={noticeForm.title}
                      onChange={e => setNoticeForm({
                        ...noticeForm,
                        title: e.target.value,
                      })}
                      className={inputClass}
                      placeholder="Enter notice title"
                    />

                  </div>

                  <div>

                    <label className={labelClass}>
                      Notice Date
                    </label>

                    <input
                      type="date"
                      required
                      value={noticeForm.notice_date}
                      onChange={e => setNoticeForm({
                        ...noticeForm,
                        notice_date: e.target.value,
                      })}
                      className={inputClass}
                    />

                  </div>

                  <div className="sm:col-span-3">

                    <label className={labelClass}>
                      Notice Description *
                    </label>

                    <textarea
                      required
                      rows={5}
                      value={noticeForm.description}
                      onChange={e => setNoticeForm({
                        ...noticeForm,
                        description: e.target.value,
                      })}
                      className={inputClass}
                      placeholder="Write your official notice here..."
                    />

                  </div>

                  <div>

                    <label className={labelClass}>
                      Upload PDF Circular
                    </label>

                    <input
                      type="file"
                      accept=".pdf"
                      onChange={e =>
                        setNoticePdf(e.target.files?.[0] || null)
                      }
                      className={inputClass}
                    />

                  </div>

                  <div>

                    <label className={labelClass}>
                      Upload Notice Image
                    </label>

                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={e =>
                        setNoticeImg(e.target.files?.[0] || null)
                      }
                      className={inputClass}
                    />

                  </div>

                  <div className="space-y-3 text-sm">

                    <label className="flex items-center gap-2">

                      <input
                        type="checkbox"
                        checked={noticeForm.is_published}
                        onChange={e => setNoticeForm({
                          ...noticeForm,
                          is_published: e.target.checked,
                        })}
                      />

                      Publish Immediately

                    </label>

                    <label className="flex items-center gap-2">

                      <input
                        type="checkbox"
                        checked={noticeForm.is_important}
                        onChange={e => setNoticeForm({
                          ...noticeForm,
                          is_important: e.target.checked,
                        })}
                      />

                      Mark as Important

                    </label>

                    <label className="flex items-center gap-2">

                      <input
                        type="checkbox"
                        checked={noticeForm.is_emergency}
                        onChange={e => setNoticeForm({
                          ...noticeForm,
                          is_emergency: e.target.checked,
                        })}
                      />

                      Emergency Notice

                    </label>

                  </div>

                </div>

                <div className="mt-6 flex justify-end gap-3">

                  <button
                    type="button"
                    onClick={() => {
                      setNoticeForm(emptyNotice());
                      setNoticePdf(null);
                      setNoticeImg(null);
                      setNoticeFormKey(previous => previous + 1);
                    }}
                    className="rounded border px-5 py-2 text-sm"
                  >
                    Clear Form
                  </button>

                  <button
                    type="submit"
                    disabled={noticeSaving}
                    className={primaryButton}
                  >
                    {noticeSaving ? 'Saving...' : 'Save Notice'}
                  </button>

                </div>

              </form>

              {/* ALL SCHOOL NOTICES */}

              <section className="rounded-md border bg-white p-6">

                <h3 className="mb-4 text-lg font-bold text-[#694321]">
                  All School Notices ({notices.length})
                </h3>

                <div className="divide-y">

                  {notices.map(notice => (

                    <div
                      key={notice.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >

                      <div className="max-w-xl">

                        <h4 className="font-bold">
                          {notice.title}
                        </h4>

                        <p className="mt-1 text-xs text-gray-500">
                          {notice.notice_date}
                        </p>

                        <p className="mt-2 text-sm text-gray-700">
                          {notice.description}
                        </p>

                      </div>

                      <div className="flex flex-wrap items-center gap-2">

                        <button
                          type="button"
                          onClick={() => toggleNoticeFlag(notice, 'is_published')}
                          className={`rounded px-3 py-2 text-xs font-semibold ${
                            notice.is_published
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {notice.is_published ? 'Published' : 'Draft'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleNoticeFlag(notice, 'is_important')}
                          className={`rounded px-3 py-2 text-xs font-semibold ${
                            notice.is_important
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {notice.is_important ? 'Important' : 'Standard'}
                        </button>

                        <button
                          type="button"
                          title="Delete Notice"
                          onClick={() => handleDeleteNotice(notice.id)}
                          className="rounded border border-red-200 p-2 text-red-600 hover:bg-red-50"
                        >

                          <Trash2 className="h-4 w-4" />

                        </button>

                      </div>

                    </div>

                  ))}

                  {notices.length === 0 && (

                    <p className="py-5 text-sm text-gray-500">
                      No school notices available.
                    </p>

                  )}

                </div>

              </section>

            </div>

          )}

          {/* COMPLAINT MANAGEMENT */}

          {section === 'complaints' && (

            <section className="rounded-md border bg-white p-6">

              <h2 className="border-b pb-4 text-xl font-bold text-[#694321]">
                Student & Parent Complaints Desk
              </h2>

              <div className="mt-5 space-y-4">

                {complaints.map(complaint => (

                  <div
                    key={complaint.id}
                    className="rounded-md border border-gray-200 p-5"
                  >

                    <div className="flex flex-wrap items-center justify-between gap-2">

                      <h3 className="font-bold">
                        {complaint.subject}
                      </h3>

                      <span className={`rounded px-3 py-1 text-xs font-semibold ${
                        complaint.status === 'Resolved'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {complaint.status}
                      </span>

                    </div>

                    <p className="mt-2 text-xs text-gray-500">
                      Submitted by: {complaint.submitted_by}
                      {' · '}
                      {complaint.created_at.slice(0, 10)}
                    </p>

                    <p className="mt-3 text-sm text-gray-700">
                      {complaint.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3">

                      <input
                        value={
                          remarksMap[complaint.id] ??
                          complaint.remarks ??
                          ''
                        }
                        onChange={e => setRemarksMap(previous => ({
                          ...previous,
                          [complaint.id]: e.target.value,
                        }))}
                        placeholder="Enter resolution remarks..."
                        className="min-w-[180px] flex-1 rounded border border-gray-300 px-3 py-2 text-sm"
                      />

                      <button
                        type="button"
                        onClick={() => handleResolveComplaint(complaint)}
                        className="rounded bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                      >
                        {complaint.status === 'Resolved'
                          ? 'Update Remarks'
                          : 'Mark Resolved'}
                      </button>

                    </div>

                  </div>

                ))}

                {complaints.length === 0 && (

                  <p className="py-5 text-sm text-gray-500">
                    No complaints recorded.
                  </p>

                )}

              </div>

            </section>

          )}

          {(section === 'examinations' || section === 'sessions') && (
            <PrincipalExamRecords key={section} mode={section} showToast={showToast} />
          )}

          {/* REPORTS AND ANALYTICS */}

          {section === 'reports' && (

            <section className="rounded-md border bg-white p-6">

              <h2 className="border-b pb-4 text-xl font-bold text-[#694321]">
                Reports & Analytics
              </h2>

              <p className="mt-3 text-sm text-gray-500">
                Download official school reports in CSV format.
                These files can also be opened in Microsoft Excel.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">

                {reportItems.map(report => (

                  <div
                    key={report.type}
                    className="rounded-md border border-[#d9c6ae] bg-[#fffdf9] p-5"
                  >

                    <Download className="mb-3 h-7 w-7 text-[#694321]" />

                    <h3 className="font-bold text-[#694321]">
                      {report.title}
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      {report.description}
                    </p>

                    <button
                      type="button"
                      onClick={() => downloadReport(report.type)}
                      className={`${primaryButton} mt-4`}
                    >
                      Download CSV
                    </button>

                  </div>

                ))}

              </div>

            </section>

          )}

        </main>

      </div>

      {/* FOOTER */}

      <footer className="mt-5 border-t bg-white px-6 py-4 text-center text-xs text-gray-500">

        © {new Date().getFullYear()} {schoolName}.
        Principal Academic Management Portal.

      </footer>

    </div>

  );
};


interface PrincipalExamRow {
  id: number; exam_name: string; session_year: string; class_name: string;
  status: string; registered_students: number; pending_theory: number;
  pending_practical: number; published_results: number; passed: number; failed: number;
}
interface PrincipalSessionRow {
  id: number; session_year: string; status: string; start_date: string; end_date: string;
  promoted: number; retained: number; pending: number; outstanding_fees: number;
}
function PrincipalExamRecords({ mode, showToast }: {
  mode: 'examinations' | 'sessions'; showToast: PrincipalDashboardProps['showToast'];
}) {
  const [exams, setExams] = useState<PrincipalExamRow[]>([]);
  const [sessions, setSessions] = useState<PrincipalSessionRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [session, setSession] = useState('');
  const [className, setClassName] = useState('');
  const [selected, setSelected] = useState<PrincipalExamRow | null>(null);
  const load = async () => {
    setBusy(true); setError(''); setSelected(null);
    try {
      if (mode === 'examinations') {
        const data = await apiRequest<{ examinations: PrincipalExamRow[] }>('/api/principal/offline-examinations');
        setExams(data.examinations || []);
      } else {
        const data = await apiRequest<{ sessions: PrincipalSessionRow[] }>('/api/principal/academic-sessions');
        setSessions(data.sessions || []);
      }
    } catch (e) { setError((e as Error).message); setExams([]); setSessions([]); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [mode]);
  const btn = 'rounded bg-[#694321] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
  const field = 'rounded border bg-white px-3 py-2 text-sm';
  const rows = exams.filter(r => (!session || r.session_year === session) && (!className || r.class_name === className) && `${r.exam_name} ${r.class_name} ${r.status}`.toLowerCase().includes(search.toLowerCase()));
  const detail = selected;
  const download = async (path: string, name: string) => {
    try { await downloadAuthorizedFile(path, name); } catch(e) { showToast('error', (e as Error).message); }
  };
  return <section className="rounded-md border bg-white p-5 space-y-5">
    <div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-bold text-[#694321]">{mode === 'examinations' ? 'Examination Monitoring' : 'Academic Session Records'}</h2><button className={btn} disabled={busy} onClick={load}>Refresh</button></div>
    <p className="text-sm text-gray-600">Read-only oversight. Examination marks, publication and session transitions are managed by the authorized Exam Controller. Teacher assignments remain in Principal Academic Management.</p>
    {busy && <p>Loading records...</p>}
    {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-700">Unable to load records: {error}</p>}
    {!busy && !error && (mode === 'examinations' ? <>
      <div className="grid gap-3 sm:grid-cols-3">
        <input className={field} placeholder="Search examinations" value={search} onChange={e=>setSearch(e.target.value)} />
        <select className={field} value={session} onChange={e=>setSession(e.target.value)}><option value="">All sessions</option>{Array.from(new Set(exams.map(r=>r.session_year))).map(v=><option key={v}>{v}</option>)}</select>
        <select className={field} value={className} onChange={e=>setClassName(e.target.value)}><option value="">All classes</option>{Array.from(new Set(exams.map(r=>r.class_name))).map(v=><option key={v}>{v}</option>)}</select>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[#694321] text-white"><tr>{['Examination','Session','Class','Status','Students','Theory pending','Practical pending','Published','Action'].map(v=><th key={v} className="p-3">{v}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={`${r.id}-${r.class_name}`} className="border-b">{[r.exam_name,r.session_year,r.class_name,r.status,r.registered_students,r.pending_theory,r.pending_practical,r.published_results].map((v,i)=><td key={i} className="p-3">{v ?? '—'}</td>)}<td className="p-3"><button className={btn} onClick={()=>setSelected(r)}>View</button></td></tr>)}</tbody></table>{!rows.length && <p className="p-4 text-gray-500">No matching examinations.</p>}</div>
      {detail && <div className="rounded border p-4 space-y-3"><h3 className="font-bold">{detail.exam_name} — Result summary</h3><p>Passed: {detail.passed ?? '—'} | Failed: {detail.failed ?? '—'}</p><div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>download(`/api/principal/offline-examinations/${detail.id}/results.csv`,`exam-${detail.id}-results.csv`)}>Download Results CSV</button><button className={btn} onClick={()=>download(`/api/principal/offline-examinations/${detail.id}/cross-list.pdf`,`exam-${detail.id}-cross-list.pdf`)}>Download Cross List PDF</button><button className={field} onClick={()=>setSelected(null)}>Close</button></div></div>}
    </> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[#694321] text-white"><tr>{['Session','Status','Start','End','Promoted','Retained','Pending','Outstanding fees'].map(v=><th key={v} className="p-3">{v}</th>)}</tr></thead><tbody>{sessions.map(r=><tr key={r.id} className="border-b">{[r.session_year,r.status,r.start_date,r.end_date,r.promoted,r.retained,r.pending,r.outstanding_fees == null ? '—' : r.outstanding_fees.toLocaleString('en-IN',{style:'currency',currency:'INR'})].map((v,i)=><td key={i} className="p-3">{v ?? '—'}</td>)}</tr>)}</tbody></table>{!sessions.length && <p className="p-4 text-gray-500">No session records available.</p>}</div>)}
  </section>;
}