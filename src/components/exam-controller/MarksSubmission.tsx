import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

type Props = { examId: number; showToast: (type: 'success' | 'error', text: string) => void };
type Component = 'theory' | 'practical';
type Submission = { id: number; class_id: number; class_name: string; section_name: string; subject_id: number; subject_name: string; component: Component; teacher_name: string; status: string; submitted_at: string; version: number; student_count: number; completed_count: number; remarks?: string };
type Student = { student_id: number; admission_no: string; roll_no: string; full_name: string; marks: number | null; absent: boolean };
type Detail = { submission: Submission; maximum_marks: number; passing_marks: number; students: Student[]; history?: { id: number; action: string; actor_name: string; created_at: string; remarks: string }[] };
const field = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const button = 'rounded-lg border border-[#b88a35] px-3 py-2 text-sm font-semibold disabled:opacity-50';
const normalize = (s: string) => s.trim().toLowerCase();

export function MarksSubmission({ examId, showToast }: Props) {
  const base = `/api/exam-controller/offline-examinations/${examId}/submissions`;
  const [rows, setRows] = useState<Submission[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [component, setComponent] = useState('');
  const [status, setStatus] = useState('');
  const [classId, setClassId] = useState('');
  const [search, setSearch] = useState('');
  const [remarks, setRemarks] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  useEffect(() => { setSelected(null); setDetail(null); setRemarks(''); }, [examId]);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setRows([]);
    apiRequest<{ submissions: Submission[] }>(base).then(r => { if (active) setRows(r.submissions); }).catch(e => { if (active) setError((e as Error).message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base, refresh]);
  useEffect(() => {
    let active = true; setDetail(null); setRemarks(''); setDetailError('');
    if (selected === null) { setDetailLoading(false); return; }
    setDetailLoading(true);
    apiRequest<Detail>(`${base}/${selected}`).then(r => { if (active) setDetail(r); }).catch(e => { if (active) setDetailError((e as Error).message); }).finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [base, selected, refresh]);
  const classes = Array.from(new Map(rows.map(r => [r.class_id, `${r.class_name} ${r.section_name || ''}`])).entries());
  const visible = rows.filter(r => (!component || r.component === component) && (!status || normalize(r.status) === status) && (!classId || String(r.class_id) === classId) && `${r.subject_name} ${r.teacher_name} ${r.class_name}`.toLowerCase().includes(search.trim().toLowerCase()));
  const submitted = detail && normalize(detail.submission.status) === 'submitted';
  const complete = !!detail && detail.maximum_marks > 0 && detail.students.length > 0 && detail.students.length === detail.submission.student_count && new Set(detail.students.map(s => s.student_id)).size === detail.students.length && detail.students.every(s => s.absent ? s.marks === null : s.marks !== null && Number.isFinite(s.marks) && s.marks >= 0 && s.marks <= detail.maximum_marks);
  async function review(action: 'approve' | 'return') {
    if (!detail || !submitted || busy) return;
    if (action === 'approve' && !complete) { showToast('error', 'All student marks must be complete and valid before approval.'); return; }
    if (action === 'return' && !remarks.trim()) { showToast('error', 'Enter a correction reason.'); return; }
    if (!window.confirm(action === 'approve' ? 'Approve and lock this component marks sheet?' : 'Return this component to the teacher for correction?')) return;
    setBusy(true);
    try {
      const r = await apiRequest<{ message: string }>(`${base}/${detail.submission.id}/review`, { method: 'POST', body: JSON.stringify({ action, version: detail.submission.version, remarks: remarks.trim() }) });
      showToast('success', r.message); setRefresh(v => v + 1);
    } catch (e) { showToast('error', (e as Error).message); } finally { setBusy(false); }
  }
  return <section className="space-y-4 p-4">
    <header className="rounded-xl bg-[#38251b] p-5 text-white"><h2 className="text-xl font-bold">Marks Submission & Approval</h2><p className="text-sm text-amber-200">Examination #{examId} · Independent theory and practical review</p></header>
    <div className="grid gap-3 sm:grid-cols-4">{['submitted','returned','approved','draft'].map(s => <div key={s} className="rounded-lg bg-slate-900 p-4 text-white"><div className="capitalize text-amber-300">{s}</div><strong className="text-2xl">{rows.filter(r => normalize(r.status) === s).length}</strong></div>)}</div>
    <div className="no-print flex flex-wrap gap-2">
      <select aria-label="Class" className={field} value={classId} onChange={e => setClassId(e.target.value)}><option value="">All classes</option>{classes.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select>
      <select aria-label="Component" className={field} value={component} onChange={e => setComponent(e.target.value)}><option value="">All components</option><option value="theory">Theory</option><option value="practical">Practical</option></select>
      <select aria-label="Status" className={field} value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{Array.from(new Set(rows.map(r => normalize(r.status)))).map(s => <option key={s} value={s}>{s}</option>)}</select>
      <input aria-label="Search submissions" className={field} placeholder="Subject, class or teacher" value={search} onChange={e => setSearch(e.target.value)} />
      <button className={button} disabled={busy || loading} onClick={() => { if (!remarks.trim() || window.confirm('Discard unsaved review remarks?')) setRefresh(v => v + 1); }}>Refresh</button>
    </div>
    {error && <p role="alert" className="text-red-700">{error}</p>}{loading && <p role="status">Loading submissions…</p>}
    <div className="no-print overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-[#38251b] text-white"><tr>{['Class','Subject','Component','Teacher','Completed','Submitted','Status','Action'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{visible.map(r => <tr key={r.id} className="border-b"><td className="p-2">{r.class_name} {r.section_name}</td><td>{r.subject_name}</td><td className="capitalize">{r.component}</td><td>{r.teacher_name}</td><td>{r.completed_count}/{r.student_count}</td><td>{r.submitted_at || '—'}</td><td>{r.status}</td><td><button className={button} disabled={busy} onClick={() => { if (!remarks.trim() || window.confirm('Discard unsaved review remarks?')) setSelected(r.id); }}>Review</button></td></tr>)}</tbody></table>{!loading && !visible.length && <p className="p-4">No matching submissions.</p>}</div>
    {detailLoading && <p role="status">Loading marks sheet…</p>}{detailError && <p role="alert" className="text-red-700">{detailError}</p>}
    {detail && <div className="print-container space-y-3 rounded-xl border bg-white p-4"><h3 className="font-bold">{detail.submission.subject_name} · {detail.submission.class_name} {detail.submission.section_name} · {detail.submission.component}</h3><p>Maximum: {detail.maximum_marks} | Passing: {detail.passing_marks} | Status: {detail.submission.status}</p><p>Previous remarks: {detail.submission.remarks || 'None'}</p>
      <div className="exam-table-scroll"><table className="exam-table"><thead><tr>{['Admission no.','Roll no.','Student','Marks','Component result'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{detail.students.map(s => <tr key={s.student_id}><td>{s.admission_no}</td><td>{s.roll_no}</td><td>{s.full_name}</td><td>{s.absent ? 'AB' : s.marks ?? 'Pending'}</td><td>{s.absent ? 'Absent' : s.marks === null ? 'Pending' : !Number.isFinite(s.marks) || s.marks < 0 || s.marks > detail.maximum_marks ? 'Invalid' : s.marks >= detail.passing_marks ? 'Pass' : 'Fail'}</td></tr>)}</tbody></table></div>
      {!complete && <p className="text-amber-800">Incomplete or invalid marks sheet. Approval is unavailable.</p>}
      <div className="no-print space-y-3">{submitted && <label className="block text-sm font-semibold">Review remarks (required when returning)<textarea className={field+' mt-1 block w-full'} maxLength={500} value={remarks} disabled={busy} onChange={e => setRemarks(e.target.value)} /></label>}<div className="flex flex-wrap gap-2"><button className={button+' bg-emerald-700 text-white'} disabled={busy || !submitted || !complete} onClick={() => review('approve')}>Approve & Lock</button><button className={button} disabled={busy || !submitted || !remarks.trim()} onClick={() => review('return')}>Return for Correction</button><button className={button} disabled={busy} onClick={() => window.print()}>Print Review Sheet</button><button className={button} disabled={busy} onClick={() => { if (!remarks.trim() || window.confirm('Discard unsaved review remarks?')) setSelected(null); }}>Close</button></div></div>
      <h4 className="font-bold">Review history</h4>{detail.history?.length ? detail.history.map(h => <div key={h.id} className="border-b py-2 text-sm">{h.created_at} · {h.actor_name} · {h.action} — {h.remarks}</div>) : <p className="text-sm">No review history returned.</p>}
      <p className="text-xs text-slate-500">Component approval does not publish final results. Official cross lists are managed separately.</p>
    </div>}
  </section>;
}
export default MarksSubmission;