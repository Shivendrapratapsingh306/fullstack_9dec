import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Lock,
  Github,
  Linkedin,
  Globe,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { apiRequest, AVAILABILITY_OPTIONS } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ReportBlockModal from '../components/ReportBlockModal';

const AVAIL_MAP = Object.fromEntries(AVAILABILITY_OPTIONS.map((a) => [a.id, a.label]));

export default function PublicProfile() {
  const { username } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/users/${username}`)
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }
  if (!data) return null;

  const { profile, isSelf, isMatched } = data;
  const linksVisible = isSelf || isMatched;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-coral-500 p-8 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} photoUrl={profile.photoUrl} size="xl" className="ring-4 ring-white/80" />
            <div>
              <h1 className="font-display text-2xl font-extrabold">{profile.name}</h1>
              <p className="text-sm text-white/90">@{profile.username}</p>
              {(profile.college || profile.city) && (
                <p className="text-xs text-white/80 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {[profile.college, profile.city].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {user && !isSelf && user.role === 'BUILDER' && (
            <button
              onClick={() => setReportOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5"
            >
              <ShieldAlert className="w-4 h-4" /> Report / Block
            </button>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-base font-semibold text-slate-900">{profile.headline}</p>
            {profile.whatToBuild && (
              <p className="text-sm text-slate-600 mt-2 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <Sparkles className="w-4 h-4 text-indigo-600 inline mr-1.5" />
                {profile.whatToBuild}
              </p>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Roles
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(profile.roles || []).map((r) => (
                  <span key={r} className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold">
                    {r}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Availability
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(profile.availability || []).map((a) => (
                  <span key={a} className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold">
                    {AVAIL_MAP[a] || a}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Skills
            </h2>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {(profile.skills || []).map((sk) => (
                <div key={sk.name} className="flex items-center gap-3 bg-slate-50 px-3.5 py-2.5 rounded-xl">
                  <span className="text-xs font-bold text-slate-800 w-28 truncate">{sk.name}</span>
                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-coral-500 rounded-full"
                      style={{ width: `${(sk.level / 5) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-500">{sk.level}/5</span>
                </div>
              ))}
            </div>
          </div>

          {/* Privacy-Gated Contact Links */}
          <div className="pt-4 border-t border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Contact &amp; Portfolio Links
            </h2>
            {!linksVisible ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-xs text-slate-600">
                <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  GitHub, LinkedIn, and Portfolio links are hidden until you mutually match with {profile.name}.
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {profile.links?.github && (
                  <a
                    href={profile.links.github}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Github className="w-4 h-4" /> GitHub
                  </a>
                )}
                {profile.links?.linkedin && (
                  <a
                    href={profile.links.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Linkedin className="w-4 h-4" /> LinkedIn
                  </a>
                )}
                {profile.links?.portfolio && (
                  <a
                    href={profile.links.portfolio}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-coral-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Globe className="w-4 h-4" /> Portfolio
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReportBlockModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetUser={profile}
        onBlocked={() => navigate('/events')}
      />
    </div>
  );
}
