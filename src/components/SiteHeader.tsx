import React from 'react';
import { LogOut, LayoutDashboard, LogIn } from 'lucide-react';
import type { AppPage, AuthUser, SiteSettings } from '../types';

interface SiteHeaderProps {
  site: SiteSettings | null;
  currentPage: AppPage;
  user: AuthUser | null;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  site,
  currentPage,
  user,
  onNavigate,
  onLogout,
}) => {
  const navItems: { id: AppPage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'academics', label: 'Academics' },
    { id: 'admissions', label: 'Admissions' },
    { id: 'notices', label: 'Notices' },
    { id: 'reports', label: 'Reports' },
  ];

  const schoolName = site?.school_name || 'Apex Academy Senior Secondary School';
  const badgeUrl = site?.school_banner_url || '/src/assets/images/school_crest_emblem_1796797341632.jpg';

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex min-w-0 items-center gap-3 text-left focus:outline-none"
        >
          <img
            src={badgeUrl}
            alt={schoolName}
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
          />
          <div className="min-w-0">
            <div className="truncate text-base font-bold tracking-tight text-[#1B365D] sm:text-lg">
              {schoolName}
            </div>
            <div className="hidden truncate text-xs text-slate-500 sm:block">
              {site?.affiliation_badge || 'CBSE Affiliated'} · {site?.session_year || 'Academic Session 2026–2027'}
            </div>
          </div>
        </button>

        {/* Center: 5 single-line nav links */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#1B365D]/10 font-semibold text-[#1B365D]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Single Primary Action */}
        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  currentPage === 'portal'
                    ? 'bg-[#122542] text-white'
                    : 'bg-[#1B365D] text-white hover:bg-[#122542]'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>My Portal</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#122542]"
            >
              <LogIn className="h-4 w-4" />
              <span>Portal Login</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-1.5 md:hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium ${
              currentPage === item.id ? 'bg-[#1B365D] text-white' : 'text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onNavigate('about')}
          className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium ${
            currentPage === 'about' ? 'bg-[#1B365D] text-white' : 'text-slate-600'
          }`}
        >
          About
        </button>
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium ${
            currentPage === 'contact' ? 'bg-[#1B365D] text-white' : 'text-slate-600'
          }`}
        >
          Contact
        </button>
      </div>
    </header>
  );
};
