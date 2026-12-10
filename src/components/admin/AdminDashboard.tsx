import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, UserPlus, Users, Shield,
  IndianRupee, Settings, KeyRound, Trash2,
  Edit3, Download, Calendar
} from 'lucide-react';

import { apiRequest, downloadAuthorizedFile } from '../../lib/api';
import type { SiteSettings } from '../../types';
import { AdminAddTeacher, AdminTeacherDirectory } from './AdminTeacherModules';
import { AdminFeeManagement } from './AdminFeeManagement';
import { AdminSiteEditor } from './AdminSiteEditor';

interface AdminDashboardProps {
  site: SiteSettings | null;
  onSiteUpdated: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}

type AdminSection = 'overview' | 'add_teacher' | 'teachers' | 'authorities' | 'fees' | 'site' | 'examinations' | 'sessions';

interface AuthorityRow {
  id: number;
  login_id: string;
  role: 'principal' | 'chairman' | 'exam_controller';
  full_name: string;
  status: string;
  phone: string;
  email: string;
  employee_id: string;
  designation: string;
  details_json: string;
}

const emptyAuthority = {
  role: 'principal' as AuthorityRow['role'],
  full_name: '',
  login_id: '',
  password: '',
  email: '',
  phone: '',
  employee_id: '',
  designation: '',
  office_location: 'Administrative Block',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  site, onSiteUpdated, showToast
}) => {

  const [section, setSection] = useState<AdminSection>('overview');

  const [overview, setOverview] = useState<{
    kpis: Record<string, number>;
    recent_teachers: {
      id: number;
      full_name: string;
      employee_id: string;
      designation: string;
      status: string;
    }[];
    recent_authorities: AuthorityRow[];
  } | null>(null);

  const [teachers, setTeachers] = useState<never[]>([]);
  const [authorities, setAuthorities] = useState<AuthorityRow[]>([]);
  const [authForm, setAuthForm] = useState({ ...emptyAuthority });
  const [editingAuthId, setEditingAuthId] = useState<number | null>(null);
  const [resetAuthId, setResetAuthId] = useState<number | null>(null);
  const [resetPwd, setResetPwd] = useState('');

  const loadAll = async () => {
    try {
      const [ov, tList, aList] = await Promise.all([
        apiRequest<typeof overview>('/api/admin/overview'),
        apiRequest<{ teachers: never[] }>('/api/admin/teachers'),
        apiRequest<{ authorities: AuthorityRow[] }>('/api/admin/authorities'),
      ]);

      setOverview(ov);
      setTeachers(tList.teachers);
      setAuthorities(aList.authorities);

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveAuthority = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const res = await apiRequest<{ message: string }>(
        editingAuthId
          ? `/api/admin/authorities/${editingAuthId}`
          : '/api/admin/authorities',
        {
          method: editingAuthId ? 'PUT' : 'POST',
          body: JSON.stringify(authForm),
        }
      );

      showToast('success', res.message);
      setEditingAuthId(null);
      setAuthForm({ ...emptyAuthority });
      await loadAll();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetAuthId) return;

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/authorities/${resetAuthId}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({
            new_password: resetPwd,
            force_password_change: true,
          }),
        }
      );

      showToast('success', res.message);
      setResetAuthId(null);
      setResetPwd('');

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleDeleteAuthority = async (id: number) => {
    if (!window.confirm('Delete this authority account?')) return;

    try {
      await apiRequest(`/api/admin/authorities/${id}`, {
        method: 'DELETE',
      });

      showToast('success', 'Authority account removed.');
      await loadAll();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const toggleAuthorityStatus = async (auth: AuthorityRow) => {
    const nextStatus = auth.status === 'Active' ? 'Inactive' : 'Active';

    try {
      await apiRequest(`/api/admin/authorities/${auth.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...auth,
          status: nextStatus,
        }),
      });

      showToast('success', `${auth.full_name} marked ${nextStatus}.`);
      await loadAll();

    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const openAuthority = (role: AuthorityRow['role']) => {
    setEditingAuthId(null);
    setAuthForm({ ...emptyAuthority, role });
    setSection('authorities');
  };

  const downloadSource = () => {
    downloadAuthorizedFile(
      '/api/admin/export-source-zip',
      'roy-school-portal.zip'
    ).catch((err) => {
      showToast('error', (err as Error).message);
    });
  };

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'add_teacher', label: '+ Add New Teacher', icon: UserPlus },
    { id: 'teachers', label: 'Teacher Directory', icon: Users },
    { id: 'authorities', label: 'Authority Management', icon: Shield },
    { id: 'fees', label: 'Fee Management', icon: IndianRupee },
    { id: 'site', label: 'Edit base.html', icon: Settings },
    { id: 'examinations', label: 'Examination Overview', icon: LayoutDashboard },
    { id: 'sessions', label: 'Academic Session Records', icon: Calendar },
  ];

  const schoolName = site?.school_name || 'Roy School Portal';
  const sessionYear = site?.session_year || '2026–27';
  const schoolAddress = site?.address || 'Greater Noida, Uttar Pradesh';

  const inputClass =
    'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-amber-600 outline-none';

  const sidebarClass =
    'block w-full border-b border-gray-100 px-3 py-2.5 text-left text-sm font-medium text-[#694321] hover:bg-amber-50';

  return (

    <div className="min-h-screen bg-[#f1f2f4]">

      {/* SCHOOL HEADER */}

      <header className="border-b bg-white px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h1 className="text-2xl font-bold text-[#694321]">
              {schoolName}
            </h1>

            <p className="text-sm text-gray-500">
              Administrative Management Workspace • {sessionYear}
            </p>
          </div>

          <div className="text-sm text-gray-600">
            Admin: <strong>System Administrator</strong>
          </div>

        </div>
      </header>

      {/* TOP NAVIGATION */}

      <nav className="no-print flex flex-wrap bg-[#694321] px-6 text-white">

        {navItems.map((item) => (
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

      <div className="mx-6 mt-3 rounded border border-amber-400 bg-amber-100 px-4 py-3 text-sm text-[#694321]">
        Signed in as System Administrator (Admin).
      </div>

      {/* MAIN LAYOUT */}

      <div className="mx-auto grid max-w-[1600px] gap-5 px-6 py-6 lg:grid-cols-12">

        {/* LEFT SIDEBAR */}

        <aside className="no-print lg:col-span-2">

          <div className="rounded-md border bg-white p-4 shadow-sm">

            <h2 className="text-lg font-bold text-gray-900">
              Admin Menu
            </h2>

            <div className="mb-3 mt-2 h-[2px] w-24 bg-[#c17b28]" />

            {navItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`block w-full rounded px-3 py-2.5 text-left text-sm ${
                  section === item.id
                    ? 'bg-[#694321] text-white'
                    : 'border-b text-[#694321] hover:bg-amber-50'
                }`}
              >
                {item.label}
                {item.id === 'teachers' ? ` (${teachers.length})` : ''}
              </button>
            ))}

            <button
              type="button"
              onClick={() => openAuthority('principal')}
              className={sidebarClass}
            >
              Principal Accounts
            </button>

            <button
              type="button"
              onClick={() => openAuthority('chairman')}
              className={sidebarClass}
            >
              Chairman Accounts
            </button>

            <button
              type="button"
              onClick={() => openAuthority('exam_controller')}
              className={sidebarClass}
            >
              Exam Controller Accounts
            </button>

            <button
              type="button"
              onClick={() => setSection('fees')}
              className={sidebarClass}
            >
              Fee Management System
            </button>

            <button
              type="button"
              onClick={() => setSection('fees')}
              className={sidebarClass}
            >
              + Add Fee Structure
            </button>

            <button
              type="button"
              onClick={() => setSection('fees')}
              className={sidebarClass}
            >
              Student Fee Records
            </button>

            <button
              type="button"
              onClick={() => setSection('site')}
              className={sidebarClass}
            >
              Edit base.html (Header/Body/Footer)
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('overview');
                setTimeout(() => {
                  document.getElementById('quick-modules')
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
                  document.getElementById('staff-summary')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className={sidebarClass}
            >
              Authority & Staff Summary
            </button>

            {navItems.filter(item => item.id === 'examinations' || item.id === 'sessions').map(item => (
              <button key={item.id} type="button" onClick={() => setSection(item.id)} className={sidebarClass}>{item.label}</button>
            ))}

            <button
              type="button"
              onClick={downloadSource}
              className="mt-5 flex w-full items-center gap-2 rounded border bg-amber-50 px-3 py-3 text-xs font-bold text-[#694321]"
            >
              <Download className="h-4 w-4" />
              Download Source (.zip)
            </button>

          </div>

        </aside>

        {/* RIGHT WORKSPACE */}

        <main className="min-w-0 lg:col-span-10">

          {/* DASHBOARD OVERVIEW */}

          {section === 'overview' && (

            <div className="space-y-5">

              <section className="overflow-hidden rounded-md shadow-sm">

                {/* SCHOOL BANNER */}

                <div
                  className="flex min-h-[240px] flex-col items-center justify-center px-6 text-center"
                  style={{
                    background: 'linear-gradient(120deg, #3c291c, #1c2637)',
                  }}
                >
                  <h2 className="text-2xl font-bold text-[#ffe18a]">
                    {schoolName}
                  </h2>

                  <p className="mt-2 text-sm text-gray-200">
                    {schoolAddress}
                  </p>
                </div>

                {/* CONTROL SUMMARY */}

                <div className="border-t-2 border-[#dc8b24] bg-[#1c1b18] p-6">

                  <h3 className="mb-5 text-center text-lg font-bold text-[#ffe18a] underline">
                    Admin Control Summary — {sessionYear}
                  </h3>

                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">

                    {[
                      {
                        label: 'Total Teachers',
                        value: overview?.kpis.total_teachers ?? teachers.length,
                        target: 'teachers',
                      },
                      {
                        label: 'Authority Accounts',
                        value: overview?.kpis.authorities_count ?? authorities.length,
                        target: 'authorities',
                      },
                      {
                        label: 'Active Students',
                        value: overview?.kpis.total_students ?? '—',
                      },
                      {
                        label: 'Pending Admissions',
                        value: overview?.kpis.pending_admissions ?? '—',
                      },
                      {
                        label: 'Fee Collected',
                        value: overview?.kpis.total_collected == null
                          ? '—'
                          : `₹${overview.kpis.total_collected.toLocaleString('en-IN')}`,
                        target: 'fees',
                      },
                      {
                        label: 'Pending / Overdue Fees',
                        value: overview?.kpis.total_pending_fees == null
                          ? '—'
                          : `₹${overview.kpis.total_pending_fees.toLocaleString('en-IN')}`,
                        target: 'fees',
                      },
                    ].map((item) => (

                      <button
                        key={item.label}
                        type="button"
                        disabled={!item.target}
                        onClick={() => {
                          if (item.target) {
                            setSection(item.target as AdminSection);
                          }
                        }}
                        className="rounded p-3 text-center enabled:hover:bg-white/10"
                      >
                        <p className="text-sm font-semibold text-[#efa45e]">
                          {item.label}
                        </p>

                        <p className="mt-2 text-3xl font-extrabold text-white">
                          {item.value}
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
                id="quick-modules"
                className="rounded-md border bg-white p-5"
              >

                <h2 className="mb-4 text-lg font-bold">
                  Administration Modules & Site Controls
                </h2>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

                  {navItems.filter((item) => item.id !== 'overview').map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        className="flex items-center gap-4 rounded border border-[#d9c6ae] bg-[#fffdf9] p-5 text-left text-[#694321] hover:bg-amber-50 hover:shadow"
                      >
                        <Icon className="h-7 w-7 shrink-0" />

                        <div>
                          <p className="font-bold">{item.label}</p>
                          <p className="text-xs text-gray-500">
                            Open Management Module
                          </p>
                        </div>

                      </button>
                    );
                  })}

                </div>

              </section>

              {/* STAFF SUMMARY */}

              <div id="staff-summary" className="grid gap-5 md:grid-cols-2">

                <section className="rounded-md border bg-white p-5">

                  <h3 className="border-b pb-3 font-bold text-[#694321]">
                    Authority Accounts
                  </h3>

                  {(overview?.recent_authorities || []).map((a) => (
                    <div key={a.id} className="flex justify-between border-b py-3 text-sm">
                      <div>
                        <p className="font-semibold">{a.full_name}</p>
                        <p className="text-xs text-gray-500">{a.designation}</p>
                      </div>

                      <span>{a.status}</span>
                    </div>
                  ))}

                  {!overview?.recent_authorities?.length && (
                    <p className="py-4 text-sm text-gray-500">
                      No recent authority accounts.
                    </p>
                  )}

                </section>

                <section className="rounded-md border bg-white p-5">

                  <h3 className="border-b pb-3 font-bold text-[#694321]">
                    Recent Teacher Registrations
                  </h3>

                  {(overview?.recent_teachers || []).map((t) => (
                    <div key={t.id} className="flex justify-between border-b py-3 text-sm">

                      <div>
                        <p className="font-semibold">{t.full_name}</p>
                        <p className="text-xs text-gray-500">
                          {t.employee_id} · {t.designation}
                        </p>
                      </div>

                      <span>{t.status}</span>

                    </div>
                  ))}

                  {!overview?.recent_teachers?.length && (
                    <p className="py-4 text-sm text-gray-500">
                      No recent teacher registrations.
                    </p>
                  )}

                </section>

              </div>

            </div>

          )}

          {/* ADD TEACHER */}

          {section === 'add_teacher' && (
            <AdminAddTeacher
              onCreated={() => {
                loadAll();
                setSection('teachers');
              }}
              showToast={showToast}
            />
          )}

          {/* TEACHER DIRECTORY */}

          {section === 'teachers' && (
            <AdminTeacherDirectory
              teachers={teachers}
              onRefresh={loadAll}
              showToast={showToast}
            />
          )}

          {/* AUTHORITY MANAGEMENT */}

          {section === 'authorities' && (

            <div className="space-y-5">

              <form
                onSubmit={handleSaveAuthority}
                className="rounded-md border bg-white p-6"
              >

                <h2 className="mb-5 border-b pb-3 text-xl font-bold text-[#694321]">
                  {editingAuthId
                    ? 'Edit Authority Account'
                    : 'Create Authority Account'}
                </h2>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">

                  <div>
                    <label className="mb-1 block text-sm font-semibold">
                      Authority Role
                    </label>

                    <select
                      value={authForm.role}
                      onChange={(e) => setAuthForm({
                        ...authForm,
                        role: e.target.value as AuthorityRow['role'],
                      })}
                      className={inputClass}
                    >
                      <option value="principal">Principal</option>
                      <option value="chairman">Chairman</option>
                      <option value="exam_controller">Exam Controller</option>
                    </select>
                  </div>

                  {([
                    ['full_name', 'Full Name', 'text'],
                    ['login_id', 'Login ID', 'text'],
                    ['employee_id', 'Employee ID', 'text'],
                    ['designation', 'Designation', 'text'],
                    ['email', 'Email Address', 'email'],
                    ['phone', 'Mobile Number', 'tel'],
                    ['office_location', 'Office Location', 'text'],
                  ] as const).map(([field, label, type]) => (

                    <div key={field}>

                      <label className="mb-1 block text-sm font-semibold">
                        {label}
                      </label>

                      <input
                        type={type}
                        required={field === 'full_name' || field === 'login_id'}
                        value={authForm[field]}
                        onChange={(e) => setAuthForm({
                          ...authForm,
                          [field]: e.target.value,
                        })}
                        className={inputClass}
                      />

                    </div>

                  ))}

                  {!editingAuthId && (

                    <div>

                      <label className="mb-1 block text-sm font-semibold">
                        Initial Password
                      </label>

                      <input
                        type="password"
                        required
                        minLength={8}
                        value={authForm.password}
                        onChange={(e) => setAuthForm({
                          ...authForm,
                          password: e.target.value,
                        })}
                        className={inputClass}
                        placeholder="Minimum 8 characters"
                      />

                    </div>

                  )}

                </div>

                <div className="mt-6 flex justify-end gap-3">

                  {editingAuthId && (

                    <button
                      type="button"
                      onClick={() => {
                        setEditingAuthId(null);
                        setAuthForm({ ...emptyAuthority });
                      }}
                      className="rounded border px-5 py-2"
                    >
                      Cancel
                    </button>

                  )}

                  <button
                    type="submit"
                    className="rounded bg-[#694321] px-6 py-3 text-sm font-bold text-white"
                  >
                    {editingAuthId
                      ? 'Update Account'
                      : 'Create Authority Account'}
                  </button>

                </div>

              </form>

              {/* RESET PASSWORD FORM */}

              {resetAuthId && (

                <form
                  onSubmit={handleResetPassword}
                  className="flex flex-wrap items-end gap-3 rounded border border-amber-300 bg-amber-50 p-5"
                >

                  <div className="flex-1">

                    <label className="mb-1 block text-sm font-semibold">
                      New Password
                    </label>

                    <input
                      type="password"
                      required
                      minLength={8}
                      value={resetPwd}
                      onChange={(e) => setResetPwd(e.target.value)}
                      className={inputClass}
                    />

                  </div>

                  <button
                    type="submit"
                    className="rounded bg-[#694321] px-5 py-2 text-white"
                  >
                    Confirm Reset
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResetAuthId(null);
                      setResetPwd('');
                    }}
                    className="rounded border bg-white px-5 py-2"
                  >
                    Cancel
                  </button>

                </form>

              )}

              {/* AUTHORITY TABLE */}

              <section className="rounded-md border bg-white p-5">

                <h3 className="mb-4 text-lg font-bold text-[#694321]">
                  Configured Authority Accounts
                </h3>

                <div className="overflow-x-auto">

                  <table className="w-full border-collapse text-left text-sm">

                    <thead className="bg-[#694321] text-white">
                      <tr>
                        <th className="p-3">Role</th>
                        <th className="p-3">Full Name</th>
                        <th className="p-3">Login ID</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>

                    <tbody>

                      {authorities.map((a) => (

                        <tr key={a.id} className="border-b hover:bg-amber-50">

                          <td className="p-3 font-semibold uppercase">
                            {a.role.replace('_', ' ')}
                          </td>

                          <td className="p-3">
                            <p className="font-semibold">{a.full_name}</p>
                            <p className="text-xs text-gray-500">{a.designation}</p>
                          </td>

                          <td className="p-3">{a.login_id}</td>

                          <td className="p-3">

                            <button
                              type="button"
                              onClick={() => toggleAuthorityStatus(a)}
                              className={`rounded px-3 py-1 text-xs font-bold ${
                                a.status === 'Active'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {a.status}
                            </button>

                          </td>

                          <td className="p-3">

                            <div className="flex justify-end gap-2">

                              <button
                                type="button"
                                title="Edit Account"
                                onClick={() => {
                                  let officeLocation = '';

                                  try {
                                    officeLocation =
                                      JSON.parse(a.details_json || '{}').office_location || '';
                                  } catch {
                                    officeLocation = '';
                                  }

                                  setEditingAuthId(a.id);

                                  setAuthForm({
                                    role: a.role,
                                    full_name: a.full_name,
                                    login_id: a.login_id,
                                    password: '',
                                    email: a.email || '',
                                    phone: a.phone || '',
                                    employee_id: a.employee_id || '',
                                    designation: a.designation || '',
                                    office_location: officeLocation,
                                  });

                                  window.scrollTo({
                                    top: 0,
                                    behavior: 'smooth',
                                  });
                                }}
                                className="rounded border p-2 text-blue-700"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                title="Reset Password"
                                onClick={() => {
                                  setResetAuthId(a.id);
                                  setResetPwd('');
                                }}
                                className="rounded border p-2 text-amber-700"
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                title="Delete Account"
                                onClick={() => handleDeleteAuthority(a.id)}
                                className="rounded border border-red-200 p-2 text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>

                            </div>

                          </td>

                        </tr>

                      ))}

                      {authorities.length === 0 && (

                        <tr>
                          <td colSpan={5} className="p-6 text-center text-gray-500">
                            No authority accounts created.
                          </td>
                        </tr>

                      )}

                    </tbody>

                  </table>

                </div>

              </section>

            </div>

          )}

          {/* FEE MANAGEMENT */}

          {section === 'fees' && (
            <AdminFeeManagement showToast={showToast} />
          )}

          {(section === 'examinations' || section === 'sessions') && (
            <AdminAcademicRecords key={section} mode={section} />
          )}

          {/* WEBSITE EDITOR */}

          {section === 'site' && site && (
            <AdminSiteEditor
              site={site}
              onSaved={onSiteUpdated}
              showToast={showToast}
            />
          )}

        </main>

      </div>

    </div>

  );
};


interface AdminExamRecord {
  id: number; exam_name: string; session_year: string; class_name: string;
  status: string; registered_students: number; pending_theory: number;
  pending_practical: number; published_results: number; passed: number; failed: number;
}
interface AdminSessionRecord {
  id: number; session_year: string; status: string; start_date: string; end_date: string;
  promoted: number; retained: number; pending: number; outstanding_fees: number;
}

function AdminAcademicRecords({ mode }: { mode: 'examinations' | 'sessions' }) {
  const [exams, setExams] = useState<AdminExamRecord[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true); setError('');
    const load = async () => {
      try {
        if (mode === 'examinations') {
          const data = await apiRequest<{ examinations: AdminExamRecord[] }>('/api/admin/offline-examinations');
          if (active) setExams(data.examinations);
        } else {
          const data = await apiRequest<{ sessions: AdminSessionRecord[] }>('/api/admin/academic-sessions');
          if (active) setSessions(data.sessions);
        }
      } catch (err) { if (active) setError((err as Error).message); }
      finally { if (active) setBusy(false); }
    };
    void load();
    return () => { active = false; };
  }, [mode, revision]);
  const years = Array.from(new Set((mode === 'examinations' ? exams : sessions).map(r => r.session_year))).sort().reverse();
  const matches = (r: {session_year: string}, value: string) => (!year || r.session_year === year) && value.toLowerCase().includes(query.trim().toLowerCase());
  const examRows = exams.filter(r => matches(r, `${r.exam_name} ${r.class_name} ${r.status}`));
  const sessionRows = sessions.filter(r => matches(r, `${r.session_year} ${r.status}`));
  const money = (v: number) => Number.isFinite(v) ? `₹${v.toLocaleString('en-IN')}` : '—';
  const headings = mode === 'examinations' ? ['Exam','Session','Class','Status','Students','Pending theory','Pending practical','Published','Passed','Failed'] : ['Session','Status','Start','End','Promoted','Retained','Pending','Outstanding fees'];
  const rows = mode === 'examinations' ? examRows.map(r => [r.exam_name,r.session_year,r.class_name,r.status,r.registered_students,r.pending_theory,r.pending_practical,r.published_results,r.passed,r.failed]) : sessionRows.map(r => [r.session_year,r.status,r.start_date,r.end_date,r.promoted,r.retained,r.pending,money(r.outstanding_fees)]);
  return <section className="space-y-4 rounded-md border bg-white p-5">
    <h2 className="text-xl font-bold text-[#694321]">{mode === 'examinations' ? 'Examination Overview' : 'Academic Session Records'}</h2>
    <p className="text-sm text-gray-600">Read-only administrative oversight. Examination publication, promotion and session transitions belong to the Exam Controller. Teacher assignments belong to the Principal.</p>
    <div className="no-print flex flex-wrap gap-3">
      <input aria-label="Search records" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search records" className="rounded border px-3 py-2 text-sm" />
      <select aria-label="Academic session" value={year} onChange={e => setYear(e.target.value)} className="rounded border px-3 py-2 text-sm"><option value="">All sessions</option>{years.map(y => <option key={y}>{y}</option>)}</select>
      <button type="button" disabled={busy} onClick={() => setRevision(v => v + 1)} className="rounded bg-[#694321] px-4 py-2 text-sm text-white disabled:opacity-50">Refresh</button>
      <button type="button" disabled={busy || !!error || !rows.length} onClick={() => window.print()} className="rounded border px-4 py-2 text-sm disabled:opacity-50">Print report</button>
    </div>
    {busy ? <p>Loading records…</p> : error ? <p role="alert" className="text-sm text-red-700">Unable to load records: {error}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-[#694321] text-white"><tr>{headings.map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{rows.map((r,i) => <tr key={i} className="border-b">{r.map((v,j) => <td key={j} className="p-3">{v ?? '—'}</td>)}</tr>)}{!rows.length && <tr><td colSpan={headings.length} className="p-5 text-center text-gray-500">No matching records.</td></tr>}</tbody></table></div>}
  </section>;
}