import React, { useEffect, useState } from 'react';
import { Printer, Search, RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface PublicReportsPayload {
  summary: {
    total_students: number;
    total_teachers: number;
    pending_admissions: number;
    approved_admissions: number;
    published_exams: number;
  };
  fee_summary: {
    total_billed: number;
    total_collected: number;
    paid_count: number;
    pending_count: number;
  };
  class_distribution: {
    id: number;
    class_name: string;
    section_name: string;
    student_count: number;
  }[];
  recent_admissions: {
    app_ref_no: string;
    admission_no: string;
    student_full_name: string;
    status: string;
    academic_session: string;
    created_at: string;
    class_name: string;
  }[];
  verified_admission: {
    app_ref_no: string;
    admission_no: string;
    student_full_name: string;
    status: string;
    academic_session: string;
    admission_date: string;
    class_name: string;
    section_name: string;
  } | null;
}

export const ReportsDirectoryPage: React.FC = () => {
  const [data, setData] = useState<PublicReportsPayload | null>(null);
  const [admQuery, setAdmQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadReports = async (query = '') => {
    setLoading(true);
    try {
      const qs = query.trim() ? `?adm_no=${encodeURIComponent(query.trim())}` : '';
      const res = await apiRequest<PublicReportsPayload>(`/api/reports/public${qs}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const maxClassCount = Math.max(1, ...(data?.class_distribution.map((c) => c.student_count) || [1]));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1B365D]">Live Institutional Reports &amp; Verification</h1>
          <p className="text-sm text-slate-600">Real-time database statistics across admissions, class enrollment, and fee ledgers.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => loadReports(admQuery)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh Live Data</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#122542]"
          >
            <Printer className="h-4 w-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Active Students', value: data?.summary.total_students ?? 0 },
          { label: 'Faculty Registered', value: data?.summary.total_teachers ?? 0 },
          { label: 'Approved Admissions', value: data?.summary.approved_admissions ?? 0 },
          { label: 'Pending Reviews', value: data?.summary.pending_admissions ?? 0 },
          { label: 'Published Exams', value: data?.summary.published_exams ?? 0 },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-[#1B365D]">
              {loading && !data ? '—' : kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Admission Verification Lookup */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#1B365D]">Verify Student Admission / Application Reference</h2>
        <div className="no-print mt-3 flex flex-wrap gap-3">
          <input
            value={admQuery}
            onChange={(e) => setAdmQuery(e.target.value)}
            placeholder="Enter Admission No (e.g. ADM2026...) or Application Ref (APP2026-...)"
            className="min-w-[260px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => loadReports(admQuery)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E87722] px-5 py-2 text-sm font-semibold text-white hover:bg-[#cb6315]"
          >
            <Search className="h-4 w-4" />
            <span>Verify Record</span>
          </button>
        </div>
        {admQuery && data && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            {data.verified_admission ? (
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-slate-500">Student Name</div>
                  <div className="font-semibold text-slate-900">{data.verified_admission.student_full_name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Class &amp; Session</div>
                  <div className="font-medium text-slate-800">
                    {data.verified_admission.class_name} ({data.verified_admission.section_name}) · {data.verified_admission.academic_session}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Admission / Ref No</div>
                  <div className="font-mono-code font-semibold text-[#1B365D]">
                    {data.verified_admission.admission_no || data.verified_admission.app_ref_no}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Status</div>
                  <div className="font-semibold text-emerald-700">{data.verified_admission.status}</div>
                </div>
              </div>
            ) : (
              <p className="text-rose-700">No record found matching &ldquo;{admQuery}&rdquo;.</p>
            )}
          </div>
        )}
      </div>

      {/* Class Distribution & Fee Ledger Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-[#1B365D]">Class-Wise Active Enrollment</h2>
          <div className="mt-4 space-y-2.5">
            {(data?.class_distribution || []).map((cls) => (
              <div key={cls.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-4 truncate font-medium text-slate-700">
                  {cls.class_name} ({cls.section_name})
                </div>
                <div className="col-span-6 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#1B365D]"
                    style={{ width: `${Math.round((cls.student_count / maxClassCount) * 100)}%` }}
                  />
                </div>
                <div className="tabular-nums col-span-2 text-right font-semibold text-slate-900">
                  {cls.student_count}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-[#1B365D]">Recent Admission Applications</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2">Ref / Adm No</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(data?.recent_admissions || []).slice(0, 10).map((a) => (
                  <tr key={a.app_ref_no}>
                    <td className="font-mono-code px-3 py-2 font-medium text-[#1B365D]">
                      {a.admission_no || a.app_ref_no}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">{a.student_full_name}</td>
                    <td className="px-3 py-2 text-slate-700">{a.class_name}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{a.status}</td>
                  </tr>
                ))}
                {(data?.recent_admissions || []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                      No admissions submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
