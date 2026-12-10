import React, { useState } from 'react';
import { CalendarClock, Plus, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { SiteDateRule, SiteSettings } from '../../types';

export const AdminSiteEditor: React.FC<{
  site: SiteSettings;
  onSaved: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
}> = ({ site, onSaved, showToast }) => {
  const [form, setForm] = useState<SiteSettings>({ ...site });
  const [rules, setRules] = useState<SiteDateRule[]>(site.schedules || []);
  const [saving, setSaving] = useState(false);

  const [newRule, setNewRule] = useState<SiteDateRule>({
    id: '',
    name: '',
    start_date: '',
    end_date: '',
    hero_badge: '',
    hero_title: '',
    hero_subtitle: '',
    hero_bg: '',
    announcement: '',
  });

  const handleAddRule = () => {
    if (!newRule.name || !newRule.start_date || !newRule.end_date) {
      showToast('error', 'Rule name, start date, and end date are required.');
      return;
    }
    setRules([...rules, { ...newRule, id: `rule_${Date.now()}` }]);
    setNewRule({
      id: '',
      name: '',
      start_date: '',
      end_date: '',
      hero_badge: '',
      hero_title: '',
      hero_subtitle: '',
      hero_bg: '',
      announcement: '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/site-settings', {
        method: 'PUT',
        body: JSON.stringify({ ...form, schedules: rules }),
      });
      showToast('success', res.message);
      onSaved();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1B365D]">Site Layout, Branding &amp; Date-Based Theme Editor</h2>
          <p className="text-xs text-slate-500">
            Customize school identity, public hero section, announcement strip, footer details, and festival/event date overrides.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#122542] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving...' : 'Publish Changes'}</span>
        </button>
      </div>

      {/* Header & Contact Identity */}
      <div>
        <h3 className="mb-3 text-sm font-bold text-[#1B365D]">1. Header &amp; Institutional Identity</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">School Name</label>
            <input value={form.school_name} onChange={(e) => setForm({ ...form, school_name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Affiliation Badge</label>
            <input value={form.affiliation_badge} onChange={(e) => setForm({ ...form, affiliation_badge: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Academic Session</label>
            <input value={form.session_year} onChange={(e) => setForm({ ...form, session_year: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Campus Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
      </div>

      {/* Hero & Announcement */}
      <div className="border-t border-slate-200 pt-4">
        <h3 className="mb-3 text-sm font-bold text-[#1B365D]">2. Public Home Hero &amp; Announcement Banner</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Hero Badge</label>
            <input value={form.hero_badge} onChange={(e) => setForm({ ...form, hero_badge: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Hero Title</label>
            <input value={form.hero_title} onChange={(e) => setForm({ ...form, hero_title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Hero Subtitle</label>
            <textarea rows={2} value={form.hero_subtitle} onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Top Announcement Strip</label>
            <input value={form.announcement} onChange={(e) => setForm({ ...form, announcement: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
      </div>

      {/* Scheduled Date Rules */}
      <div className="border-t border-slate-200 pt-4">
        <div className="mb-3 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#E87722]" />
          <h3 className="text-sm font-bold text-[#1B365D]">3. Date-Based Automatic Hero &amp; Announcement Schedules</h3>
        </div>
        <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
          <input placeholder="Event Name (e.g. Annual Sports Day)" value={newRule.name} onChange={(e) => setNewRule({ ...newRule, name: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
          <input type="date" value={newRule.start_date} onChange={(e) => setNewRule({ ...newRule, start_date: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
          <input type="date" value={newRule.end_date} onChange={(e) => setNewRule({ ...newRule, end_date: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
          <button type="button" onClick={handleAddRule} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#E87722] px-3 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" />
            <span>Add Date Rule</span>
          </button>
          <input placeholder="Override Hero Title" value={newRule.hero_title} onChange={(e) => setNewRule({ ...newRule, hero_title: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2" />
          <input placeholder="Override Announcement Banner" value={newRule.announcement} onChange={(e) => setNewRule({ ...newRule, announcement: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2" />
        </div>
        {rules.length > 0 && (
          <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 text-xs">
            {rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-4 py-2.5">
                <div>
                  <span className="font-bold text-[#1B365D]">{r.name}</span>{' '}
                  <span className="tabular-nums text-slate-500">({r.start_date} to {r.end_date})</span>
                  {r.hero_title && <span className="ml-2 text-slate-700">· Title: {r.hero_title}</span>}
                </div>
                <button type="button" onClick={() => setRules(rules.filter((x) => x.id !== r.id))} className="text-rose-600 hover:text-rose-800">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200 pt-4">
        <h3 className="mb-3 text-sm font-bold text-[#1B365D]">4. Footer Information</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Footer About Summary</label>
            <input value={form.footer_about} onChange={(e) => setForm({ ...form, footer_about: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Copyright Line</label>
            <input value={form.footer_copyright} onChange={(e) => setForm({ ...form, footer_copyright: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
      </div>
    </form>
  );
};
