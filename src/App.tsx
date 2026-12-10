import React, { useEffect, useState } from 'react';
import { apiRequest, clearAuthToken } from './lib/api';

import type {
  AppPage,
  AuthUser,
  NoticeItem,
  PublicStats,
  SiteSettings
} from './types';

import { SiteHeader } from './components/SiteHeader';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';

import {
  AboutView,
  AcademicsView,
  ContactView,
  HomeView,
  NoticesPublicView
} from './components/PublicSitePages';

import { AdmissionsPage } from './components/AdmissionsPage';
import { ReportsDirectoryPage } from './components/ReportsDirectoryPage';
import { LoginPage } from './components/LoginPage';

import { AdminDashboard } from './components/admin/AdminDashboard';
import { PrincipalDashboard } from './components/principal/PrincipalDashboard';
import { ChairmanDashboard } from './components/ChairmanDashboard';
import { ExamControllerDashboard } from './components/ExamControllerDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentDashboard } from './components/StudentDashboard';

const SCHOOL_NAME = 'ROY QUBIK';

export function App() {

  const [page, setPage] = useState<AppPage>('home');

  const [site, setSite] = useState<SiteSettings | null>(null);

  const [stats, setStats] = useState<PublicStats | null>(null);

  const [notices, setNotices] = useState<NoticeItem[]>([]);

  const [user, setUser] = useState<AuthUser | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [currPwd, setCurrPwd] = useState('');

  const [newPwd, setNewPwd] = useState('');

  const [confirmPwd, setConfirmPwd] = useState('');

  const [busy, setBusy] = useState(false);

  // ==========================================
  // TOAST NOTIFICATION
  // ==========================================

  const showToast = (
    type: 'success' | 'error',
    text: string
  ) => {

    setToast({ type, text });

    setTimeout(() => {
      setToast(prev =>
        prev?.text === text ? null : prev
      );
    }, 5500);

  };

  // ==========================================
  // LOAD WEBSITE SETTINGS
  // ==========================================

  const loadSiteAndNotices = async () => {

    try {

      const [s, n] = await Promise.all([

        apiRequest<{
          site: SiteSettings;
          stats: PublicStats;
        }>('/api/site'),

        apiRequest<{
          notices: NoticeItem[];
        }>('/api/notices/public'),

      ]);

      setSite({
        ...s.site,

        school_name: SCHOOL_NAME,

        footer_school_name: SCHOOL_NAME,

        footer_copyright:
          `© ${new Date().getFullYear()} ${SCHOOL_NAME}. All rights reserved.`

      });

      setStats(s.stats);

      setNotices(n.notices);

    } catch (err) {

      showToast('error', (err as Error).message);

    }

  };

  // ==========================================
  // INITIAL WEBSITE LOAD
  // ==========================================

  useEffect(() => {

    document.title = 'ROY QUBIK | School Management Portal';

    loadSiteAndNotices();

    apiRequest('/api/site/visit', {
      method: 'POST'
    }).catch(() => {});

  }, []);

  // ==========================================
  // PASSWORD MANAGEMENT
  // ==========================================

  const clearPasswords = () => {

    setCurrPwd('');

    setNewPwd('');

    setConfirmPwd('');

  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {

    clearAuthToken();

    setUser(null);

    clearPasswords();

    setPage('home');

    showToast(
      'success',
      'Signed out securely.'
    );

  };

  // ==========================================
  // LOGIN
  // ==========================================

  const handleLogin = (
    loggedInUser: AuthUser
  ) => {

    clearPasswords();

    setUser(loggedInUser);

    setPage('portal');

  };

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================

  const handlePasswordUpdate = async (
    e: React.FormEvent
  ) => {

    e.preventDefault();

    if (!user || busy) return;

    if (
      newPwd.length < 8 ||
      newPwd.length > 128 ||
      newPwd === currPwd ||
      newPwd !== confirmPwd
    ) {

      showToast(
        'error',
        'Use a different password of 8–128 characters and confirm it correctly.'
      );

      return;

    }

    setBusy(true);

    try {

      const res = await apiRequest<{
        message: string;
      }>('/api/auth/change-password', {

        method: 'POST',

        body: JSON.stringify({

          current_password: currPwd,

          new_password: newPwd

        }),

      });

      clearPasswords();

      // Password changes invalidate old credentials.
      // Sign in again using the new password.

      clearAuthToken();

      setUser(null);

      setPage('login');

      showToast(
        'success',
        `${res.message} Please sign in again.`
      );

    } catch (err) {

      showToast(
        'error',
        (err as Error).message
      );

    } finally {

      setBusy(false);

    }

  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1B365D] focus:ring-2 focus:ring-blue-100';

  // ==========================================
  // MAIN APPLICATION
  // ==========================================

  return (

    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">

      {/* WEBSITE HEADER */}

      <SiteHeader
        site={site}
        currentPage={page}
        user={user}
        onNavigate={setPage}
        onLogout={handleLogout}
      />

      {/* MAIN CONTENT */}

      <main className="flex-1">

        {/* HOME PAGE */}

        {page === 'home' && (

          <HomeView
            site={site}
            stats={stats}
            notices={notices}
            onNavigate={setPage}
            showToast={showToast}
          />

        )}

        {/* ABOUT SCHOOL */}

        {page === 'about' && (

          <AboutView site={site} />

        )}

        {/* ACADEMICS */}

        {page === 'academics' && (

          <AcademicsView />

        )}

        {/* PUBLIC NOTICES */}

        {page === 'notices' && (

          <NoticesPublicView
            notices={notices}
          />

        )}

        {/* ONLINE ADMISSION */}

        {page === 'admissions' && (

          <AdmissionsPage
            mode="form"
            site={site}
            showToast={showToast}
          />

        )}

        {/* ADMISSION SLIP */}

        {page === 'slip' && (

          <AdmissionsPage
            mode="slip"
            site={site}
            showToast={showToast}
          />

        )}

        {/* PUBLIC REPORTS */}

        {page === 'reports' && (

          <ReportsDirectoryPage />

        )}

        {/* CONTACT PAGE */}

        {page === 'contact' && (

          <ContactView
            site={site}
            showToast={showToast}
          />

        )}

        {/* LOGIN PAGE */}

        {(page === 'login' ||
          (page === 'portal' && !user)) && (

          <LoginPage
            onLoginSuccess={handleLogin}
            showToast={showToast}
          />

        )}

        {/* ROLE BASED PORTAL */}

        {page === 'portal' && user && (

          user.force_password_change ? (

            <div className="no-print mx-auto my-10 max-w-lg rounded-2xl border border-amber-300 bg-white p-7 shadow-lg">

              <div className="mb-5 rounded-xl bg-[#1B365D] p-5 text-white">

                <h1 className="text-2xl font-bold">
                  ROY QUBIK
                </h1>

                <p className="mt-1 text-sm text-blue-100">
                  Account Security
                </p>

              </div>

              <h2 className="text-xl font-bold text-[#1B365D]">

                Update Temporary Password

              </h2>

              <p className="my-3 text-sm text-slate-600">

                Change your temporary password before
                accessing your dashboard.

              </p>

              <form
                onSubmit={handlePasswordUpdate}
                className="space-y-4"
              >

                <label className="block text-sm font-medium">

                  Current Password

                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    value={currPwd}
                    onChange={e =>
                      setCurrPwd(e.target.value)
                    }
                    className={inputClass}
                  />

                </label>

                <label className="block text-sm font-medium">

                  New Password

                  <input
                    required
                    minLength={8}
                    maxLength={128}
                    type="password"
                    autoComplete="new-password"
                    value={newPwd}
                    onChange={e =>
                      setNewPwd(e.target.value)
                    }
                    className={inputClass}
                  />

                </label>

                <label className="block text-sm font-medium">

                  Confirm New Password

                  <input
                    required
                    minLength={8}
                    maxLength={128}
                    type="password"
                    autoComplete="new-password"
                    value={confirmPwd}
                    onChange={e =>
                      setConfirmPwd(e.target.value)
                    }
                    className={inputClass}
                  />

                </label>

                <div className="flex flex-wrap gap-3">

                  <button
                    disabled={busy}
                    type="submit"
                    className="rounded-lg bg-[#1B365D] px-5 py-2.5 font-semibold text-white hover:bg-[#122746] disabled:opacity-50"
                  >

                    {busy
                      ? 'Updating...'
                      : 'Update Password'}

                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border px-5 py-2.5"
                  >

                    Sign Out

                  </button>

                </div>

              </form>

            </div>

          ) : (

            <React.Fragment key={user.id}>

              {/* ADMIN DASHBOARD */}

              {user.role === 'admin' && (

                <AdminDashboard
                  site={site}
                  onSiteUpdated={loadSiteAndNotices}
                  showToast={showToast}
                />

              )}

              {/* PRINCIPAL DASHBOARD */}

              {user.role === 'principal' && (

                <PrincipalDashboard
                  site={site}
                  onNoticesChanged={loadSiteAndNotices}
                  showToast={showToast}
                />

              )}

              {/* CHAIRMAN DASHBOARD */}

              {user.role === 'chairman' && (

                <ChairmanDashboard
                  onNoticesChanged={loadSiteAndNotices}
                  showToast={showToast}
                />

              )}

              {/* EXAM CONTROLLER DASHBOARD */}

              {user.role === 'exam_controller' && (

                <ExamControllerDashboard
                  showToast={showToast}
                />

              )}

              {/* TEACHER DASHBOARD */}

              {user.role === 'teacher' && (

                <TeacherDashboard
                  showToast={showToast}
                />

              )}

              {/* STUDENT DASHBOARD */}

              {user.role === 'student' && (

                <StudentDashboard
                  showToast={showToast}
                />

              )}

            </React.Fragment>

          )

        )}

      </main>

      {/* WEBSITE FOOTER */}

      {/* ================= WEBSITE FOOTER ================= */}

<footer className="no-print relative bg-[#102833] text-[#a7bdc8]">

  {/* Multicolour top border */}

  <div
    className="h-[5px]"
    style={{
      background:
        'linear-gradient(90deg, #e43b32, #f49b52, #e8bc85, #19a4bd)'
    }}
  />

  <div className="mx-auto max-w-7xl px-6 py-14 lg:py-20">

    <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">

      {/* COLUMN 1: SCHOOL INFORMATION */}

      <div>

        <div className="flex items-center gap-3">

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-amber-400 bg-[#193b4d] text-xl font-bold text-white">

            RQ

          </div>

          <div>

            <h2 className="text-xl font-extrabold leading-tight text-white">

              ROY QUBIK

            </h2>

            <p className="mt-1 text-sm italic text-[#e9ba91]">

              Learn • Grow • Lead

            </p>

          </div>

        </div>

        <p className="mt-6 text-[15px] leading-7">

          {site?.footer_about ||
            'Empowering students through quality education, innovation, digital learning and academic excellence.'}

        </p>

        {/* SOCIAL MEDIA */}

        <div className="mt-6 flex flex-wrap gap-3">

          <a
            href="https://www.instagram.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#203c48] text-white transition hover:bg-[#e1306c]"
          >

            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >

              <rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="5"
              />

              <circle cx="12" cy="12" r="4" />

              <circle
                cx="17.5"
                cy="6.5"
                r="1"
                fill="currentColor"
              />

            </svg>

          </a>

          <a
            href="https://www.facebook.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#203c48] text-xl font-bold text-white transition hover:bg-[#1877f2]"
          >

            f

          </a>

          <button
            type="button"
            aria-label="Contact school"
            onClick={() => {
              setPage('contact');
              window.scrollTo({
                top: 0,
                behavior: 'smooth'
              });
            }}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#203c48] text-white transition hover:bg-[#25a366]"
          >

            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="currentColor"
            >

              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.4A10 10 0 1 0 12 2Z"/>

            </svg>

          </button>

          <a
            href="https://www.youtube.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="YouTube"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#203c48] text-white transition hover:bg-red-600"
          >

            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="currentColor"
            >

              <rect
                x="2"
                y="5"
                width="20"
                height="14"
                rx="4"
              />

              <path
                d="M10 9L16 12L10 15Z"
                fill="#102833"
              />

            </svg>

          </a>

        </div>

      </div>

      {/* COLUMN 2: EXPLORE */}

      <div>

        <h3 className="mb-5 text-lg font-bold text-white">

          Explore

        </h3>

        <ul className="space-y-4 text-[15px]">

          {([

            {
              page: 'home',
              label: 'Home'
            },

            {
              page: 'about',
              label: 'About us'
            },

            {
              page: 'academics',
              label: 'Academics & facilities'
            },

            {
              page: 'admissions',
              label: 'Admissions & fees'
            },

            {
              page: 'slip',
              label: 'Admission slip'
            },

            {
              page: 'notices',
              label: 'School notices'
            },

            {
              page: 'reports',
              label: 'Public reports'
            },

            {
              page: 'contact',
              label: 'Contact'
            }

          ] as {
            page: AppPage;
            label: string;
          }[]).map(link => (

            <li key={link.page}>

              <button
                type="button"
                onClick={() => {

                  setPage(link.page);

                  window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                  });

                }}
                className="text-left transition duration-200 hover:translate-x-1 hover:text-white"
              >

                {link.label}

              </button>

            </li>

          ))}

        </ul>

      </div>

      {/* COLUMN 3: PORTALS */}

      <div>

        <h3 className="mb-5 text-lg font-bold text-white">

          Portals

        </h3>

        <ul className="space-y-4 text-[15px]">

          {[

            'Parent & student login',

            'Teacher login',

            'Principal login',

            'Chairman login',

            'Exam Controller login',

            'Admin login'

          ].map(label => (

            <li key={label}>

              <button
                type="button"
                onClick={() => {

                  setPage(user ? 'portal' : 'login');

                  window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                  });

                }}
                className="text-left transition duration-200 hover:translate-x-1 hover:text-white"
              >

                {label}

              </button>

            </li>

          ))}

        </ul>

        <div className="mt-6 rounded-lg border border-white/10 bg-white/5 p-4">

          <p className="text-sm leading-6 text-[#8faab7]">

            📱 Access the ROY QUBIK digital school
            management portal from your computer,
            tablet or mobile phone.

          </p>

        </div>

      </div>

      {/* COLUMN 4: VISIT AND CONTACT */}

      <div>

        <h3 className="mb-5 text-lg font-bold text-white">

          Visit &amp; contact

        </h3>

        <div className="space-y-5 text-[15px] leading-6">

          {/* ADDRESS */}

          <div className="flex items-start gap-3">

            <span className="text-lg">

              📍

            </span>

            <span>

              {site?.footer_address ||
                site?.address ||
                'School address not configured'}

            </span>

          </div>

          {/* PHONE */}

          <div className="flex items-start gap-3">

            <span className="text-lg">

              📞

            </span>

            <div>

              {site?.footer_phone || site?.phone ? (

                <a
                  href={`tel:${site?.footer_phone || site?.phone}`}
                  className="hover:text-white"
                >

                  {site?.footer_phone || site?.phone}

                </a>

              ) : (

                <span>Contact number not configured</span>

              )}

            </div>

          </div>

          {/* EMAIL */}

          <div className="flex items-start gap-3">

            <span className="text-lg">

              ✉️

            </span>

            <div className="min-w-0 break-all">

              {site?.footer_email || site?.email ? (

                <a
                  href={`mailto:${site?.footer_email || site?.email}`}
                  className="hover:text-white"
                >

                  {site?.footer_email || site?.email}

                </a>

              ) : (

                <span>Email not configured</span>

              )}

            </div>

          </div>

          {/* OFFICE HOURS */}

          <div className="flex items-start gap-3">

            <span className="text-lg">

              🕘

            </span>

            <div>

              <p className="mb-1 font-semibold text-white">

                Office Hours

              </p>

              <p>

                Monday – Friday:

              </p>

              <p>

                8:00 AM – 4:00 PM

              </p>

              <p className="mt-2">

                Saturday: 8:00 AM – 1:00 PM

              </p>

              <p className="mt-2">

                Sunday: Closed

              </p>

            </div>

          </div>

        </div>

      </div>

    </div>

  </div>

  {/* COPYRIGHT SECTION */}

  <div className="border-t border-white/10 bg-[#0c202a]">

    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-5 text-center text-xs sm:flex-row sm:text-left">

      <p>

        © {new Date().getFullYear()} ROY QUBIK.
        All rights reserved.

      </p>

      <p>

        Designed &amp; Developed by{' '}

        <span className="font-semibold text-white">

          ROY QUBIK

        </span>

      </p>

    </div>

  </div>

</footer>
      {/* TOAST NOTIFICATION */}

      <ToastBanner
        toast={toast}
        onDismiss={() => setToast(null)}
      />

    </div>

  );

}

export default App;