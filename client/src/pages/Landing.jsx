import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  Sparkles,
  Users,
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  Calendar,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  { label: 'Aman (Frontend Builder)', email: 'aman@demo.com', pass: 'Builder@123', badge: 'Builder' },
  { label: 'Sara (Backend + ML)', email: 'sara@demo.com', pass: 'Builder@123', badge: 'Builder' },
  { label: 'Nidhi (Designer)', email: 'nidhi@demo.com', pass: 'Builder@123', badge: 'Builder' },
  { label: 'Dr. Anjali (Organiser)', email: 'organiser@demo.com', pass: 'Organiser@123', badge: 'Organiser' },
  { label: 'Admin Moderator', email: 'admin@demo.com', pass: 'Admin@123', badge: 'Admin' },
];

export default function Landing() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [busyEmail, setBusyEmail] = useState('');

  useEffect(() => {
    apiRequest('/events?limit=4')
      .then((d) => setEvents(d.items || []))
      .catch(() => {});
  }, []);

  const handleDemoLogin = async (acc) => {
    setBusyEmail(acc.email);
    try {
      const loggedUser = await login(acc.email, acc.pass);
      showToast(`Signed in as ${loggedUser.name}`, 'success');
      if (loggedUser.role === 'ADMIN') navigate('/admin');
      else if (loggedUser.role === 'ORGANISER') navigate('/org');
      else navigate('/events');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyEmail('');
    }
  };

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-coral-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-indigo-500/25 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-6xl mx-auto px-4 py-16 sm:py-24 relative z-10 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-coral-100 mb-5">
              <Flame className="w-4 h-4 text-coral-500" />
              Swipe Right on the Teammate Your Squad Is Missing
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] mb-5">
              Turn solo builders into{' '}
              <span className="bg-gradient-to-r from-coral-500 via-rose-400 to-amber-300 bg-clip-text text-transparent">
                balanced hackathon teams
              </span>
              .
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed mb-8 max-w-xl">
              Stop guessing in noisy Discord LFT channels. TeamUp ranks builders &amp; recruiting teams using a transparent 100-point compatibility score across complementary roles, interests, and schedule overlap.
            </p>
            <div className="flex flex-wrap gap-3">
              {user ? (
                <Link
                  to={user.role === 'ADMIN' ? '/admin' : user.role === 'ORGANISER' ? '/org' : '/events'}
                  className="px-6 py-3.5 rounded-2xl bg-coral-500 hover:bg-coral-600 font-bold text-white shadow-lg flex items-center gap-2 transition"
                >
                  Open Dashboard <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="px-6 py-3.5 rounded-2xl bg-coral-500 hover:bg-coral-600 font-bold text-white shadow-lg flex items-center gap-2 transition"
                  >
                    Create Builder Profile <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/events"
                    className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-white transition"
                  >
                    Browse Hackathons
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Preview Explanation Card + Instant Demo Access */}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                1-Click Demo Login (150 Seeded Builders)
              </span>
            </div>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => handleDemoLogin(acc)}
                  disabled={busyEmail === acc.email}
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-left transition"
                >
                  <div>
                    <p className="text-sm font-bold text-white">{acc.label}</p>
                    <p className="text-[11px] text-slate-300">{acc.email}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/40 text-indigo-100 border border-indigo-400/30">
                    {busyEmail === acc.email ? 'Signing in...' : acc.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How Compatibility Works */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Explainable Matching, Real-Time Team Formation
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mt-2">
            Every card explains exactly why you fit together before you swipe.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Sparkles,
              title: '40% Role Complementarity',
              desc: 'Frontend + Backend + Design + ML instead of 4 frontend devs in one room.',
              color: 'bg-coral-50 text-coral-600',
            },
            {
              icon: MessageSquare,
              title: 'Instant Mutual Match & Chat',
              desc: 'Mutual right-swipes create exactly one match and unlock real-time Socket.io chat & links.',
              color: 'bg-indigo-50 text-indigo-600',
            },
            {
              icon: Users,
              title: 'Atomic Teams & Recruiting',
              desc: 'Turn matches into size-capped teams and recruit open roles straight from the deck.',
              color: 'bg-emerald-50 text-emerald-600',
            },
            {
              icon: ShieldCheck,
              title: 'Privacy & Safety First',
              desc: 'GitHub/LinkedIn hidden until match. EXIF stripped from photos. 1-tap report & block.',
              color: 'bg-amber-50 text-amber-600',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition"
            >
              <div className={`w-11 h-11 rounded-xl ${item.color} flex items-center justify-center mb-4`}>
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 mb-1.5">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Hackathons */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Live Hackathon Spaces
          </h2>
          <Link to="/events" className="text-sm font-bold text-indigo-600 hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {events.map((ev) => (
            <Link
              key={ev._id}
              to={`/events/${ev._id}`}
              className="bg-white rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                    {ev.mode}
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Teams {ev.teamMin}–{ev.teamMax}
                  </span>
                </div>
                <h3 className="font-display text-lg font-extrabold text-slate-900 mb-1">
                  {ev.name}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2 mb-4">{ev.description}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {(ev.themes || []).map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                      {t}
                    </span>
                  ))}
                </div>
                <span className="font-bold text-coral-600">
                  {ev.participantCount} builders · {ev.teamCount} teams
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
