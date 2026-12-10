import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, UserCheck } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser, UserRole } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}

const ROLE_OPTIONS: { id: UserRole; label: string; hint: string }[] = [
  { id: 'admin', label: 'Administrator', hint: 'Portal Admin Login ID (e.g. admin)' },
  { id: 'principal', label: 'Principal', hint: 'Principal Login ID assigned by Admin' },
  { id: 'chairman', label: 'Chairman', hint: 'Chairman Login ID assigned by Admin' },
  { id: 'exam_controller', label: 'Exam Controller', hint: 'Exam Controller Login ID assigned by Admin' },
  { id: 'teacher', label: 'Teacher', hint: 'Teacher Username or Employee ID' },
  { id: 'student', label: 'Student', hint: 'Admission Number (e.g. ADM2026XXXX)' },
];

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, showToast }) => {
  const [role, setRole] = useState<UserRole>('admin');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // First-run Admin Claim flow
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [claimName, setClaimName] = useState('Portal Administrator');
  const [claimLoginId, setClaimLoginId] = useState('admin');
  const [claimPassword, setClaimPassword] = useState('');

  useEffect(() => {
    apiRequest<{ needsAdminSetup: boolean }>('/api/auth/status')
      .then((res) => setNeedsAdminSetup(res.needsAdminSetup))
      .catch(() => setNeedsAdminSetup(false));
  }, []);

  const selectedMeta = ROLE_OPTIONS.find((r) => r.id === role)!;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ role, login_id: loginId, password }),
      });
      setAuthToken(res.token);
      showToast('success', `Welcome back, ${res.user.full_name}.`);
      onLoginSuccess(res.user);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          login_id: claimLoginId,
          full_name: claimName,
          password: claimPassword,
        }),
      });
      setAuthToken(res.token);
      setNeedsAdminSetup(false);
      showToast('success', 'Initial Administrator account created and signed in.');
      onLoginSuccess(res.user);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-5">
          <div className="rounded-xl bg-[#1B365D]/10 p-3 text-[#1B365D]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#1B365D]">School Portal Authentication</h1>
            <p className="text-xs text-slate-600">Select your designated role and enter your portal credentials.</p>
          </div>
        </div>

        {/* Role Selector */}
        <div className="mt-6">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Select Role
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRole(opt.id)}
                className={`whitespace-nowrap rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                  role === opt.id
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* First-Run Admin Claim Banner if no admin configured yet */}
        {role === 'admin' && needsAdminSetup ? (
          <form onSubmit={handleClaimAdmin} className="mt-6 space-y-4 rounded-xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <UserCheck className="h-4 w-4 text-[#E87722]" />
              <span>First-Run Setup: Create Initial Administrator Credentials</span>
            </div>
            <p className="text-xs text-amber-900">
              No Administrator passcode has been configured yet. Set the initial Administrator username and strong password below to claim and lock this portal.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Display Name</label>
                <input
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Login ID</label>
                <input
                  required
                  minLength={3}
                  value={claimLoginId}
                  onChange={(e) => setClaimLoginId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Choose Strong Password (min 8 chars)</label>
              <input
                required
                minLength={8}
                type="password"
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                placeholder="Create Administrator password"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#E87722] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#cb6315] disabled:opacity-50"
            >
              {loading ? 'Setting up Administrator...' : 'Claim Admin & Enter Console'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {role === 'student' ? 'Admission Number' : 'Login ID / Username'}
              </label>
              <input
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder={selectedMeta.hint}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#122542] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              <span>{loading ? 'Authenticating...' : `Sign In as ${selectedMeta.label}`}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
