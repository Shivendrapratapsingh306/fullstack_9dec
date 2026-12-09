import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users, Mail, Check, X, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/EmptyState';
import { ListSkeleton } from '../components/Skeletons';

export default function TeamsHub() {
  const { setPendingInvites } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [teams, setTeams] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/teams/mine');
      setTeams(data.teams || []);
      setInvites(data.invites || []);
      setPendingInvites((data.invites || []).length);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRespond = async (inviteId, action) => {
    try {
      const res = await apiRequest(`/invites/${inviteId}/respond`, {
        method: 'POST',
        body: { action },
      });
      showToast(action === 'ACCEPT' ? 'Joined team!' : 'Invite declined.', 'success');
      if (action === 'ACCEPT' && res.team?._id) {
        navigate(`/teams/${res.team._id}`);
      } else {
        load();
      }
    } catch (err) {
      showToast(err.message, 'error');
      load();
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <ListSkeleton rows={3} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
          My Teams &amp; Invites
        </h1>
        <p className="text-sm text-slate-500">
          Manage your hackathon squads and respond to pending team invitations.
        </p>
      </div>

      {/* Pending Invites */}
      {invites.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-bold text-sm uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            <Mail className="w-4 h-4" /> Pending Invites ({invites.length})
          </h2>
          {invites.map((inv) => (
            <div
              key={inv._id}
              className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {inv.teamId?.name} ·{' '}
                  <span className="text-indigo-700 text-xs">{inv.role}</span>
                </p>
                <p className="text-xs text-slate-600">
                  Invited by {inv.invitedBy?.name} for {inv.eventId?.name} · Expires{' '}
                  {new Date(inv.expiresAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleRespond(inv._id, 'ACCEPT')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> Accept
                </button>
                <button
                  onClick={() => handleRespond(inv._id, 'DECLINE')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* My Teams */}
      {teams.length === 0 ? (
        <EmptyState
          icon={Users}
          title="You are not in a team yet"
          description="Join a hackathon space, match with teammates, and form a squad or request to join an open team."
          action={
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold"
            >
              Browse Hackathons <ArrowRight className="w-4 h-4" />
            </Link>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {teams.map((t) => (
            <Link
              key={t._id}
              to={`/teams/${t._id}`}
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 shadow-xs transition"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display font-extrabold text-lg text-slate-900">{t.name}</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                  {t.status} · {t.members.length}/{t.maxSize}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-3">{t.eventId?.name}</p>
              <div className="flex flex-wrap gap-1.5">
                {t.members.map((m) => (
                  <span
                    key={m.userId._id}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                  >
                    {m.userId.name} ({m.role})
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
