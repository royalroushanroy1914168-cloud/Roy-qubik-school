import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Users,
  Send,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AppPage, NoticeItem, PublicStats, SchoolClass, SiteSettings, SubjectItem } from '../types';

interface PublicPagesProps {
  site: SiteSettings | null;
  stats: PublicStats | null;
  notices: NoticeItem[];
  onNavigate: (page: AppPage) => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}

export const HomeView: React.FC<PublicPagesProps> = ({ site, stats, notices, onNavigate }) => {
  const heroBg = site?.hero_bg || '/src/assets/images/school_campus_hero_1796797342517.jpg';
  const aboutImg = site?.about_image_url || '/src/assets/images/school_classroom_learning_1796797342489.jpg';

  return (
    <div>
      {/* Announcement Strip */}
      {site?.announcement && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-950 sm:text-sm">
          {site.announcement}
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#1B365D] text-white">
        <img
          src={heroBg}
          alt={site?.school_name || 'School Campus'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              {site?.hero_badge || 'Admissions Open 2026–27'} · {site?.session_year || 'Academic Session 2026–2027'}
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {site?.hero_title || 'Empowering Young Minds for Tomorrow'}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {site?.hero_subtitle ||
                'An integrated learning ecosystem blending rigorous CBSE academics, modern laboratories, and transparent digital governance.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('admissions')}
                className="inline-flex whitespace-nowrap items-center gap-2 rounded-lg bg-[#E87722] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#cb6315]"
              >
                <span>Apply for Admission</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="inline-flex whitespace-nowrap items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <span>Role Portal Login</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('slip')}
                className="inline-flex whitespace-nowrap items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-slate-200 hover:text-white"
              >
                <span>Print Admission Slip</span>
              </button>
            </div>
          </div>

          {/* Right Live Stats Card */}
          <div className="lg:col-span-4">
            <div className="rounded-xl border border-white/15 bg-slate-950/65 p-6 backdrop-blur-md">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Institutional Snapshot
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="tabular-nums text-2xl font-bold text-white">{stats?.total_students ?? 0}</div>
                  <div className="mt-0.5 text-xs text-slate-300">Active Students</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="tabular-nums text-2xl font-bold text-white">{stats?.total_teachers ?? 0}</div>
                  <div className="mt-0.5 text-xs text-slate-300">Faculty Members</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="tabular-nums text-2xl font-bold text-white">{stats?.total_classes ?? 15}</div>
                  <div className="mt-0.5 text-xs text-slate-300">Academic Classes</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="tabular-nums text-2xl font-bold text-white">{stats?.total_notices ?? 0}</div>
                  <div className="mt-0.5 text-xs text-slate-300">Published Notices</div>
                </div>
              </div>
              <div className="mt-4 border-t border-white/10 pt-3 text-xs text-slate-300">
                Portal Visits: <span className="tabular-nums font-semibold text-white">{stats?.visitor_count ?? 0}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About & Classroom Showcase */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <img
              src={aboutImg}
              alt="Classroom learning"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full rounded-xl border border-slate-200 object-cover shadow-sm"
            />
          </div>
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E87722]">
              {site?.about_heading || 'About ROY QUBIK SCHOOL'}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1B365D] sm:text-3xl">
              {site?.about_subheading || 'A Legacy of Academic Distinction & Holistic Development'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {site?.about_para1}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {site?.about_para2}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('academics')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#1B365D] hover:bg-slate-50"
              >
                <BookOpen className="h-4 w-4" />
                <span>Explore Curriculum</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <span>Read School Profile</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Notices & Quick Portal Links */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#1B365D]">Official Notice Board</h2>
              <button
                type="button"
                onClick={() => onNavigate('notices')}
                className="text-sm font-semibold text-[#E87722] hover:underline"
              >
                View All Notices
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/50">
              {notices.slice(0, 5).map((n) => (
                <div key={n.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="tabular-nums font-medium text-slate-700">{n.notice_date}</span>
                    <span>·</span>
                    <span>{n.created_by}</span>
                    {n.is_important ? (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#E87722]">Important</span>
                      </>
                    ) : null}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">{n.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.description}</p>
                </div>
              ))}
              {notices.length === 0 && (
                <div className="p-6 text-sm text-slate-500">No notices published yet.</div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <h2 className="text-xl font-bold text-[#1B365D]">Quick Portal Directory</h2>
            <div className="mt-4 grid gap-3">
              {[
                {
                  title: 'Online Student Admission',
                  desc: 'Submit new applications for Nursery to Class XII with document upload.',
                  page: 'admissions' as AppPage,
                  icon: GraduationCap,
                },
                {
                  title: 'Admission Reference Slip',
                  desc: 'Track status or print your official admission slip by reference number.',
                  page: 'slip' as AppPage,
                  icon: FileText,
                },
                {
                  title: 'Live Reports & Verification',
                  desc: 'Verify admission numbers and inspect live enrollment & fee metrics.',
                  page: 'reports' as AppPage,
                  icon: Users,
                },
                {
                  title: 'Contact & Parent Enquiry',
                  desc: 'Reach the admissions desk, principal office, or helpline.',
                  page: 'contact' as AppPage,
                  icon: Mail,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => onNavigate(card.page)}
                    className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-[#1B365D]/40 hover:bg-slate-50"
                  >
                    <div className="rounded-lg bg-[#1B365D]/10 p-2.5 text-[#1B365D]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{card.title}</div>
                      <div className="mt-0.5 text-xs text-slate-600">{card.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const AboutView: React.FC<{ site: SiteSettings | null }> = ({ site }) => (
  <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#E87722]">Institutional Profile</p>
      <h1 className="mt-2 text-3xl font-bold text-[#1B365D]">{site?.school_name || 'ROY QUBIK SCHOOL'}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {site?.affiliation_badge} · {site?.session_year}
      </p>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{site?.about_subheading}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{site?.about_para1}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">{site?.about_para2}</p>
          <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#1B365D]" />
              <span>{site?.address}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#1B365D]" />
              <span>{site?.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#1B365D]" />
              <span>{site?.email}</span>
            </div>
          </div>
        </div>
        <div>
          <img
            src={site?.about_image_url || '/src/assets/images/school_classroom_learning_1796797342489.jpg'}
            alt="Campus Classroom"
            referrerPolicy="no-referrer"
            className="aspect-[4/3] w-full rounded-xl border border-slate-200 object-cover"
          />
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Building2 className="mb-1 h-4 w-4 text-[#1B365D]" />
              <div className="font-semibold text-slate-900">Smart Classrooms</div>
              <div>Interactive boards &amp; STEM labs</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Calendar className="mb-1 h-4 w-4 text-[#1B365D]" />
              <div className="font-semibold text-slate-900">Digital Governance</div>
              <div>Real-time attendance &amp; exam portal</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export const AcademicsView: React.FC = () => {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);

  useEffect(() => {
    apiRequest<{ classes: SchoolClass[]; subjects: SubjectItem[] }>('/api/academics').then((res) => {
      setClasses(res.classes);
      setSubjects(res.subjects);
      if (res.classes.length > 0) setSelectedClassId(res.classes[0].id);
    });
  }, []);

  const filteredSubjects = selectedClassId
    ? subjects.filter((s) => s.class_id === selectedClassId)
    : subjects;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#1B365D]">Academic Structure &amp; Curriculum</h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse active classes and prescribed subjects across Foundation, Primary, Middle, and Senior Secondary wings.
            </p>
          </div>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            <option value={0}>All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name} (Section {c.section_name})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3">Subject Code</th>
                <th className="px-4 py-3">Subject Name</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Section</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSubjects.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="font-mono-code px-4 py-3 font-medium text-[#1B365D]">{s.subject_code}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.subject_name}</td>
                  <td className="px-4 py-3 text-slate-700">{s.class_name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.section_name}</td>
                </tr>
              ))}
              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    No subjects configured for this selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const NoticesPublicView: React.FC<{ notices: NoticeItem[] }> = ({ notices }) => (
  <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-[#1B365D]">Official Notices &amp; Circulars</h1>
      <p className="mt-1 text-sm text-slate-600">Published announcements from the Principal and Management Office.</p>

      <div className="mt-6 space-y-4">
        {notices.map((n) => (
          <article key={n.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="tabular-nums font-semibold text-slate-700">{n.notice_date}</span>
              <span>·</span>
              <span>Issued by {n.created_by}</span>
              {n.is_important ? (
                <>
                  <span>·</span>
                  <span className="font-semibold text-[#E87722]">Important Notice</span>
                </>
              ) : null}
              {n.is_emergency ? (
                <>
                  <span>·</span>
                  <span className="font-semibold text-rose-700">Urgent Alert</span>
                </>
              ) : null}
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900">{n.title}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{n.description}</p>
            {(n.pdf_path || n.image_path) && (
              <div className="mt-4 flex flex-wrap gap-3">
                {n.pdf_path && (
                  <a
                    href={n.pdf_path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1B365D] hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Download Circular PDF</span>
                  </a>
                )}
                {n.image_path && (
                  <a
                    href={n.image_path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <span>View Attachment Image</span>
                  </a>
                )}
              </div>
            )}
          </article>
        ))}
        {notices.length === 0 && <p className="text-sm text-slate-500">No published notices available.</p>}
      </div>
    </div>
  </div>
);

export const ContactView: React.FC<{
  site: SiteSettings | null;
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ site, showToast }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, message }),
      });
      showToast('success', res.message);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h1 className="text-2xl font-bold text-[#1B365D]">Contact School Office</h1>
          <p className="mt-2 text-sm text-slate-600">
            Have questions regarding admissions, transport routes, fee structures, or academic schedules? Send an enquiry directly to the Principal &amp; Admissions desk.
          </p>
          <div className="mt-6 space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1B365D]" />
              <span>{site?.address}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 shrink-0 text-[#1B365D]" />
              <span>{site?.phone}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-[#1B365D]" />
              <span>{site?.email}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Your Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Parent or Student Name"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="+91 98XXXXXXXX"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="name@example.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Enquiry Message *</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Write your question or admission enquiry..."
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#122542] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? 'Sending...' : 'Submit Enquiry'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
