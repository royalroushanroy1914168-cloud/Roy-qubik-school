import React, { useEffect, useState } from 'react';
import { Printer, Search, CreditCard, LockKeyhole } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { SchoolClass, SiteSettings } from '../../types';

interface StudentRow {
  id: number;
  admission_no: string;
  full_name: string;
  class_id: number;
  class_name: string;
  section_name: string;
  roll_no: string;
  guardian_name: string;
  guardian_phone: string;
  gender: string;
  dob: string;
  email: string;
  address: string;
  photo_path: string;
  status: string;
  total_fee: number;
  paid_amount: number;
}

type Section =
  | 'all'
  | 'edit'
  | 'transfer'
  | 'id_card'
  | 'attendance'
  | 'discipline'
  | 'promote'
  | 'password'
  | 'history';

export const StudentManagementSuite: React.FC<{
  site: SiteSettings | null;
  classes: SchoolClass[];
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ site, classes, showToast }) => {

  const [subTab, setSubTab] = useState<Section>('all');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [filterClassId, setFilterClassId] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(0);

  const [editForm, setEditForm] = useState({
    full_name: '',
    class_id: 0,
    section_name: 'A',
    roll_no: '',
    guardian_name: '',
    guardian_phone: '',
    address: '',
  });

  const [transferType, setTransferType] =
    useState<'class_change' | 'leave_school'>('class_change');

  const [newClassId, setNewClassId] = useState(0);
  const [newSection, setNewSection] = useState('A');

  const [attClassId, setAttClassId] = useState(0);
  const [attDate, setAttDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [attRecords, setAttRecords] = useState<{
    student_id: number;
    admission_no: string;
    full_name: string;
    roll_no: string;
    status: string;
  }[]>([]);

  const [discRecords, setDiscRecords] = useState<{
    id: number;
    admission_no: string;
    full_name: string;
    incident_date: string;
    category: string;
    action_taken: string;
    remarks: string;
  }[]>([]);

  const [discStudentId, setDiscStudentId] = useState(0);
  const [discCategory, setDiscCategory] = useState('Uniform / Punctuality');
  const [discAction, setDiscAction] = useState('Counseling Note');
  const [discRemarks, setDiscRemarks] = useState('');


  // PASSWORD MANAGEMENT

  const [resetId, setResetId] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const inputClass =
    'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1B365D]';

  const buttonClass =
    'rounded-lg bg-[#1B365D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50';

  const cardClass =
    'rounded-xl border border-slate-200 bg-white p-6 shadow-sm';

  const selectedStudent = students.find(s => s.id === selectedId);
  const resetStudent = students.find(s => s.id === resetId);

  const visibleStudents = students.filter(s => {
    const q = search.trim().toLowerCase();

    return (
      (!filterClassId || s.class_id === filterClassId) &&
      (
        s.full_name.toLowerCase().includes(q) ||
        s.admission_no.toLowerCase().includes(q)
      )
    );
  });

  const selectStudent = (id: number) => {
    setSelectedId(id);

    const s = students.find(x => x.id === id);

    if (s) {
      setEditForm({
        full_name: s.full_name,
        class_id: s.class_id,
        section_name: s.section_name,
        roll_no: s.roll_no,
        guardian_name: s.guardian_name,
        guardian_phone: s.guardian_phone,
        address: s.address,
      });
    }
  };

  const loadStudents = async () => {
    try {
      const res = await apiRequest<{ students: StudentRow[] }>(
        '/api/principal/students'
      );

      setStudents(res.students);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  useEffect(() => {
    if (classes.length) {
      setAttClassId(prev => prev || classes[0].id);
      setNewClassId(prev => prev || classes[0].id);
    }
  }, [classes]);

  const loadAttendance = async () => {
    if (!attClassId) return;

    try {
      const res = await apiRequest<{ records: typeof attRecords }>(
        `/api/principal/attendance?class_id=${attClassId}&att_date=${attDate}`
      );

      setAttRecords(res.records);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const loadDiscipline = async () => {
    try {
      const res = await apiRequest<{ records: typeof discRecords }>(
        '/api/principal/discipline'
      );

      setDiscRecords(res.records);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  useEffect(() => {
    if (subTab === 'attendance') loadAttendance();
    if (subTab === 'discipline') loadDiscipline();
  }, [subTab, attClassId, attDate]);

  const clearPassword = () => {
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  useEffect(() => {
    clearPassword();
  }, [resetId, subTab]);

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (resetBusy || !resetStudent) return;

    if (newPassword.length < 8 || newPassword.length > 128) {
      showToast('error', 'Password must contain 8 to 128 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.');
      return;
    }

    if (!window.confirm(
      `Reset password for ${resetStudent.full_name} (${resetStudent.admission_no})?`
    )) return;

    setResetBusy(true);

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/principal/students/${resetId}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({
            new_password: newPassword,
            confirm_password: confirmPassword,
          }),
        }
      );

      showToast('success', res.message);
      clearPassword();
      setResetId(0);

    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setResetBusy(false);
    }
  };

  const saveDetails = async () => {
    if (!selectedStudent) return;

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/principal/students/${selectedId}`,
        {
          method: 'PUT',
          body: JSON.stringify(editForm),
        }
      );

      showToast('success', res.message);
      await loadStudents();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const processTransfer = async () => {
    if (!selectedStudent) return;

    if (!window.confirm('Confirm student transfer?')) return;

    try {
      const res = await apiRequest<{ message: string }>(
        `/api/principal/students/${selectedId}/transfer`,
        {
          method: 'POST',
          body: JSON.stringify({
            transfer_type: transferType,
            new_class_id: newClassId,
            new_section: newSection,
          }),
        }
      );

      showToast('success', res.message);
      await loadStudents();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const saveAttendance = async () => {
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/principal/attendance',
        {
          method: 'POST',
          body: JSON.stringify({
            class_id: attClassId,
            att_date: attDate,
            entries: attRecords,
          }),
        }
      );

      showToast('success', res.message);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const saveDiscipline = async () => {
    if (!discStudentId) {
      showToast('error', 'Select a student.');
      return;
    }

    try {
      const res = await apiRequest<{ message: string }>(
        '/api/principal/discipline',
        {
          method: 'POST',
          body: JSON.stringify({
            student_id: discStudentId,
            category: discCategory,
            action_taken: discAction,
            remarks: discRemarks,
          }),
        }
      );

      showToast('success', res.message);
      setDiscRemarks('');
      loadDiscipline();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };


  const studentOptions = students.map(s => (
    <option key={s.id} value={s.id}>
      {s.admission_no} — {s.full_name} ({s.class_name})
    </option>
  ));

  const classOptions = classes.map(c => (
    <option key={c.id} value={c.id}>
      {c.class_name}
    </option>
  ));

  const navItems: { id: Section; label: string }[] = [
    { id: 'all', label: 'View All Students' },
    { id: 'edit', label: 'Edit Details' },
    { id: 'transfer', label: 'Transfer / TC' },
    { id: 'id_card', label: 'ID Card Generator' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'discipline', label: 'Discipline' },
    { id: 'promote', label: 'Promotion Records' },
    { id: 'history', label: 'Previous Session Records' },
    { id: 'password', label: 'Reset Student Password' },
  ];

  return (
    <div className="space-y-6">

      <div className="no-print rounded-xl bg-[#1B365D] p-5 text-white">
        <h1 className="text-xl font-bold">
          Student Management
        </h1>
        <p className="mt-1 text-sm text-blue-100">
          Manage student records and login accounts
        </p>
      </div>

      <div className="no-print flex flex-wrap gap-2 rounded-xl border bg-white p-3">
        {navItems.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              subTab === item.id
                ? 'bg-[#1B365D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* VIEW ALL STUDENTS */}

      {subTab === 'all' && (
        <div className={cardClass}>

          <h2 className="mb-4 text-lg font-bold text-[#1B365D]">
            All Students
          </h2>

          <div className="no-print mb-4 flex flex-wrap gap-3">

            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />

              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search student"
                className={`${inputClass} pl-9`}
              />
            </div>

            <select
              value={filterClassId}
              onChange={e => setFilterClassId(Number(e.target.value))}
              className="rounded-lg border px-3 py-2"
            >
              <option value={0}>All Classes</option>
              {classOptions}
            </select>

            <button
              onClick={() => window.print()}
              className={buttonClass}
            >
              <Printer className="mr-2 inline h-4 w-4" />
              Print Student & Fee Report
            </button>

          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">

              <thead className="bg-slate-100">
                <tr>
                  {[
                    'Admission No',
                    'Student Name',
                    'Class',
                    'Guardian',
                    'Fee Billed',
                    'Fee Paid',
                    'Outstanding Fee',
                    'Status',
                    'Action',
                  ].map(h => (
                    <th key={h} className="p-3">{h}</th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {visibleStudents.map(s => (
                  <tr key={s.id}>

                    <td className="p-3 font-bold">
                      {s.admission_no}
                    </td>

                    <td className="p-3">{s.full_name}</td>

                    <td className="p-3">
                      {s.class_name} ({s.section_name})
                      <br />
                      Roll: {s.roll_no}
                    </td>

                    <td className="p-3">
                      {s.guardian_name}
                      <br />
                      {s.guardian_phone}
                    </td>

                    <td className="p-3">
                      ₹{Number(s.total_fee || 0).toLocaleString()}
                    </td>

                    <td className="p-3 text-green-700">
                      ₹{Number(s.paid_amount || 0).toLocaleString()}
                    </td>

                    <td className="p-3">₹{Math.max(0, Number(s.total_fee || 0) - Number(s.paid_amount || 0)).toLocaleString('en-IN')}</td>
                    <td className="p-3">{s.status}</td>

                    <td className="no-print p-3">
                      <button type="button" onClick={() => { selectStudent(s.id); setSubTab('edit'); }} className="mr-2 rounded border px-3 py-2">Edit</button>
                      <button type="button" onClick={() => { selectStudent(s.id); setSubTab('id_card'); }} className="mr-2 rounded border px-3 py-2">ID Card</button>
                      <button
                        onClick={() => {
                          setResetId(s.id);
                          setSubTab('password');
                        }}
                        className="rounded bg-amber-100 px-3 py-2 font-bold text-amber-900"
                      >
                        Reset Password
                      </button>
                    </td>

                  </tr>
                ))}

                {!visibleStudents.length && (
                  <tr>
                    <td colSpan={9} className="p-8 text-center">
                      No students found.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>
        </div>
      )}

      {/* EDIT STUDENT */}

      {subTab === 'edit' && (
        <div className={cardClass}>

          <h2 className="mb-4 text-lg font-bold">
            Edit Student Details
          </h2>

          <select
            value={selectedId}
            onChange={e => selectStudent(Number(e.target.value))}
            className={inputClass}
          >
            <option value={0}>Select Student</option>
            {studentOptions}
          </select>

          {selectedStudent && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">

              {([
                ['full_name', 'Full Name'],
                ['section_name', 'Section'],
                ['roll_no', 'Roll Number'],
                ['guardian_name', 'Guardian Name'],
                ['guardian_phone', 'Guardian Phone'],
                ['address', 'Address'],
              ] as const).map(([key, label]) => (
                <label key={key} className="text-sm font-semibold">
                  {label}
                  <input
                    value={editForm[key]}
                    onChange={e => setEditForm({
                      ...editForm,
                      [key]: e.target.value,
                    })}
                    className={inputClass}
                  />
                </label>
              ))}

              <label className="text-sm font-semibold">
                Class
                <select
                  value={editForm.class_id}
                  onChange={e => setEditForm({
                    ...editForm,
                    class_id: Number(e.target.value),
                  })}
                  className={inputClass}
                >
                  {classOptions}
                </select>
              </label>

              <button onClick={saveDetails} className={buttonClass}>
                Save Changes
              </button>

            </div>
          )}

        </div>
      )}

      {/* TRANSFER */}

      {subTab === 'transfer' && (
        <div className={`${cardClass} space-y-4`}>

          <h2 className="text-lg font-bold">
            Student Transfer / TC
          </h2>

          <select
            value={selectedId}
            onChange={e => selectStudent(Number(e.target.value))}
            className={inputClass}
          >
            <option value={0}>Select Student</option>
            {studentOptions}
          </select>

          <select
            value={transferType}
            onChange={e => setTransferType(
              e.target.value as typeof transferType
            )}
            className={inputClass}
          >
            <option value="class_change">
              Transfer to Another Class
            </option>
            <option value="leave_school">
              Mark Transferred Out (TC)
            </option>
          </select>

          {transferType === 'class_change' && (
            <>
              <select
                value={newClassId}
                onChange={e => setNewClassId(Number(e.target.value))}
                className={inputClass}
              >
                {classOptions}
              </select>

              <input
                value={newSection}
                onChange={e => setNewSection(e.target.value)}
                placeholder="New Section"
                className={inputClass}
              />
            </>
          )}

          <button
            disabled={!selectedStudent}
            onClick={processTransfer}
            className={buttonClass}
          >
            Process Transfer
          </button>

        </div>
      )}

      {/* ID CARD */}

      {subTab === 'id_card' && (
        <div className={cardClass}>

          <div className="no-print mb-5 flex flex-wrap gap-3">

            <select
              value={selectedId}
              onChange={e => selectStudent(Number(e.target.value))}
              className={inputClass}
            >
              <option value={0}>Select Student</option>
              {studentOptions}
            </select>

            <button
              disabled={!selectedStudent}
              onClick={() => window.print()}
              className={buttonClass}
            >
              Print ID Card
            </button>

          </div>

          {selectedStudent && (
            <div className="print-container mx-auto max-w-sm overflow-hidden rounded-xl border-2 border-[#1B365D]">

              <div className="flex items-center gap-3 bg-[#1B365D] p-4 text-white">

                {site?.school_banner_url && (
                  <img
                    src={site.school_banner_url}
                    className="h-12 w-12 rounded object-cover"
                    alt="School logo"
                  />
                )}

                <div>
                  <h3 className="font-bold">
                    {site?.school_name || 'ROY SCHOOL'}
                  </h3>
                  <p className="text-xs">STUDENT IDENTITY CARD</p>
                  <p className="text-xs">{site?.session_year}</p>
                </div>

              </div>

              <div className="space-y-3 p-5 text-center">

                {selectedStudent.photo_path ? (
                  <img
                    src={selectedStudent.photo_path}
                    alt="Student"
                    className="mx-auto h-24 w-24 rounded-lg object-cover"
                  />
                ) : (
                  <CreditCard className="mx-auto h-20 w-20 text-gray-400" />
                )}

                <h3 className="text-xl font-bold">
                  {selectedStudent.full_name}
                </h3>

                <p>{selectedStudent.admission_no}</p>

                <div className="space-y-2 border-t pt-3 text-left text-sm">

                  <p>Class: {selectedStudent.class_name}</p>
                  <p>Section: {selectedStudent.section_name}</p>
                  <p>Roll No: {selectedStudent.roll_no}</p>
                  <p>DOB: {selectedStudent.dob}</p>
                  <p>Guardian: {selectedStudent.guardian_name}</p>
                  <p>Phone: {selectedStudent.guardian_phone}</p>

                </div>

              </div>

              <div className="bg-slate-100 p-3 text-center text-xs">
                Principal Authorized Signature
                <br />
                {site?.phone}
              </div>

            </div>
          )}

        </div>
      )}

      {/* ATTENDANCE */}

      {subTab === 'attendance' && (
        <div className={cardClass}>

          <h2 className="mb-4 text-lg font-bold">
            Student Attendance Register
          </h2>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">

            <select
              value={attClassId}
              onChange={e => setAttClassId(Number(e.target.value))}
              className={inputClass}
            >
              {classOptions}
            </select>

            <input
              type="date"
              value={attDate}
              onChange={e => setAttDate(e.target.value)}
              className={inputClass}
            />

          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">

              <thead className="bg-slate-100">
                <tr>
                  <th className="p-3">Roll No</th>
                  <th className="p-3">Admission No</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y">

                {attRecords.map((r, index) => (
                  <tr key={r.student_id}>

                    <td className="p-3">{r.roll_no}</td>
                    <td className="p-3">{r.admission_no}</td>
                    <td className="p-3">{r.full_name}</td>

                    <td className="p-3">
                      <select
                        value={r.status}
                        onChange={e => setAttRecords(prev =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, status: e.target.value }
                              : item
                          )
                        )}
                        className="rounded border p-2"
                      >
                        <option>Present</option>
                        <option>Absent</option>
                        <option>Late</option>
                      </select>
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>
          </div>

          <button
            onClick={saveAttendance}
            className={`${buttonClass} mt-4`}
          >
            Save Attendance
          </button>

        </div>
      )}

      {/* DISCIPLINE */}

      {subTab === 'discipline' && (
        <div className={`${cardClass} space-y-4`}>

          <h2 className="text-lg font-bold">
            Student Discipline
          </h2>

          <select
            value={discStudentId}
            onChange={e => setDiscStudentId(Number(e.target.value))}
            className={inputClass}
          >
            <option value={0}>Select Student</option>
            {studentOptions}
          </select>

          <input
            value={discCategory}
            onChange={e => setDiscCategory(e.target.value)}
            placeholder="Category"
            className={inputClass}
          />

          <input
            value={discAction}
            onChange={e => setDiscAction(e.target.value)}
            placeholder="Action Taken"
            className={inputClass}
          />

          <textarea
            value={discRemarks}
            onChange={e => setDiscRemarks(e.target.value)}
            placeholder="Remarks"
            className={inputClass}
          />

          <button onClick={saveDiscipline} className={buttonClass}>
            Save Record
          </button>

          {discRecords.map(d => (
            <div key={d.id} className="rounded-lg border p-4 text-sm">
              <strong>{d.full_name} ({d.admission_no})</strong>
              <p>{d.category}</p>
              <p>{d.action_taken}</p>
              <p>{d.remarks}</p>
              <p className="text-gray-500">{d.incident_date}</p>
            </div>
          ))}

        </div>
      )}

      {/* SESSION PROMOTION */}

      {(subTab === 'promote' || subTab === 'history') && (
        <StudentSessionRecords key={subTab} students={students} mode={subTab} />
      )}

      {/* RESET STUDENT PASSWORD */}

      {subTab === 'password' && (
        <div className={`${cardClass} no-print`}>

          <div className="mb-5 flex items-center gap-3 border-b pb-4">

            <LockKeyhole className="h-8 w-8 text-[#1B365D]" />

            <div>
              <h2 className="text-xl font-bold text-[#1B365D]">
                Reset Student Password
              </h2>
              <p className="text-sm text-gray-500">
                Manage student login credentials
              </p>
            </div>

          </div>

          <form onSubmit={resetPassword}>

            <fieldset
              disabled={resetBusy}
              className="max-w-3xl space-y-5"
            >

              <div className="grid gap-4 sm:grid-cols-2">

                <label className="text-sm font-semibold">
                  Select Class

                  <select
                    value={filterClassId}
                    onChange={e => {
                      setFilterClassId(Number(e.target.value));
                      setResetId(0);
                    }}
                    className={inputClass}
                  >
                    <option value={0}>All Classes</option>
                    {classOptions}
                  </select>
                </label>

                <label className="text-sm font-semibold">
                  Search Student

                  <input
                    value={search}
                    onChange={e => {
                      setSearch(e.target.value);
                      setResetId(0);
                    }}
                    placeholder="Name or Admission Number"
                    className={inputClass}
                  />
                </label>

              </div>

              <label className="block text-sm font-semibold">

                Select Student

                <select
                  required
                  value={resetId || ''}
                  onChange={e => setResetId(Number(e.target.value))}
                  className={inputClass}
                >
                  <option value="">Select Student</option>

                  {visibleStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.admission_no} — {s.full_name} ({s.class_name})
                    </option>
                  ))}
                </select>

              </label>

              {resetStudent && (
                <div className="space-y-2 rounded-lg border bg-slate-50 p-4 text-sm">

                  <p>Student Name: <strong>{resetStudent.full_name}</strong></p>
                  <p>Admission Number: <strong>{resetStudent.admission_no}</strong></p>
                  <p>Class: {resetStudent.class_name}</p>
                  <p>Section: {resetStudent.section_name}</p>
                  <p>Roll No: {resetStudent.roll_no}</p>

                </div>
              )}

              <label className="block text-sm font-semibold">

                New Temporary Password

                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                  placeholder="Enter new password"
                  className={inputClass}
                />

              </label>

              <label className="block text-sm font-semibold">

                Confirm Password

                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Confirm password"
                  className={inputClass}
                />

              </label>

              <label className="flex items-center gap-2 text-sm">

                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={e => setShowPassword(e.target.checked)}
                />

                Show Passwords

              </label>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">

                The old password will be replaced. The account
                will be marked for a required password change.
                Share the temporary password privately.

              </div>

              <div className="flex flex-wrap gap-3">

                <button
                  type="submit"
                  disabled={resetBusy || !resetStudent}
                  className={buttonClass}
                >
                  {resetBusy
                    ? 'Updating Password...'
                    : 'Reset Student Password'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    clearPassword();
                    setResetId(0);
                  }}
                  className="rounded-lg border px-5 py-2 font-semibold"
                >
                  Clear Form
                </button>

              </div>

            </fieldset>

          </form>

        </div>
      )}

    </div>
  );
};

export default StudentManagementSuite;

interface StudentSessionRecord {
  id: number;
  session_year: string;
  class_name: string;
  section_name: string;
  roll_no: string;
  exam_name: string;
  result_status: string;
  promotion_status: string;
  next_class_name: string;
  outstanding_fees: number;
}

function StudentSessionRecords({ students, mode }: { students: StudentRow[]; mode: 'promote' | 'history' }) {
  const [studentId, setStudentId] = useState(0);
  const [records, setRecords] = useState<StudentSessionRecord[]>([]);
  const [session, setSession] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setRecords([]); setError(''); setSession(''); setBusy(Boolean(studentId));
    if (studentId) {
      apiRequest<{ records: StudentSessionRecord[] }>(`/api/principal/students/${studentId}/session-history`)
        .then(res => { if (active) setRecords(res.records); })
        .catch(err => { if (active) setError((err as Error).message); })
        .finally(() => { if (active) setBusy(false); });
    }
    return () => { active = false; };
  }, [studentId, refresh]);
  const rows = records.filter(r => !session || r.session_year === session);
  const student = students.find(s => s.id === studentId);
  return <div className="space-y-4 rounded-xl border bg-white p-6">
    <h2 className="text-lg font-bold text-[#1B365D]">{mode === 'promote' ? 'Annual Promotion Monitoring' : 'Previous Academic Session Records'}</h2>
    <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Read-only records. Annual promotion, retention and graduation are processed by the Exam Controller after final result approval. Admission and fee history must be preserved.</p>
    <div className="no-print flex flex-wrap gap-3">
      <select className="rounded border p-2" value={studentId} onChange={e => setStudentId(Number(e.target.value))}>
        <option value={0}>Select Student</option>
        {students.map(s => <option key={s.id} value={s.id}>{s.admission_no} — {s.full_name}</option>)}
      </select>
      <select className="rounded border p-2" value={session} onChange={e => setSession(e.target.value)}>
        <option value="">All Sessions</option>
        {Array.from(new Set(records.map(r => r.session_year))).map(y => <option key={y}>{y}</option>)}
      </select>
      <button type="button" disabled={!studentId || busy} onClick={() => setRefresh(n => n + 1)} className="rounded border px-4 py-2">Refresh</button>
      <button type="button" disabled={!rows.length || busy} onClick={() => window.print()} className="rounded bg-[#1B365D] px-4 py-2 text-white">Print Records</button>
    </div>
    {student && <p className="font-semibold">{student.full_name} · Admission No: {student.admission_no}</p>}
    {busy && <p>Loading records…</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!busy && !error && studentId !== 0 && !rows.length && <p>No session records found.</p>}
    {rows.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-xs">
      <thead className="bg-slate-100"><tr>{['Session','Class / Section','Roll No','Final Examination','Result','Promotion Status','Next Class','Outstanding Fees'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className="border-b"><td className="p-3">{r.session_year}</td><td className="p-3">{r.class_name} / {r.section_name}</td><td className="p-3">{r.roll_no}</td><td className="p-3">{r.exam_name}</td><td className="p-3">{r.result_status}</td><td className="p-3">{r.promotion_status}</td><td className="p-3">{r.next_class_name}</td><td className="p-3">₹{Number(r.outstanding_fees || 0).toLocaleString('en-IN')}</td></tr>)}</tbody>
    </table></div>}
  </div>;
}