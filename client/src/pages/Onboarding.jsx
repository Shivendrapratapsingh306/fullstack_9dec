import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, CheckCircle2, AlertTriangle, ArrowRight, ArrowLeft, Shield } from 'lucide-react';
import {
  apiRequest,
  ROLES,
  AVAILABILITY_OPTIONS,
  INTEREST_OPTIONS,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SkillPicker from '../components/SkillPicker';
import Avatar from '../components/Avatar';

const STEPS = ['Basics & Photo', 'Skills & Roles', 'Schedule & Goals', 'Links & Review'];

export default function Onboarding() {
  const { user, setUser, refreshMe } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [allSkills, setAllSkills] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    headline: '',
    whatToBuild: '',
    photoUrl: '',
    skills: [],
    roles: [],
    interests: [],
    availability: [],
    modePreference: 'ANY',
    experienceLevel: 2,
    college: '',
    city: '',
    links: { github: '', linkedin: '', portfolio: '' },
  });

  useEffect(() => {
    apiRequest('/skills?limit=100')
      .then((d) => setAllSkills(d.items || []))
      .catch(() => {});
    apiRequest('/profile/me')
      .then((me) => {
        setForm({
          name: me.name || '',
          headline: me.headline || '',
          whatToBuild: me.whatToBuild || '',
          photoUrl: me.photoUrl || '',
          skills: (me.skills || []).map((s) => ({
            skillId: String(s.skillId),
            name: s.name,
            level: s.level,
          })),
          roles: me.roles || [],
          interests: me.interests || [],
          availability: me.availability || [],
          modePreference: me.modePreference || 'ANY',
          experienceLevel: me.experienceLevel || 2,
          college: me.college || '',
          city: me.city || '',
          links: {
            github: me.links?.github || '',
            linkedin: me.links?.linkedin || '',
            portfolio: me.links?.portfolio || '',
          },
        });
      })
      .catch(() => {});
  }, []);

  // Client-side completeness preview matching server formula
  const completeness = useMemo(() => {
    let score = 0;
    if (form.headline.trim().length >= 5) score += 15;
    if (form.skills.length >= 2) score += 20;
    else if (form.skills.length === 1) score += 10;
    if (form.roles.length >= 1) score += 15;
    if (form.interests.length >= 1) score += 10;
    if (form.availability.length >= 1) score += 15;
    if (form.college.trim() || form.city.trim()) score += 10;
    if (form.whatToBuild.trim().length >= 10) score += 10;
    if (form.links.github || form.links.linkedin || form.links.portfolio || form.photoUrl) score += 5;
    return Math.min(100, score);
  }, [form]);

  const toggleItem = (key, val, max = 99) => {
    setForm((prev) => {
      const exists = prev[key].includes(val);
      if (exists) return { ...prev, [key]: prev[key].filter((x) => x !== val) };
      if (prev[key].length >= max) {
        showToast(`Select up to ${max} items.`, 'info');
        return prev;
      }
      return { ...prev, [key]: [...prev[key], val] };
    });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const data = await apiRequest('/profile/me/photo', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, photoUrl: data.photoUrl }));
      showToast('Photo uploaded & EXIF metadata stripped!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (goToEvents = false) => {
    setSaving(true);
    try {
      const updated = await apiRequest('/profile/me', {
        method: 'PUT',
        body: form,
      });
      setUser(updated);
      await refreshMe();
      showToast(`Profile saved (${updated.completeness}% complete)!`, 'success');
      if (goToEvents) navigate('/events');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Completeness Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div>
            <h1 className="font-display text-xl font-extrabold text-slate-900">
              Builder Profile Wizard
            </h1>
            <p className="text-xs text-slate-500">
              Profiles at 60%+ unlock teammate swiping &amp; match ranking.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {completeness >= 60 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ready to Swipe ({completeness}%)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
                <AlertTriangle className="w-3.5 h-3.5" />
                {completeness}% — Need {60 - completeness}% more to swipe
              </span>
            )}
          </div>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              completeness >= 60 ? 'bg-emerald-500' : 'bg-coral-500'
            }`}
            style={{ width: `${completeness}%` }}
          />
        </div>

        {/* Step Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border text-left transition ${
                step === idx
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Form Area */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
          {step === 0 && (
            <>
              <div className="flex items-center gap-4">
                <Avatar name={form.name || user?.name} photoUrl={form.photoUrl} size="xl" />
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold text-xs cursor-pointer hover:bg-indigo-100 border border-indigo-200">
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Uploading...' : 'Upload Avatar Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Optional (initials avatar shown if blank). EXIF GPS location is automatically stripped.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Display Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  One-Line Headline (+15%)
                </label>
                <input
                  type="text"
                  value={form.headline}
                  onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  placeholder="e.g. React + Tailwind dev building sleek AI apps"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    College / Organization (+10%)
                  </label>
                  <input
                    type="text"
                    value={form.college}
                    onChange={(e) => setForm({ ...form, college: e.target.value })}
                    placeholder="GLA University"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Mathura"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Roles You Can Play (+15%, max 5)
                </label>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleItem('roles', r, 5)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        form.roles.includes(r)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Skills &amp; Proficiency 1–5 (+20% for 2+)
                </label>
                <SkillPicker
                  allSkills={allSkills}
                  selected={form.skills}
                  onChange={(skills) => setForm((prev) => ({ ...prev, skills }))}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Hackathon Availability Grid (+15%)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {AVAILABILITY_OPTIONS.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleItem('availability', slot.id, 4)}
                      className={`p-3 rounded-xl text-xs font-bold border text-left transition ${
                        form.availability.includes(slot.id)
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Themes &amp; Interests (+10%)
                </label>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((int) => (
                    <button
                      key={int}
                      type="button"
                      onClick={() => toggleItem('interests', int, 8)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        form.interests.includes(int)
                          ? 'bg-coral-500 text-white border-coral-500'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-coral-300'
                      }`}
                    >
                      {int}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Experience Level (1–4)
                  </label>
                  <select
                    value={form.experienceLevel}
                    onChange={(e) => setForm({ ...form, experienceLevel: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                  >
                    <option value={1}>1 — First-timer / Explorer</option>
                    <option value={2}>2 — 1–3 Hackathons</option>
                    <option value={3}>3 — Seasoned Builder</option>
                    <option value={4}>4 — Hackathon Veteran / Winner</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preferred Mode
                  </label>
                  <select
                    value={form.modePreference}
                    onChange={(e) => setForm({ ...form, modePreference: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
                  >
                    <option value="ANY">Any (In-Person or Remote)</option>
                    <option value="IN_PERSON">In-Person Preferred</option>
                    <option value="REMOTE">Remote Preferred</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  What I Want To Build (+10%)
                </label>
                <textarea
                  rows={3}
                  value={form.whatToBuild}
                  onChange={(e) => setForm({ ...form, whatToBuild: e.target.value })}
                  placeholder="Describe the hackathon idea or tech stack you're excited to ship..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
                <Shield className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  Privacy guarantee: your GitHub, LinkedIn, and Portfolio links stay hidden until a mutual match occurs.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GitHub URL</label>
                <input
                  type="url"
                  value={form.links.github}
                  onChange={(e) =>
                    setForm({ ...form, links: { ...form.links, github: e.target.value } })
                  }
                  placeholder="https://github.com/username"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">LinkedIn URL</label>
                <input
                  type="url"
                  value={form.links.linkedin}
                  onChange={(e) =>
                    setForm({ ...form, links: { ...form.links, linkedin: e.target.value } })
                  }
                  placeholder="https://linkedin.com/in/username"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Portfolio URL</label>
                <input
                  type="url"
                  value={form.links.portfolio}
                  onChange={(e) =>
                    setForm({ ...form, links: { ...form.links, portfolio: e.target.value } })
                  }
                  placeholder="https://your-site.dev"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Progress'}
              </button>
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="px-4 py-2 rounded-xl bg-coral-500 text-white text-xs font-bold hover:bg-coral-600 flex items-center gap-1"
                >
                  Next <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 flex items-center gap-1"
                >
                  Save &amp; Pick Hackathon <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Card Preview */}
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Live Deck Card Preview
          </p>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-hidden">
            <div className="bg-gradient-to-br from-coral-500 via-rose-500 to-indigo-600 p-6 text-white flex items-center gap-4">
              <Avatar name={form.name || user?.name} photoUrl={form.photoUrl} size="lg" className="ring-2 ring-white/80" />
              <div>
                <h3 className="font-display font-extrabold text-xl">{form.name || user?.name || 'Your Name'}</h3>
                <p className="text-xs text-white/90 mt-0.5">
                  {form.headline || 'Add a crisp headline to attract teammates'}
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {form.roles.length === 0 ? (
                  <span className="text-xs text-slate-400">No roles selected yet</span>
                ) : (
                  form.roles.map((r) => (
                    <span key={r} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700">
                      {r}
                    </span>
                  ))
                )}
              </div>

              <div className="space-y-1.5">
                {form.skills.slice(0, 4).map((s) => (
                  <div key={s.skillId} className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 w-24 truncate">{s.name}</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${(s.level / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">{s.level}/5</span>
                  </div>
                ))}
              </div>

              {form.whatToBuild && (
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  &ldquo;{form.whatToBuild}&rdquo;
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {form.interests.map((int) => (
                  <span key={int} className="px-2.5 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">
                    {int}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
