import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import type { SchoolClass } from '../../types';

type Props = { showToast: (type: 'success' | 'error', text: string) => void; onCreated?: (id: number) => void };
const empty = { exam_name: '', session: '', exam_type: 'Unit Test', start_date: '', end_date: '', admit_card_date: '', theory_deadline: '', practical_deadline: '', result_date: '', instructions: '', annual_promotion: false };
export const CreateExamination: React.FC<Props> = ({ showToast, onCreated }) => {
  const [form, setForm] = useState({...empty});
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [activeSession, setActiveSession] = useState('');
  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
  const button = 'rounded-lg bg-[#694321] px-5 py-2.5 font-semibold text-white disabled:opacity-50';
  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await apiRequest<{ classes: SchoolClass[]; session_year: string }>('/api/exam-controller/offline-examinations/options');
      if (!Array.isArray(r?.classes) || typeof r?.session_year !== 'string' || !r.session_year.trim()) {
        throw new Error('Invalid examination options response. Expected classes array and session_year. Check Network response and server router registration.');
      }
      setClasses(r.classes.filter(c => c && Number.isInteger(c.id))); setActiveSession(r.session_year); setSelected([]);
      setForm(p => ({...p, session: r.session_year}));
    } catch (e) { setClasses([]); setSelected([]); setActiveSession(''); setForm(p => ({...p, session: ''})); setError((e as Error).message); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || loading || error) return;
    const f = form;
    if (!f.exam_name.trim() || !f.session || !selected.length || !f.start_date || !f.end_date) return showToast('error', 'Enter examination name, session, dates and at least one class.');
    if (f.end_date < f.start_date || (f.admit_card_date && f.admit_card_date > f.start_date) || [f.theory_deadline, f.practical_deadline, f.result_date].some(d => d && d < f.end_date) || [f.theory_deadline, f.practical_deadline].some(d => d && f.result_date && d > f.result_date)) return showToast('error', 'Check the examination dates and submission deadlines.');
    if (f.annual_promotion && f.exam_type !== 'Annual Examination') return showToast('error', 'Only annual examinations can be designated for promotion.');
    if (!window.confirm(`Create draft examination for ${selected.length} selected classes?`)) return;
    setBusy(true);
    try {
      const r = await apiRequest<{ id: number; message: string }>('/api/exam-controller/offline-examinations', {method:'POST', body:JSON.stringify({...f, exam_name:f.exam_name.trim(), class_ids:selected})});
      if (!Number.isInteger(r?.id) || r.id <= 0) throw new Error('Invalid create response: examination ID missing. Check Manage Examinations before retrying.');
      setCreatedId(r.id); setForm({...empty, session:activeSession}); setSelected([]); showToast('success', r.message); onCreated?.(r.id);
    } catch (e) { showToast('error', (e as Error).message); }
    finally { setBusy(false); }
  };
  const dates = [['start_date','Start date'],['end_date','End date'],['admit_card_date','Admit card issue date'],['theory_deadline','Theory marks deadline'],['practical_deadline','Practical marks deadline'],['result_date','Result declaration date']] as const;
  return <section className="space-y-5">
    <header className="rounded-xl bg-[#694321] p-5 text-white"><h2 className="text-xl font-bold">Create Examination</h2><p className="text-sm">Create an independent examination draft for the active academic session.</p></header>
    {loading && <p role="status">Loading classes and academic session…</p>}
    {error && <div role="alert" className="rounded border border-red-200 p-4 text-red-700">{error} <button type="button" onClick={load} className="underline">Retry</button></div>}
    {createdId !== null && <p role="status" className="rounded border border-green-200 bg-green-50 p-3">Examination #{createdId} created. Continue in Manage Examinations to configure subjects, marks and schedules.</p>}
    <form onSubmit={submit} className="rounded-xl border bg-white p-5 space-y-5">
      <fieldset disabled={busy || loading || !!error} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label>Examination name<input required maxLength={150} className={input} value={form.exam_name} onChange={e=>setForm(p=>({...p,exam_name:e.target.value}))}/></label>
        <label>Academic session<input readOnly required className={input} value={form.session}/></label>
        <label>Examination type<select className={input} value={form.exam_type} onChange={e=>setForm(p=>({...p,exam_type:e.target.value,annual_promotion:false}))}>{['Unit Test','Half Yearly Examination','Annual Examination','Custom Examination'].map(t=><option key={t}>{t}</option>)}</select></label>
        {dates.map(([key,label])=><label key={key}>{label}<input type="date" required={key==='start_date'||key==='end_date'} className={input} value={form[key]} onChange={e=>setForm(p=>({...p,[key]:e.target.value}))}/></label>)}
      </div>
      <div className="rounded-lg border p-4"><h3 className="font-bold">Select classes ({selected.length})</h3><div className="my-3 flex gap-3"><button type="button" className="underline" onClick={()=>setSelected(classes.map(c=>c.id))}>Select all</button><button type="button" className="underline" onClick={()=>setSelected([])}>Clear selection</button></div><div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">{classes.map(c=><label key={c.id} className="flex gap-2 rounded border p-3"><input type="checkbox" checked={selected.includes(c.id)} onChange={e=>setSelected(p=>e.target.checked?[...p,c.id]:p.filter(id=>id!==c.id))}/>{c.class_name} {c.section_name}</label>)}</div>{!classes.length && !loading && <p>No classes available.</p>}</div>
      <label className="block">Examination instructions<textarea className={input} rows={4} maxLength={5000} value={form.instructions} onChange={e=>setForm(p=>({...p,instructions:e.target.value}))}/></label>
      <label className="flex gap-2"><input type="checkbox" disabled={form.exam_type!=='Annual Examination'} checked={form.annual_promotion} onChange={e=>setForm(p=>({...p,annual_promotion:e.target.checked}))}/> Designate as annual promotion examination</label>
      <p className="text-xs text-slate-600">Creating a draft does not publish an examination or promote students. Approved admission records will be used by the server.</p>
      <div className="flex flex-wrap gap-3"><button className={button} type="submit" disabled={busy || !selected.length}>{busy?'Creating…':'Create Examination'}</button><button type="button" className="rounded border px-4 py-2" onClick={()=>{setForm({...empty,session:activeSession});setSelected([]);setCreatedId(null);}}>Reset form</button></div>
      </fieldset>
    </form>
  </section>;
};
export default CreateExamination;