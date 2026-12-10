import React, { useState } from 'react';
import { RefreshCw, UserPlus, Users, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface TeacherRow {
  id: number;
  login_id: string;
  full_name: string;
  status: string;
  phone: string;
  email: string;
  employee_id: string;
  designation: string;
  details_json: string;
  created_at: string;
}

export const AdminAddTeacher: React.FC<{
  onCreated: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ onCreated, showToast }) => {
  const [submitting, setSubmitting] = useState(false);
  const [sameAddress, setSameAddress] = useState(true);
  const [photoPreview, setPhotoPreview] = useState('');
  const [form, setForm] = useState({
    full_name: '',
    gender: 'Female',
    dob: '',
    blood_group: 'O+',
    marital_status: 'Single',
    phone: '',
    alt_phone: '',
    email: '',
    emergency_name: '',
    emergency_phone: '',
    emergency_relation: 'Spouse',
    curr_street: '',
    curr_city: '',
    curr_district: '',
    curr_state: '',
    curr_pincode: '',
    perm_street: '',
    perm_city: '',
    perm_district: '',
    perm_state: '',
    perm_pincode: '',
    employee_id: `TCH-${Math.floor(1000 + Math.random() * 9000)}`,
    designation: 'Senior Teacher',
    department: 'Science & Mathematics',
    joining_date: new Date().toISOString().slice(0, 10),
    employment_type: 'Full-Time',
    qualification: 'M.Sc., B.Ed.',
    specialization: '',
    experience_years: '4',
    previous_institution: '',
    assigned_classes: 'Class 6 - Class 10',
    assigned_subjects: 'Mathematics, Science',
    class_teacher_of: '',
    weekly_periods: '24',
    basic_salary: '38000',
    allowance: '7000',
    deduction: '2500',
    bank_name: '',
    account_no: '',
    ifsc: '',
    pan_no: '',
    username: '',
    password: '',
    account_status: 'Active',
    force_password_reset: true,
  });

  const [files, setFiles] = useState<Record<string, File | null>>({
    photo: null,
    resume: null,
    aadhaar: null,
    certificate: null,
  });

  const basic = Number(form.basic_salary || 0);
  const allow = Number(form.allowance || 0);
  const ded = Number(form.deduction || 0);
  const grossSalary = basic + allow;
  const netSalary = Math.max(0, grossSalary - ded);

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let pwd = '';
    for (let i = 0; i < 10; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
    setForm({ ...form, password: pwd });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.username.trim() || form.password.length < 8) {
      showToast('error', 'Full name, portal username, and password (min 8 chars) are required.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      const payload = { ...form };
      if (sameAddress) {
        payload.perm_street = payload.curr_street;
        payload.perm_city = payload.curr_city;
        payload.perm_district = payload.curr_district;
        payload.perm_state = payload.curr_state;
        payload.perm_pincode = payload.curr_pincode;
      }
      Object.entries(payload).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)));
      Object.entries(files).forEach(([k, f]) => {
        if (f) fd.append(k, f);
      });

      const res = await apiRequest<{ message: string }>('/api/admin/teachers', {
        method: 'POST',
        body: fd,
      });
      showToast('success', res.message);
      onCreated();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <UserPlus className="h-5 w-5 text-[#1B365D]" />
          <div>
            <h2 className="text-lg font-bold text-[#1B365D]">Register New Faculty / Teacher</h2>
            <p className="text-xs text-slate-500">Complete 8-section faculty profile, payroll setup, and portal login.</p>
          </div>
        </div>
        {photoPreview && (
          <img src={photoPreview} alt="Preview" className="h-12 w-12 rounded-lg border border-slate-200 object-cover" />
        )}
      </div>

      {/* 1. Basic & 2. Contact */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
          <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Employee ID</label>
          <input value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Gender</label>
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Emergency Contact</label>
          <input value={form.emergency_name} onChange={(e) => setForm({ ...form, emergency_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Contact Name" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Emergency Phone</label>
          <input value={form.emergency_phone} onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>

      {/* 3. Address */}
      <div className="border-t border-slate-200 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1B365D]">Residential Address</h3>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={sameAddress} onChange={(e) => setSameAddress(e.target.checked)} />
            <span>Permanent address matches current</span>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <input placeholder="Street / House" value={form.curr_street} onChange={(e) => setForm({ ...form, curr_street: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
          <input placeholder="City" value={form.curr_city} onChange={(e) => setForm({ ...form, curr_city: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="PIN Code" value={form.curr_pincode} onChange={(e) => setForm({ ...form, curr_pincode: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>

      {/* 4. Professional & 5. Teaching */}
      <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Designation</label>
          <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
          <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Highest Qualification</label>
          <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Experience (Years)</label>
          <input type="number" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>

      {/* 6. Salary Calculation */}
      <div className="border-t border-slate-200 pt-4">
        <h3 className="mb-3 text-sm font-bold text-[#1B365D]">Payroll &amp; Salary Configuration</h3>
        <div className="grid gap-4 sm:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Basic Salary (₹)</label>
            <input type="number" value={form.basic_salary} onChange={(e) => setForm({ ...form, basic_salary: e.target.value })} className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Allowances (₹)</label>
            <input type="number" value={form.allowance} onChange={(e) => setForm({ ...form, allowance: e.target.value })} className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Deductions (₹)</label>
            <input type="number" value={form.deduction} onChange={(e) => setForm({ ...form, deduction: e.target.value })} className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-[11px] text-slate-500">Gross Salary</div>
            <div className="tabular-nums text-sm font-bold text-slate-900">₹{grossSalary.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <div className="text-[11px] text-emerald-700">Net Payable</div>
            <div className="tabular-nums text-sm font-bold text-emerald-900">₹{netSalary.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* 7. Documents & 8. Portal Login */}
      <div className="grid gap-6 border-t border-slate-200 pt-4 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#1B365D]">Document Uploads</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Profile Photo</label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFiles({ ...files, photo: f });
                  if (f) setPhotoPreview(URL.createObjectURL(f));
                }}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Resume / CV (PDF)</label>
              <input type="file" accept=".pdf,.jpg,.png" onChange={(e) => setFiles({ ...files, resume: e.target.files?.[0] || null })} className="w-full rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ID Proof</label>
              <input type="file" accept=".pdf,.jpg,.png" onChange={(e) => setFiles({ ...files, aadhaar: e.target.files?.[0] || null })} className="w-full rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Degree Certificate</label>
              <input type="file" accept=".pdf,.jpg,.png" onChange={(e) => setFiles({ ...files, certificate: e.target.files?.[0] || null })} className="w-full rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-xs" />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="text-sm font-bold text-[#1B365D]">Teacher Portal Login Credentials</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Portal Username *</label>
              <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="e.g. ananya.sharma" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Initial Password * (min 8 chars)</label>
              <div className="flex gap-1.5">
                <input required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
                <button type="button" onClick={generatePassword} className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#1B365D] hover:bg-slate-100" title="Generate Password">
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={form.force_password_reset} onChange={(e) => setForm({ ...form, force_password_reset: e.target.checked })} />
            <span>Recommend password update on first login</span>
          </label>
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-200 pt-4">
        <button type="submit" disabled={submitting} className="rounded-lg bg-[#1B365D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#122542] disabled:opacity-50">
          {submitting ? 'Saving Faculty Profile...' : 'Register Teacher & Issue Login'}
        </button>
      </div>
    </form>
  );
};


function TeacherEditor({teacher,onClose,onSaved,showToast}:{teacher:TeacherRow;onClose:()=>void;onSaved:()=>void;showToast:(type:'success'|'error',text:string)=>void}) {
 const [form,setForm]=useState<Record<string,string>>(()=>{
   let d:any={};try{d=JSON.parse(teacher.details_json||'{}')||{};}catch{}
   const result:Record<string,string>={};
   for(const k of ['full_name','login_id','employee_id','status','phone','email','designation']) result[k]=String(teacher[k as keyof TeacherRow]??'');
   for(const k of ['gender','dob','blood_group','marital_status','alt_phone','emergency_name','emergency_phone','emergency_relation','department','joining_date','employment_type','qualification','specialization','experience_years','previous_institution','assigned_classes','assigned_subjects','class_teacher_of','weekly_periods']) result[k]=String(d[k]??'');
   for(const [group,prefix] of [['current_address','curr'],['permanent_address','perm']]) for(const k of ['street','city','district','state','pincode']) result[prefix+'_'+k]=String(d[group]?.[k]??'');
   for(const k of ['basic','allowance','deduction','bank_name','account_no','ifsc','pan_no']) result[k]=String(d.salary?.[k]??(['basic','allowance','deduction'].includes(k)?0:''));
   return {...result,password:'',confirm_password:''};
 });
 const [busy,setBusy]=useState(false);
 const change=(k:string,v:string)=>setForm(old=>({...old,[k]:v}));
 const groups:Record<string,string[]>={'Personal & contact':['full_name','gender','dob','blood_group','marital_status','phone','alt_phone','email','emergency_name','emergency_phone','emergency_relation'],'Current address':['curr_street','curr_city','curr_district','curr_state','curr_pincode'],'Permanent address':['perm_street','perm_city','perm_district','perm_state','perm_pincode'],'Employment & qualifications':['employee_id','designation','department','joining_date','employment_type','qualification','specialization','experience_years','previous_institution','assigned_classes','assigned_subjects','class_teacher_of','weekly_periods'],'Salary & bank':['basic','allowance','deduction','bank_name','account_no','ifsc','pan_no'],'Portal login':['login_id','status','password','confirm_password']};
 async function save(e:React.FormEvent){e.preventDefault();if(busy)return;if(form.password!==form.confirm_password){showToast('error','Passwords do not match.');return;}setBusy(true);try{const {confirm_password,...body}=form;const r=await apiRequest<{message:string}>(`/api/admin/teachers/${teacher.id}`,{method:'PUT',body:JSON.stringify(body)});showToast('success',r.message);onSaved();}catch(e){showToast('error',(e as Error).message);}finally{setBusy(false);}}
 return <form onSubmit={save} className="my-5 space-y-5 rounded-xl border border-slate-300 bg-white p-5"><h2 className="text-xl font-bold text-[#1B365D]">Edit Teacher Profile</h2><fieldset disabled={busy} className="space-y-5">{Object.entries(groups).map(([title,keys])=><section key={title} className="border-t pt-4"><h3 className="mb-3 font-bold text-[#1B365D]">{title}</h3><div className="grid gap-3 sm:grid-cols-3">{keys.map(k=><label key={k} className="text-sm capitalize">{k.replace(/_/g,' ')}{k==='status'?<select className="mt-1 block w-full rounded border p-2" value={form[k]} onChange={e=>change(k,e.target.value)}>{['Active','On Leave','Inactive'].map(s=><option key={s}>{s}</option>)}</select>:<input className="mt-1 block w-full rounded border p-2" value={form[k]} onChange={e=>change(k,e.target.value)} required={['full_name','login_id','employee_id'].includes(k)} type={k.includes('password')?'password':['dob','joining_date'].includes(k)?'date':k==='email'?'email':['basic','allowance','deduction','experience_years','weekly_periods'].includes(k)?'number':'text'} min={0} step="any" minLength={k.includes('password')?8:undefined} maxLength={k.includes('password')?128:undefined} autoComplete={k.includes('password')?'new-password':undefined}/>}</label>)}</div></section>)}<p className="text-sm text-slate-600">Leave both password fields blank to retain the existing password. A reset requires a password change on next login. Teaching profile fields do not change official class assignments.</p><p className="font-bold">Net salary: ₹{Math.max(0,Number(form.basic)+Number(form.allowance)-Number(form.deduction)).toLocaleString('en-IN')}</p><div className="flex gap-3"><button type="submit" className="rounded bg-[#1B365D] px-5 py-2 text-white">{busy?'Saving...':'Save All Changes'}</button><button type="button" onClick={onClose} className="rounded border px-5 py-2">Cancel</button></div></fieldset></form>;
}

export const AdminTeacherDirectory: React.FC<{
  teachers: TeacherRow[];
  onRefresh: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ teachers, onRefresh, showToast }) => {
  const [search, setSearch] = useState('');
  const [editing,setEditing]=useState<TeacherRow|null>(null);

  const filtered = teachers.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.full_name.toLowerCase().includes(q) ||
      t.login_id.toLowerCase().includes(q) ||
      t.employee_id.toLowerCase().includes(q) ||
      t.designation.toLowerCase().includes(q)
    );
  });

  const updateStatus = async (id: number, status: string) => {
    try {
      await apiRequest(`/api/admin/teachers/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast('success', `Teacher status updated to ${status}.`);
      onRefresh();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-[#1B365D]" />
          <h2 className="text-lg font-bold text-[#1B365D]">Faculty &amp; Teacher Directory ({teachers.length})</h2>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, username..."
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {editing && <TeacherEditor key={editing.id} teacher={editing} showToast={showToast} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);onRefresh();}}/>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-3 py-2.5">Emp ID</th>
              <th className="px-3 py-2.5">Name &amp; Designation</th>
              <th className="px-3 py-2.5">Login ID</th>
              <th className="px-3 py-2.5">Contact</th>
              <th className="px-3 py-2.5">Net Salary</th>
              <th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((t) => {
              let netSalary = 0;
              try {
                const d = JSON.parse(t.details_json || '{}');
                netSalary = Number(d?.salary?.net || 0);
              } catch {
                netSalary = 0;
              }
              return (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="font-mono-code px-3 py-2.5 text-xs font-semibold text-[#1B365D]">{t.employee_id}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900">{t.full_name}</div>
                    <div className="text-xs text-slate-500">{t.designation}</div>
                  </td>
                  <td className="font-mono-code px-3 py-2.5 text-xs text-slate-700">{t.login_id}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    <div>{t.phone || '-'}</div>
                    <div>{t.email || '-'}</div>
                  </td>
                  <td className="tabular-nums px-3 py-2.5 font-medium text-slate-900">
                    ₹{netSalary.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={t.status}
                      onChange={(e) => updateStatus(t.id, e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="Active">Active</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5"><button type="button" onClick={()=>setEditing(t)} className="rounded border px-3 py-1 text-[#1B365D]">Edit</button></td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No teachers found. Use &ldquo;Add Teacher&rdquo; to register faculty.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};