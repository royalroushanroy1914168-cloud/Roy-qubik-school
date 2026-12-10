import React, { useEffect, useState } from 'react';
import { Printer, Search, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { SchoolClass, SiteSettings } from '../types';

interface AdmissionsPageProps {
  mode: 'form' | 'slip';
  site: SiteSettings | null;
  showToast: (type: 'success' | 'error', text: string) => void;
}

interface SlipRecord {
  id: number;
  app_ref_no: string;
  admission_no: string;
  status: string;
  review_remarks: string;
  academic_session: string;
  class_name: string;
  section_name: string;
  student_full_name: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  category: string;
  father_name: string;
  father_mobile: string;
  mother_name: string;
  parent_email: string;
  admission_date: string;
  created_at: string;
}

export const AdmissionsPage: React.FC<AdmissionsPageProps> = ({ mode, site, showToast }) => {
  const [activeTab, setActiveTab] = useState<'form' | 'slip'>(mode);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Slip search
  const [lookupCode, setLookupCode] = useState('');
  const [slipRecord, setSlipRecord] = useState<SlipRecord | null>(null);

  // 6-section form state
  const [form, setForm] = useState({
    academic_session: '2026-2027',
    applying_class_id: '',
    section_name: 'A',
    admission_date: new Date().toISOString().slice(0, 10),
    student_full_name: '',
    date_of_birth: '',
    gender: 'Male',
    blood_group: '',
    religion: '',
    category: 'General',
    nationality: 'Indian',
    aadhaar_number: '',
    previous_school_name: '',
    previous_class: '',
    previous_board: '',
    previous_result: '',
    father_name: '',
    father_mobile: '',
    father_occupation: '',
    mother_name: '',
    mother_mobile: '',
    mother_occupation: '',
    guardian_name: '',
    guardian_relationship: '',
    parent_email: '',
    curr_house_street: '',
    curr_city: '',
    curr_district: '',
    curr_state: '',
    curr_pincode: '',
    same_as_permanent: true,
    perm_house_street: '',
    perm_city: '',
    perm_district: '',
    perm_state: '',
    perm_pincode: '',
  });

  const [files, setFiles] = useState<Record<string, File | null>>({
    photo: null,
    birth_certificate: null,
    aadhaar_card: null,
    previous_marksheet: null,
    transfer_certificate: null,
  });

  useEffect(() => {
    setActiveTab(mode);
  }, [mode]);

  useEffect(() => {
    apiRequest<{ classes: SchoolClass[] }>('/api/academics').then((res) => {
      setClasses(res.classes);
      if (res.classes.length > 0) {
        setForm((prev) => ({ ...prev, applying_class_id: String(res.classes[0].id) }));
      }
    });
  }, []);

  const fetchSlip = async (code: string) => {
    if (!code.trim()) return;
    try {
      const res = await apiRequest<{ application: SlipRecord }>(`/api/admissions/slip/${encodeURIComponent(code.trim())}`);
      setSlipRecord(res.application);
    } catch (err) {
      setSlipRecord(null);
      showToast('error', (err as Error).message);
    }
  };

  const handleSubmit = async (action: 'draft' | 'submit') => {
    if (!form.student_full_name || !form.date_of_birth || !form.applying_class_id) {
      showToast('error', 'Please fill Student Full Name, Date of Birth, and Applying Class.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('action', action);
      Object.entries(form).forEach(([k, v]) => {
        fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
      });
      Object.entries(files).forEach(([k, file]) => {
        if (file) fd.append(k, file);
      });

      const res = await apiRequest<{ app_ref_no: string; message: string }>('/api/admissions', {
        method: 'POST',
        body: fd,
      });
      showToast('success', res.message);
      setLookupCode(res.app_ref_no);
      await fetchSlip(res.app_ref_no);
      setActiveTab('slip');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Sub-navigation */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1B365D]">Student Admissions Portal</h1>
          <p className="text-sm text-slate-600">Complete new enrollment applications or print reference slips.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === 'form' ? 'bg-[#1B365D] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            New Admission Form
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('slip')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === 'slip' ? 'bg-[#1B365D] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            Admission Slip &amp; Status
          </button>
        </div>
      </div>

      {activeTab === 'form' ? (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          {/* Section 1: Academic */}
          <div>
            <h2 className="border-b border-slate-200 pb-2 text-base font-bold text-[#1B365D]">
              1. Academic &amp; Class Placement
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Academic Session</label>
                <input
                  value={form.academic_session}
                  onChange={(e) => setForm({ ...form, academic_session: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Applying For Class *</label>
                <select
                  value={form.applying_class_id}
                  onChange={(e) => setForm({ ...form, applying_class_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Preferred Section</label>
                <select
                  value={form.section_name}
                  onChange={(e) => setForm({ ...form, section_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {['A', 'B', 'C'].map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Application Date</label>
                <input
                  type="date"
                  value={form.admission_date}
                  onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Student Identity */}
          <div>
            <h2 className="border-b border-slate-200 pb-2 text-base font-bold text-[#1B365D]">
              2. Student Personal Particulars
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Student Full Name *</label>
                <input
                  required
                  value={form.student_full_name}
                  onChange={(e) => setForm({ ...form, student_full_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="As per Birth Certificate"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Date of Birth *</label>
                <input
                  required
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Gender *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Blood Group</label>
                <select
                  value={form.blood_group}
                  onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select</option>
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {['General', 'OBC', 'SC', 'ST', 'EWS'].map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nationality</label>
                <input
                  value={form.nationality}
                  onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Aadhaar / ID Number</label>
                <input
                  value={form.aadhaar_number}
                  onChange={(e) => setForm({ ...form, aadhaar_number: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Optional 12-digit ID"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Previous School */}
          <div>
            <h2 className="border-b border-slate-200 pb-2 text-base font-bold text-[#1B365D]">
              3. Previous Schooling Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Previous School Name</label>
                <input
                  value={form.previous_school_name}
                  onChange={(e) => setForm({ ...form, previous_school_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Last Class Completed</label>
                <input
                  value={form.previous_class}
                  onChange={(e) => setForm({ ...form, previous_class: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Board &amp; Percentage</label>
                <input
                  value={form.previous_result}
                  onChange={(e) => setForm({ ...form, previous_result: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g. CBSE - 88%"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Parents */}
          <div>
            <h2 className="border-b border-slate-200 pb-2 text-base font-bold text-[#1B365D]">
              4. Parent &amp; Guardian Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Father&apos;s Name</label>
                <input
                  value={form.father_name}
                  onChange={(e) => setForm({ ...form, father_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Father&apos;s Mobile</label>
                <input
                  value={form.father_mobile}
                  onChange={(e) => setForm({ ...form, father_mobile: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Father&apos;s Occupation</label>
                <input
                  value={form.father_occupation}
                  onChange={(e) => setForm({ ...form, father_occupation: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mother&apos;s Name</label>
                <input
                  value={form.mother_name}
                  onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mother&apos;s Mobile</label>
                <input
                  value={form.mother_mobile}
                  onChange={(e) => setForm({ ...form, mother_mobile: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Parent Email</label>
                <input
                  type="email"
                  value={form.parent_email}
                  onChange={(e) => setForm({ ...form, parent_email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Address */}
          <div>
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-base font-bold text-[#1B365D]">5. Residential Address</h2>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.same_as_permanent}
                  onChange={(e) => setForm({ ...form, same_as_permanent: e.target.checked })}
                />
                <span>Permanent address same as current address</span>
              </label>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-5">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">House / Street</label>
                <input
                  value={form.curr_house_street}
                  onChange={(e) => setForm({ ...form, curr_house_street: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
                <input
                  value={form.curr_city}
                  onChange={(e) => setForm({ ...form, curr_city: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">State</label>
                <input
                  value={form.curr_state}
                  onChange={(e) => setForm({ ...form, curr_state: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">PIN Code</label>
                <input
                  value={form.curr_pincode}
                  onChange={(e) => setForm({ ...form, curr_pincode: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {!form.same_as_permanent && (
              <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-5">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Permanent House / Street</label>
                  <input
                    value={form.perm_house_street}
                    onChange={(e) => setForm({ ...form, perm_house_street: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Permanent City</label>
                  <input
                    value={form.perm_city}
                    onChange={(e) => setForm({ ...form, perm_city: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Permanent State</label>
                  <input
                    value={form.perm_state}
                    onChange={(e) => setForm({ ...form, perm_state: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Permanent PIN</label>
                  <input
                    value={form.perm_pincode}
                    onChange={(e) => setForm({ ...form, perm_pincode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 6: Document Uploads */}
          <div>
            <h2 className="border-b border-slate-200 pb-2 text-base font-bold text-[#1B365D]">
              6. Supporting Documents (JPG / PNG / PDF)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                { key: 'photo', label: 'Student Passport Photo' },
                { key: 'birth_certificate', label: 'Birth Certificate' },
                { key: 'aadhaar_card', label: 'Aadhaar / ID Copy' },
                { key: 'previous_marksheet', label: 'Previous Marksheet' },
                { key: 'transfer_certificate', label: 'Transfer Certificate (TC)' },
              ].map((doc) => (
                <div key={doc.key}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">{doc.label}</label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) => setFiles({ ...files, [doc.key]: e.target.files?.[0] || null })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('submit')}
              className="rounded-lg bg-[#E87722] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#cb6315] disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-5">
            <input
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="Enter Application Ref (APP2026-...) or Admission No (ADM2026...)"
              className="min-w-[260px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => fetchSlip(lookupCode)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#122542]"
            >
              <Search className="h-4 w-4" />
              <span>Find Admission Slip</span>
            </button>
          </div>

          {slipRecord && (
            <div className="print-container rounded-xl border border-slate-300 bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1B365D] pb-4">
                <div>
                  <h2 className="text-xl font-bold text-[#1B365D]">{site?.school_name || 'ROY QUBIK SCHOOL'}</h2>
                  <p className="text-xs text-slate-600">{site?.address} · {site?.phone}</p>
                  <p className="mt-2 text-sm font-bold uppercase tracking-wider text-[#E87722]">
                    Official Admission Reference Slip
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono-code text-sm font-bold text-slate-900">{slipRecord.app_ref_no}</div>
                  {slipRecord.admission_no && (
                    <div className="font-mono-code mt-1 text-sm font-bold text-emerald-700">
                      ADM No: {slipRecord.admission_no}
                    </div>
                  )}
                  <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#1B365D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Status: {slipRecord.status}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
                <div>
                  <span className="text-xs text-slate-500">Student Name</span>
                  <div className="font-semibold text-slate-900">{slipRecord.student_full_name}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Applying Class &amp; Section</span>
                  <div className="font-semibold text-slate-900">
                    {slipRecord.class_name} ({slipRecord.section_name})
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Academic Session</span>
                  <div className="font-semibold text-slate-900">{slipRecord.academic_session}</div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Date of Birth / Gender</span>
                  <div className="font-medium text-slate-800">
                    {slipRecord.date_of_birth} · {slipRecord.gender}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Father / Guardian</span>
                  <div className="font-medium text-slate-800">
                    {slipRecord.father_name || '-'} ({slipRecord.father_mobile || '-'})
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Application Date</span>
                  <div className="tabular-nums font-medium text-slate-800">{slipRecord.admission_date}</div>
                </div>
              </div>

              {slipRecord.review_remarks && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <strong>Principal Remarks:</strong> {slipRecord.review_remarks}
                </div>
              )}

              <div className="no-print mt-6 flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#122542]"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print Slip</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
