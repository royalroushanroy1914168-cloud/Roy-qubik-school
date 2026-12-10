import React, { useEffect, useState } from 'react';
import { Download, Printer, Receipt } from 'lucide-react';
import { apiRequest, downloadAuthorizedFile } from '../../lib/api';

const FEE_CATEGORIES = [
  'Tuition Fee',
  'Admission Fee',
  'Registration Fee',
  'Examination Fee',
  'Library Fee',
  'Laboratory Fee',
  'Computer / Smart Class Fee',
  'Transport Fee',
  'Sports & Activities Fee',
  'Annual Development Fee',
  'Hostel / Boarding Fee',
  'Uniform Fee',
  'Books & Stationery Fee',
  'ID Card & Diary Fee',
  'Miscellaneous Fee',
];

interface FeeOverviewResponse {
  sessions: { id: number; session_name: string; start_date: string; end_date: string; status: string }[];
  fee_structures: {
    id: number;
    academic_session: string;
    class_name: string;
    section: string;
    payment_frequency: string;
    fees_json: string;
  }[];
  student_fees: {
    id: number;
    invoice_no: string;
    student_id: number;
    admission_no: string;
    student_name: string;
    class_name: string;
    academic_session: string;
    title: string;
    total_fee: number;
    paid_amount: number;
    due_date: string;
    status: string;
    receipt_no: string;
  }[];
  payments: {
    id: number;
    receipt_no: string;
    invoice_no: string;
    student_name: string;
    admission_no: string;
    amount: number;
    payment_date: string;
    payment_method: string;
    transaction_reference: string;
  }[];
  adjustments: {
    id: number;
    invoice_no: string;
    student_name: string;
    adjustment_type: string;
    category: string;
    amount: number;
    effective_date: string;
    reason: string;
  }[];
  students: { id: number; admission_no: string; full_name: string; class_name: string }[];
  classes: { id: number; class_name: string; section_name: string }[];
}

export const AdminFeeManagement: React.FC<{
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ showToast }) => {
  const [data, setData] = useState<FeeOverviewResponse | null>(null);
  const [subTab, setSubTab] = useState<'records' | 'structures' | 'sessions' | 'payments' | 'adjustments'>('records');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending'>('All');

  // New invoice form
  const [invTargetType, setInvTargetType] = useState<'class' | 'student'>('class');
  const [invClassId, setInvClassId] = useState('');
  const [invStudentId, setInvStudentId] = useState('');
  const [invTitle, setInvTitle] = useState('Term 1 Tuition & Activity Fee');
  const [invAmount, setInvAmount] = useState('12500');
  const [invDueDate, setInvDueDate] = useState(new Date().toISOString().slice(0, 10));

  // Record payment inline state
  const [payFeeId, setPayFeeId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');

  // Fee Structure 15 categories
  const [fsClass, setFsClass] = useState('Class 1');
  const [fsFreq, setFsFreq] = useState('Quarterly');
  const [fsAmounts, setFsAmounts] = useState<Record<string, string>>({
    'Tuition Fee': '4500',
    'Laboratory Fee': '800',
    'Library Fee': '400',
  });

  // Session
  const [sessName, setSessName] = useState('2027-2028');
  const [sessStart, setSessStart] = useState('2027-04-01');
  const [sessEnd, setSessEnd] = useState('2028-03-31');

  // Adjustment
  const [adjFeeId, setAdjFeeId] = useState('');
  const [adjType, setAdjType] = useState<'Concession' | 'Fine'>('Concession');
  const [adjAmount, setAdjAmount] = useState('500');
  const [adjReason, setAdjReason] = useState('Sibling Scholarship / Merit Concession');

  const loadData = async () => {
    try {
      const res = await apiRequest<FeeOverviewResponse>('/api/admin/fees/overview');
      setData(res);
      if (!invClassId && res.classes.length > 0) setInvClassId(String(res.classes[0].id));
      if (!invStudentId && res.students.length > 0) setInvStudentId(String(res.students[0].id));
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalBilled = (data?.student_fees || []).reduce((acc, r) => acc + r.total_fee, 0);
  const totalCollected = (data?.student_fees || []).reduce((acc, r) => acc + r.paid_amount, 0);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);

  const filteredRecords = (data?.student_fees || []).filter((r) => {
    if (statusFilter === 'Paid') return r.status === 'Paid';
    if (statusFilter === 'Pending') return r.status !== 'Paid';
    return true;
  });

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/fees/records', {
        method: 'POST',
        body: JSON.stringify({
          class_id: invTargetType === 'class' ? Number(invClassId) : 0,
          student_id: invTargetType === 'student' ? Number(invStudentId) : 0,
          title: invTitle,
          total_fee: Number(invAmount),
          due_date: invDueDate,
        }),
      });
      showToast('success', res.message);
      await loadData();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/fees/payments', {
        method: 'POST',
        body: JSON.stringify({
          student_fee_id: Number(payFeeId),
          amount: Number(payAmount),
          payment_method: payMethod,
          transaction_reference: payRef,
        }),
      });
      showToast('success', res.message);
      setPayFeeId('');
      setPayAmount('');
      setPayRef('');
      await loadData();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const numericFees: Record<string, number> = {};
      for (const cat of FEE_CATEGORIES) {
        const val = Number(fsAmounts[cat] || 0);
        if (val > 0) numericFees[cat] = val;
      }
      const res = await apiRequest<{ message: string }>('/api/admin/fees/structures', {
        method: 'POST',
        body: JSON.stringify({
          academic_session: data?.sessions.find((s) => s.status === 'Active')?.session_name || '2026-2027',
          class_name: fsClass,
          payment_frequency: fsFreq,
          fees: numericFees,
        }),
      });
      showToast('success', res.message);
      await loadData();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/fees/sessions', {
        method: 'POST',
        body: JSON.stringify({ session_name: sessName, start_date: sessStart, end_date: sessEnd, status: 'Active' }),
      });
      showToast('success', res.message);
      await loadData();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleApplyAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/fees/adjustments', {
        method: 'POST',
        body: JSON.stringify({
          student_fee_id: Number(adjFeeId),
          adjustment_type: adjType,
          category: adjType,
          amount: Number(adjAmount),
          reason: adjReason,
        }),
      });
      showToast('success', res.message);
      await loadData();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Billed Fees</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#1B365D]">₹{totalBilled.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Collected</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">₹{totalCollected.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pending / Receivable</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#E87722]">₹{totalOutstanding.toLocaleString()}</div>
        </div>
      </div>

      {/* Sub-navigation + Export */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'records', label: 'Student Fee Ledger' },
            { id: 'payments', label: 'Payments & Receipts' },
            { id: 'structures', label: '15-Category Structures' },
            { id: 'adjustments', label: 'Concessions & Fines' },
            { id: 'sessions', label: 'Academic Sessions' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                subTab === t.id ? 'bg-[#1B365D] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              downloadAuthorizedFile('/api/admin/fees/export-csv', 'student_fee_ledger.csv').catch((err) =>
                showToast('error', (err as Error).message)
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {subTab === 'records' && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateInvoice} className="no-print rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#1B365D]">Generate Student Fee Invoice (Single Student or Full Class)</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-6">
              <select value={invTargetType} onChange={(e) => setInvTargetType(e.target.value as 'class' | 'student')} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
                <option value="class">Entire Class</option>
                <option value="student">Single Student</option>
              </select>
              {invTargetType === 'class' ? (
                <select value={invClassId} onChange={(e) => setInvClassId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
                  {(data?.classes || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name} ({c.section_name})
                    </option>
                  ))}
                </select>
              ) : (
                <select value={invStudentId} onChange={(e) => setInvStudentId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
                  {(data?.students || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.admission_no} — {s.full_name}
                    </option>
                  ))}
                </select>
              )}
              <input required value={invTitle} onChange={(e) => setInvTitle(e.target.value)} placeholder="Fee Title" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-2" />
              <input required type="number" min={1} value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="Amount ₹" className="tabular-nums rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
              <div className="flex gap-2">
                <input type="date" value={invDueDate} onChange={(e) => setInvDueDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs" />
                <button type="submit" className="shrink-0 rounded-lg bg-[#E87722] px-3 py-2 text-xs font-semibold text-white hover:bg-[#cb6315]">
                  Issue
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1B365D]">Student Fee Invoices</h3>
              <div className="flex gap-1.5">
                {(['All', 'Paid', 'Pending'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      statusFilter === st ? 'bg-[#1B365D] text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3 py-2.5">Invoice</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Fee Title</th>
                    <th className="px-3 py-2.5 text-right">Billed</th>
                    <th className="px-3 py-2.5 text-right">Paid</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="no-print px-3 py-2.5">Quick Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRecords.map((r) => {
                    const bal = Math.max(0, r.total_fee - r.paid_amount);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="font-mono-code px-3 py-2.5 font-semibold text-[#1B365D]">{r.invoice_no}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{r.student_name}</div>
                          <div className="text-slate-500">
                            {r.admission_no} · {r.class_name}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{r.title}</td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-medium">₹{r.total_fee.toLocaleString()}</td>
                        <td className="tabular-nums px-3 py-2.5 text-right text-emerald-700">₹{r.paid_amount.toLocaleString()}</td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-bold text-[#E87722]">₹{bal.toLocaleString()}</td>
                        <td className="px-3 py-2.5 font-semibold">{r.status}</td>
                        <td className="no-print px-3 py-2.5">
                          {bal > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPayFeeId(String(r.id));
                                setPayAmount(String(bal));
                                setSubTab('payments');
                              }}
                              className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <Receipt className="h-3 w-3" />
                              <span>Collect</span>
                            </button>
                          ) : (
                            <span className="font-mono-code text-[11px] text-emerald-700">{r.receipt_no}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        No fee invoices found. Issue invoices above once students are enrolled.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'payments' && (
        <div className="space-y-6">
          <form onSubmit={handleRecordPayment} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#1B365D]">Record Fee Payment &amp; Issue Receipt</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              <select required value={payFeeId} onChange={(e) => setPayFeeId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2">
                <option value="">Select Unpaid Invoice...</option>
                {(data?.student_fees || [])
                  .filter((f) => f.status !== 'Paid')
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.invoice_no} — {f.student_name} (Bal ₹{f.total_fee - f.paid_amount})
                    </option>
                  ))}
              </select>
              <input required type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount ₹" className="tabular-nums rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <div className="flex gap-2">
                <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Ref / Txn ID" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
                <button type="submit" className="shrink-0 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white">
                  Record
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-base font-bold text-[#1B365D]">Payment &amp; Receipt History</h3>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2">Receipt No</th>
                  <th className="px-3 py-2">Invoice</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(data?.payments || []).map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono-code px-3 py-2 font-bold text-emerald-700">{p.receipt_no}</td>
                    <td className="font-mono-code px-3 py-2">{p.invoice_no}</td>
                    <td className="px-3 py-2">{p.student_name} ({p.admission_no})</td>
                    <td className="px-3 py-2">{p.payment_method}</td>
                    <td className="tabular-nums px-3 py-2">{p.payment_date}</td>
                    <td className="tabular-nums px-3 py-2 text-right font-bold">₹{p.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'structures' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveStructure} className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-[#1B365D]">Configure 15-Category Fee Structure</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Target Class</label>
                <select value={fsClass} onChange={(e) => setFsClass(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {(data?.classes || []).map((c) => (
                    <option key={c.id} value={c.class_name}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Billing Frequency</label>
                <select value={fsFreq} onChange={(e) => setFsFreq(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Half-Yearly">Half-Yearly</option>
                  <option value="Annual">Annual</option>
                </select>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {FEE_CATEGORIES.map((cat) => (
                <div key={cat}>
                  <label className="mb-1 block text-xs font-medium text-slate-700">{cat} (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={fsAmounts[cat] || ''}
                    onChange={(e) => setFsAmounts({ ...fsAmounts, [cat]: e.target.value })}
                    placeholder="0"
                    className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button type="submit" className="rounded-lg bg-[#1B365D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#122542]">
                Save Fee Structure
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#1B365D]">Saved Fee Structures</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {(data?.fee_structures || []).map((fs) => {
                const fees = JSON.parse(fs.fees_json || '{}') as Record<string, number>;
                const total = Object.values(fees).reduce((a, b) => a + Number(b), 0);
                return (
                  <div key={fs.id} className="rounded-lg border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#1B365D]">
                      <span>{fs.class_name} ({fs.payment_frequency})</span>
                      <span className="tabular-nums">Total: ₹{total.toLocaleString()}</span>
                    </div>
                    <div className="mt-2 text-slate-600">
                      {Object.entries(fees)
                        .map(([k, v]) => `${k}: ₹${v}`)
                        .join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'adjustments' && (
        <div className="space-y-6">
          <form onSubmit={handleApplyAdjustment} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#1B365D]">Apply Fee Concession / Waiver or Late Fine</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              <select required value={adjFeeId} onChange={(e) => setAdjFeeId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2">
                <option value="">Select Student Invoice...</option>
                {(data?.student_fees || []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.invoice_no} — {f.student_name} (₹{f.total_fee})
                  </option>
                ))}
              </select>
              <select value={adjType} onChange={(e) => setAdjType(e.target.value as 'Concession' | 'Fine')} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="Concession">Concession (-)</option>
                <option value="Fine">Late Fine (+)</option>
              </select>
              <input required type="number" min={1} value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} className="tabular-nums rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <button type="submit" className="rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white">
                Apply
              </button>
            </div>
            <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Reason / Authority Approval Note" className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-sm font-bold text-[#1B365D]">Adjustment Ledger</h3>
            <div className="divide-y divide-slate-200 text-xs">
              {(data?.adjustments || []).map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-semibold text-slate-900">{a.student_name}</span> ·{' '}
                    <span className="font-mono-code text-[#1B365D]">{a.invoice_no}</span> — {a.reason}
                  </div>
                  <div className={`tabular-nums font-bold ${a.adjustment_type === 'Concession' ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {a.adjustment_type === 'Concession' ? '-' : '+'}₹{a.amount.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'sessions' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-[#1B365D]">Academic Sessions</h3>
          <form onSubmit={handleCreateSession} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input required value={sessName} onChange={(e) => setSessName(e.target.value)} placeholder="e.g. 2027-2028" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="date" value={sessStart} onChange={(e) => setSessStart(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="date" value={sessEnd} onChange={(e) => setSessEnd(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white">
              Add / Activate Session
            </button>
          </form>
          <div className="mt-5 divide-y divide-slate-200 text-sm">
            {(data?.sessions || []).map((s) => (
              <div key={s.id} className="flex items-center justify-between py-3">
                <div>
                  <span className="font-bold text-slate-900">{s.session_name}</span>{' '}
                  <span className="tabular-nums text-xs text-slate-500">
                    ({s.start_date} to {s.end_date})
                  </span>
                </div>
                <span className={`text-xs font-semibold ${s.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
