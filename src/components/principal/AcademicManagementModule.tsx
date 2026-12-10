import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Printer, Save, Trash2, UserCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { SchoolClass, SubjectItem } from '../../types';

interface TeacherOption {
  id: number;
  full_name: string;
  employee_id: string;
  designation: string;
  email: string;
}

interface AssignmentRow {
  id: number;
  teacher_user_id: number;
  teacher_name: string;
  employee_id: string;
  class_id: number;
  class_name: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  timetable_slot: string;
  is_class_teacher: number;
  section_name: string;
  note: string;
}

interface TimetableConfig {
  schoolName: string;
  session: string;
  days: string[];
  slots: { label: string; time: string; type: 'period' | 'break' }[];
  schedule: Record<string, Record<string, string>>;
}

interface SubPeriodRow {
  period: string;
  time: string;
  class_name: string;
  subject: string;
  absent_teacher: string;
  substitute_teacher: string;
  room: string;
}

export const AcademicManagementModule: React.FC<{
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ showToast }) => {
  const [subTab, setSubTab] = useState<'classes' | 'assignments' | 'timetable' | 'substitutes' | 'history'>('assignments');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [assignmentClass, setAssignmentClass] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [timetable, setTimetable] = useState<TimetableConfig | null>(null);
  const [selectedDay, setSelectedDay] = useState('Monday');

  // Class & Subject forms
  const [newClassName, setNewClassName] = useState('');
  const [newSectionName, setNewSectionName] = useState('A');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjClassId, setNewSubjClassId] = useState('');

  // Assignment form
  const [assignForm, setAssignForm] = useState({
    teacher_user_id: '',
    class_id: '',
    subject_id: '',
    timetable_slot: 'Mon–Sat · Period 1 (08:00 - 08:40)',
    is_class_teacher: false,
    section_name: 'A',
    note: '',
  });

  // Substitute Timetable
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [subPreparedBy, setSubPreparedBy] = useState('Principal Office');
  const [subNote, setSubNote] = useState('Teachers assigned below must report 5 minutes prior to the bell.');
  const [subRows, setSubRows] = useState<SubPeriodRow[]>([
    { period: 'Period 1', time: '08:00 - 08:40', class_name: 'Class 10', subject: 'Mathematics', absent_teacher: '', substitute_teacher: '', room: '104' },
  ]);

  const loadAcademics = async () => {
    try {
      const res = await apiRequest<{
        classes: SchoolClass[];
        subjects: SubjectItem[];
        teachers: TeacherOption[];
        assignments: AssignmentRow[];
        timetable: TimetableConfig;
      }>('/api/principal/academics');
      setClasses(res.classes);
      setSubjects(res.subjects);
      setTeachers(res.teachers);
      setAssignments(res.assignments);
      setTimetable(res.timetable);
      if (res.classes.length > 0 && !newSubjClassId) {
        setNewSubjClassId(String(res.classes[0].id));
        setAssignForm((prev) => ({ ...prev, class_id: String(res.classes[0].id) }));
      }
      if (res.teachers.length > 0 && !assignForm.teacher_user_id) {
        setAssignForm((prev) => ({ ...prev, teacher_user_id: String(res.teachers[0].id) }));
      }
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  useEffect(() => {
    loadAcademics();
  }, []);

  const loadSubstituteForDate = async (d: string) => {
    setSubDate(d);
    try {
      const res = await apiRequest<{
        substitute: { prepared_by: string; note: string; periods_json: string } | null;
      }>(`/api/principal/substitutes?date=${encodeURIComponent(d)}`);
      if (res.substitute) {
        setSubPreparedBy(res.substitute.prepared_by);
        setSubNote(res.substitute.note);
        setSubRows(JSON.parse(res.substitute.periods_json || '[]'));
      }
    } catch {
      // keep editable state
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/principal/classes', {
        method: 'POST',
        body: JSON.stringify({ class_name: newClassName, section_name: newSectionName }),
      });
      showToast('success', res.message);
      setNewClassName('');
      await loadAcademics();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/principal/subjects', {
        method: 'POST',
        body: JSON.stringify({ subject_code: newSubjCode, subject_name: newSubjName, class_id: Number(newSubjClassId) }),
      });
      showToast('success', res.message);
      setNewSubjCode('');
      setNewSubjName('');
      await loadAcademics();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAssignment) return;
    if (!subjects.some(s => String(s.id) === assignForm.subject_id && String(s.class_id) === assignForm.class_id)) { showToast('error', 'Select a subject belonging to the selected class.'); return; }
    setSavingAssignment(true);
    try {
      const res = await apiRequest<{ message: string }>(editingId === null ? '/api/principal/assignments' : `/api/principal/assignments/${editingId}`, {
        method: editingId === null ? 'POST' : 'PUT',
        body: JSON.stringify({
          ...assignForm,
          section_name: classes.find(c => String(c.id) === assignForm.class_id)?.section_name || assignForm.section_name,
          teacher_user_id: Number(assignForm.teacher_user_id),
          class_id: Number(assignForm.class_id),
          subject_id: Number(assignForm.subject_id),
        }),
      });
      showToast('success', res.message);
      setEditingId(null);
      await loadAcademics();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally { setSavingAssignment(false); }
  };

  const handleSaveTimetable = async () => {
    if (!timetable) return;
    try {
      const res = await apiRequest<{ message: string }>('/api/principal/timetable', {
        method: 'PUT',
        body: JSON.stringify({ timetable }),
      });
      showToast('success', res.message);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleSaveSubstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const dayName = new Date(subDate).toLocaleDateString('en-US', { weekday: 'long' });
      const res = await apiRequest<{ message: string }>('/api/principal/substitutes', {
        method: 'PUT',
        body: JSON.stringify({
          sub_date: subDate,
          day_name: dayName,
          prepared_by: subPreparedBy,
          note: subNote,
          periods: subRows,
        }),
      });
      showToast('success', res.message);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const classSubjects = subjects.filter((s) => String(s.class_id) === assignForm.class_id);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
        {[
          { id: 'assignments', label: 'Teacher Assignments' },
          { id: 'timetable', label: 'Master School Timetable' },
          { id: 'substitutes', label: 'Daily Substitute Timetable' },
          { id: 'classes', label: 'Classes & Subjects' },
          { id: 'history', label: 'Previous Session Assignments' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === t.id ? 'bg-[#1B365D] text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'assignments' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveAssignment} className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <UserCheck className="h-5 w-5 text-[#1B365D]" />
              <h3 className="text-base font-bold text-[#1B365D]">{editingId === null ? 'Assign Teacher to Class, Subject & Timetable Slot' : 'Edit Teacher Assignment'}</h3>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Select Teacher *</label>
                <select required value={assignForm.teacher_user_id} onChange={(e) => setAssignForm({ ...assignForm, teacher_user_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">Choose Teacher...</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.employee_id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Class *</label>
                <select required value={assignForm.class_id} onChange={(e) => setAssignForm({ ...assignForm, class_id: e.target.value, subject_id: '', section_name: classes.find(c => String(c.id) === e.target.value)?.section_name || '' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name} ({c.section_name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Subject *</label>
                <select required value={assignForm.subject_id} onChange={(e) => setAssignForm({ ...assignForm, subject_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">Choose Subject...</option>
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subject_name} ({s.subject_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Timetable Slot *</label>
                <input required value={assignForm.timetable_slot} onChange={(e) => setAssignForm({ ...assignForm, timetable_slot: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Assignment Note</label>
                <input value={assignForm.note} onChange={(e) => setAssignForm({ ...assignForm, note: e.target.value })} placeholder="Lab / Extra guidance" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={assignForm.is_class_teacher} onChange={(e) => setAssignForm({ ...assignForm, is_class_teacher: e.target.checked })} />
                  <span>Designate as Class Teacher</span>
                </label>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              {editingId !== null && <button type="button" disabled={savingAssignment} onClick={() => {setEditingId(null); setAssignForm(prev => ({...prev, subject_id: '', note: '', is_class_teacher: false}));}} className="rounded border px-4">Cancel Edit</button>}
              <button type="submit" disabled={savingAssignment} className="rounded-lg bg-[#1B365D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#122542]">
                {savingAssignment ? 'Saving...' : editingId === null ? 'Save & Sync to Teacher Panel' : 'Update Assignment'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="mb-3 text-base font-bold text-[#1B365D]">Active Teacher Assignments ({assignments.length})</h3>
            <p className="mb-3 text-sm text-slate-600">Academic session: {timetable?.session || 'Not loaded'}. Only the Principal manages assignments. Previous sessions are archived separately.</p>
            <div className="no-print mb-3 flex flex-wrap gap-2"><input className="rounded border p-2 text-sm" placeholder="Search teacher or subject" value={assignmentSearch} onChange={e => setAssignmentSearch(e.target.value)} /><select className="rounded border p-2 text-sm" value={assignmentClass} onChange={e => setAssignmentClass(e.target.value)}><option value="">All classes</option>{classes.map(c => <option key={c.id} value={c.id}>{c.class_name} ({c.section_name})</option>)}</select><button type="button" onClick={loadAcademics} className="rounded border px-3">Refresh</button></div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3 py-2">Teacher</th>
                    <th className="px-3 py-2">Class</th>
                    <th className="px-3 py-2">Subject</th>
                    <th className="px-3 py-2">Timetable Slot</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {assignments.filter(a => (!assignmentClass || String(a.class_id) === assignmentClass) && `${a.teacher_name} ${a.subject_name} ${a.employee_id}`.toLowerCase().includes(assignmentSearch.toLowerCase())).map((a) => (
                    <tr key={a.id}>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{a.teacher_name} ({a.employee_id})</td>
                      <td className="px-3 py-2.5">{a.class_name}</td>
                      <td className="px-3 py-2.5">{a.subject_name}</td>
                      <td className="px-3 py-2.5 text-slate-600">{a.timetable_slot}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#1B365D]">
                        {a.is_class_teacher ? 'Class Teacher' : 'Subject Teacher'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" disabled={savingAssignment} className="mr-3 text-blue-700" onClick={() => { setEditingId(a.id); setAssignForm({teacher_user_id: String(a.teacher_user_id), class_id: String(a.class_id), subject_id: String(a.subject_id), timetable_slot: a.timetable_slot, is_class_teacher: Boolean(a.is_class_teacher), section_name: a.section_name, note: a.note || ''}); window.scrollTo({top:0,behavior:'smooth'}); }}>Edit</button>
                        <button
                          type="button"
                          disabled={savingAssignment}
                          onClick={async () => {
                            if (!window.confirm('Remove this teacher assignment?')) return;
                            try { await apiRequest(`/api/principal/assignments/${a.id}`, { method: 'DELETE' });
                            showToast('success', 'Assignment removed.');
                            if (editingId === a.id) setEditingId(null);
                            await loadAcademics(); } catch (err) { showToast('error', (err as Error).message); }
                          }}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {assignments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        No assignments yet. Register teachers via Admin first, then assign classes here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'timetable' && timetable && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          {/* High-contrast dark navy header fixing the old low-contrast gradient bug */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#1B365D] p-5 text-white">
            <div>
              <h2 className="text-lg font-bold text-white">Master School Timetable</h2>
              <p className="text-xs text-slate-200">{timetable.schoolName} · Session {timetable.session}</p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <select value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)} className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                {timetable.days.map((d) => (
                  <option key={d} value={d} className="text-slate-900">
                    {d}
                  </option>
                ))}
              </select>
              <button type="button" onClick={handleSaveTimetable} className="inline-flex items-center gap-1.5 rounded-lg bg-[#E87722] px-4 py-1.5 text-xs font-semibold text-white">
                <Save className="h-3.5 w-3.5" />
                <span>Save Timetable</span>
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 font-semibold text-slate-700">
                  <th className="border border-slate-200 px-3 py-2">Class</th>
                  {timetable.slots.map((slot) => (
                    <th key={slot.label} className={`border border-slate-200 px-2.5 py-2 ${slot.type === 'break' ? 'bg-amber-50 text-amber-900' : ''}`}>
                      <div>{slot.label}</div>
                      <div className="tabular-nums text-[10px] font-normal text-slate-500">{slot.time}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {classes.map((cls) => (
                  <tr key={cls.id}>
                    <td className="border border-slate-200 bg-slate-50 px-3 py-2 font-bold text-[#1B365D]">
                      {cls.class_name}
                    </td>
                    {timetable.slots.map((slot) => {
                      if (slot.type === 'break') {
                        return (
                          <td key={slot.label} className="border border-slate-200 bg-amber-50/70 px-2 py-2 text-center text-[11px] font-semibold text-amber-800">
                            Lunch
                          </td>
                        );
                      }
                      const cellKey = `${selectedDay}__${cls.id}__${slot.label}`;
                      const cellVal = timetable.schedule?.[selectedDay]?.[`${cls.id}__${slot.label}`] || '';
                      return (
                        <td key={cellKey} className="border border-slate-200 p-1">
                          <input
                            value={cellVal}
                            onChange={(e) => {
                              const nextDay = { ...(timetable.schedule?.[selectedDay] || {}), [`${cls.id}__${slot.label}`]: e.target.value };
                              setTimetable({ ...timetable, schedule: { ...timetable.schedule, [selectedDay]: nextDay } });
                            }}
                            placeholder="Subj / Teacher"
                            className="w-full min-w-[100px] rounded px-1.5 py-1 text-xs focus:bg-blue-50 focus:outline-none"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'substitutes' && (
        <form onSubmit={handleSaveSubstitute} className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#1B365D]" />
              <div>
                <h2 className="text-lg font-bold text-[#1B365D]">Daily Substitute Teacher Timetable</h2>
                <p className="text-xs text-slate-500">Assign cover periods for absent faculty and print the daily duty roster.</p>
              </div>
            </div>
            <div className="no-print flex items-center gap-2">
              <input type="date" value={subDate} onChange={(e) => loadSubstituteForDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-[#1B365D] px-4 py-1.5 text-xs font-semibold text-white">
                Save Roster
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-2 py-2">Period</th>
                  <th className="px-2 py-2">Time</th>
                  <th className="px-2 py-2">Class</th>
                  <th className="px-2 py-2">Subject</th>
                  <th className="px-2 py-2">Absent Teacher</th>
                  <th className="px-2 py-2">Substitute Teacher</th>
                  <th className="px-2 py-2">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {subRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="p-1.5"><input value={row.period} onChange={(e) => { const n = [...subRows]; n[idx].period = e.target.value; setSubRows(n); }} className="w-24 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.time} onChange={(e) => { const n = [...subRows]; n[idx].time = e.target.value; setSubRows(n); }} className="w-28 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.class_name} onChange={(e) => { const n = [...subRows]; n[idx].class_name = e.target.value; setSubRows(n); }} className="w-24 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.subject} onChange={(e) => { const n = [...subRows]; n[idx].subject = e.target.value; setSubRows(n); }} className="w-28 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.absent_teacher} onChange={(e) => { const n = [...subRows]; n[idx].absent_teacher = e.target.value; setSubRows(n); }} placeholder="Teacher on leave" className="w-32 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.substitute_teacher} onChange={(e) => { const n = [...subRows]; n[idx].substitute_teacher = e.target.value; setSubRows(n); }} placeholder="Assigned substitute" className="w-32 rounded border border-slate-200 px-2 py-1" /></td>
                    <td className="p-1.5"><input value={row.room} onChange={(e) => { const n = [...subRows]; n[idx].room = e.target.value; setSubRows(n); }} className="w-16 rounded border border-slate-200 px-2 py-1" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="no-print mt-3 flex justify-between">
            <button
              type="button"
              onClick={() =>
                setSubRows([
                  ...subRows,
                  { period: `Period ${subRows.length + 1}`, time: '', class_name: '', subject: '', absent_teacher: '', substitute_teacher: '', room: '' },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Substitution Row</span>
            </button>
            <input value={subNote} onChange={(e) => setSubNote(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs" placeholder="Footer instructions..." />
          </div>
        </form>
      )}

      {subTab === 'history' && <AssignmentHistory showToast={showToast} />}
      {subTab === 'classes' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-[#1B365D]">Manage Classes</h3>
            <form onSubmit={handleAddClass} className="mt-3 flex gap-2">
              <input required value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="Class Name (e.g. Class 10)" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)} placeholder="Sec" className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white">Add</button>
            </form>
            <div className="mt-4 max-h-72 divide-y divide-slate-200 overflow-y-auto text-xs">
              {classes.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2">
                  <span className="font-semibold text-slate-800">{c.class_name} (Section {c.section_name})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/principal/classes/${c.id}`, { method: 'DELETE' });
                      loadAcademics();
                    }}
                    className="text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-[#1B365D]">Manage Subjects</h3>
            <form onSubmit={handleAddSubject} className="mt-3 grid gap-2 sm:grid-cols-4">
              <input required value={newSubjCode} onChange={(e) => setNewSubjCode(e.target.value)} placeholder="Code" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <input required value={newSubjName} onChange={(e) => setNewSubjName(e.target.value)} placeholder="Subject Name" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <select value={newSubjClassId} onChange={(e) => setNewSubjClassId(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-xs">
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.class_name}</option>
                ))}
              </select>
              <button type="submit" className="rounded-lg bg-[#1B365D] px-3 py-2 text-xs font-semibold text-white">Add</button>
            </form>
            <div className="mt-4 max-h-72 divide-y divide-slate-200 overflow-y-auto text-xs">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2">
                  <span>
                    <strong className="font-mono-code text-[#1B365D]">{s.subject_code}</strong> · {s.subject_name} ({s.class_name})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/principal/subjects/${s.id}`, { method: 'DELETE' });
                      loadAcademics();
                    }}
                    className="text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// Read-only archived assignments; the server must enforce session and role permissions.
function AssignmentHistory({showToast}: {showToast: (type: 'success' | 'error', text: string) => void}) {
  const [rows, setRows] = useState<(AssignmentRow & {session_year: string})[]>([]);
  const [session, setSession] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setBusy(true); setError('');
    try { const res = await apiRequest<{assignments: (AssignmentRow & {session_year: string})[]}>('/api/principal/assignments/history'); setRows(res.assignments || []); }
    catch (err) { setRows([]); setError((err as Error).message); showToast('error', (err as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);
  const sessions = Array.from(new Set(rows.map(r => r.session_year))).sort().reverse();
  return <section className="rounded-xl border bg-white p-5"><h2 className="text-lg font-bold text-[#1B365D]">Previous Session Teacher Assignments</h2><p className="my-2 text-sm text-slate-600">Archived records are read-only. Assign teachers afresh in the active session.</p><div className="no-print my-3 flex gap-2"><select className="rounded border p-2" value={session} onChange={e => setSession(e.target.value)}><option value="">All previous sessions</option>{sessions.map(y => <option key={y}>{y}</option>)}</select><button type="button" disabled={busy} onClick={load} className="rounded border px-3">{busy ? 'Loading...' : 'Refresh'}</button><button type="button" onClick={() => window.print()} className="rounded border px-3">Print</button></div>{error ? <p role="alert" className="text-red-700">{error}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr>{['Session','Teacher','Class','Subject','Slot','Role'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows.filter(r => !session || r.session_year === session).map(r => <tr key={`${r.session_year}-${r.id}`} className="border-b"><td className="p-2">{r.session_year}</td><td>{r.teacher_name}</td><td>{r.class_name} ({r.section_name})</td><td>{r.subject_name}</td><td>{r.timetable_slot}</td><td>{r.is_class_teacher ? 'Class Teacher' : 'Subject Teacher'}</td></tr>)}</tbody></table>{!busy && !rows.filter(r => !session || r.session_year === session).length && <p className="p-4 text-slate-500">No archived assignments found.</p>}</div>}</section>;
}