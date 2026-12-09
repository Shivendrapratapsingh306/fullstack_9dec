import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Crown,
  UserPlus,
  LogOut,
  Check,
  X,
  Lock,
  Save,
} from 'lucide-react';
import { apiRequest, ROLES } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/Avatar';
import { ListSkeleton } from '../components/Skeletons';

export default function TeamDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteRole, setInviteRole] = useState('BACKEND');
  const [openRolesDraft, setOpenRolesDraft] = useState([]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/teams/${id}`);
      setData(res);
      setOpenRolesDraft(res.team.openRoles || []);
      if (res.isCaptain) {
        const m = await apiRequest('/matches?limit=50');
        setMatches(m.items || []);
      }
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/teams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    if (!socket) return undefined;
    const onTeamUpdated = (payload) => {
      if (String(payload?.teamId) === String(id)) load();
    };
    socket.on('team:updated', onTeamUpdated);
    return () => socket.off('team:updated', onTeamUpdated);
  }, [socket, id]);

  const handleSaveOpenRoles = async () => {
    try {
      await apiRequest(`/teams/${id}`, {
        method: 'PATCH',
        body: { openRoles: openRolesDraft },
      });
      showToast('Open roles updated on deck!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteUserId) return;
    try {
      await apiRequest(`/teams/${id}/invites`, {
        method: 'POST',
        body: { userId: inviteUserId, role: inviteRole },
      });
      showToast('Team invite sent!', 'success');
      setInviteUserId('');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleJoinRequestRespond = async (requestId, action) => {
    try {
      await apiRequest(`/requests/${requestId}/respond`, {
        method: 'POST',
        body: { action },
      });
      showToast(action === 'ACCEPT' ? 'Builder added to team!' : 'Request declined.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLeave = async () => {
    try {
      const res = await apiRequest(`/teams/${id}/leave`, { method: 'POST' });
      showToast(res.dissolved ? 'Team dissolved.' : 'Left team.', 'info');
      navigate('/teams');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleTransferCaptain = async (newCaptainId) => {
    try {
      await apiRequest(`/teams/${id}/transfer-captain`, {
        method: 'POST',
        body: { newCaptainId },
      });
      showToast('Captaincy transferred!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading || !data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <ListSkeleton rows={3} />
      </div>
    );
  }

  const { team, isCaptain, isMember, invites, joinRequests } = data;
  const memberIds = new Set(team.members.map((m) => String(m.userId._id)));
  const invitableMatches = matches.filter(
    (m) =>
      String(m.event?._id) === String(team.eventId?._id) &&
      !memberIds.has(String(m.peer?._id))
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to={`/events/${team.eventId?._id}`}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              ← {team.eventId?.name}
            </Link>
            <div className="flex items-center gap-3 mt-1">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                {team.name}
              </h1>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                  team.status === 'OPEN'
                    ? 'bg-emerald-50 text-emerald-700'
                    : team.status === 'FULL'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {team.status === 'LOCKED' && <Lock className="w-3 h-3" />}
                {team.status} · {team.members.length}/{team.maxSize}
              </span>
            </div>
            {team.description && (
              <p className="text-sm text-slate-600 mt-2">{team.description}</p>
            )}
          </div>

          {isMember && team.status !== 'LOCKED' && (
            <button
              onClick={handleLeave}
              className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave Team
            </button>
          )}
        </div>

        {/* Members List */}
        <div className="mt-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Squad Members
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {team.members.map((m) => {
              const memUser = m.userId;
              const isCap = String(memUser._id) === String(team.captainId?._id || team.captainId);
              return (
                <div
                  key={memUser._id}
                  className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={memUser.name} photoUrl={memUser.photoUrl} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/u/${memUser.username}`}
                          className="font-bold text-sm text-slate-900 hover:text-indigo-600 truncate"
                        >
                          {memUser.name}
                        </Link>
                        {isCap && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      </div>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold mt-0.5">
                        {m.role}
                      </span>
                    </div>
                  </div>

                  {isCaptain && !isCap && team.status !== 'LOCKED' && (
                    <button
                      onClick={() => handleTransferCaptain(memUser._id)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-indigo-600"
                    >
                      Make Captain
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Open Roles Editor (Captain) */}
        <div className="mt-6 pt-6 border-t border-slate-100">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Open Recruiting Roles (Shown in Deck)
          </h2>
          {isCaptain && team.status !== 'LOCKED' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() =>
                      setOpenRolesDraft((prev) =>
                        prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                      )
                    }
                    className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                      openRolesDraft.includes(r)
                        ? 'bg-coral-500 text-white border-coral-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                onClick={handleSaveOpenRoles}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Update Open Roles
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(team.openRoles || []).length === 0 ? (
                <span className="text-xs text-slate-400">No open roles listed.</span>
              ) : (
                team.openRoles.map((r) => (
                  <span key={r} className="px-2.5 py-1 rounded-lg bg-coral-50 text-coral-600 text-xs font-bold">
                    {r}
                  </span>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Captain Controls: Invite Matches & Approve Join Requests */}
      {isCaptain && team.status === 'OPEN' && (
        <div className="grid md:grid-cols-2 gap-5">
          {/* Invite Matches */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              Invite Matched Builder
            </h3>
            <form onSubmit={handleInvite} className="space-y-3">
              <select
                value={inviteUserId}
                onChange={(e) => setInviteUserId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              >
                <option value="">Select a matched builder...</option>
                {invitableMatches.map((m) => (
                  <option key={m._id} value={m.peer._id}>
                    {m.peer.name} ({(m.peer.roles || []).join(', ')})
                  </option>
                ))}
              </select>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    Role: {r}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!inviteUserId}
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40"
              >
                Send 48h Invite
              </button>
            </form>

            {invites.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-bold uppercase text-slate-400">Sent Invites</p>
                {invites.map((inv) => (
                  <div key={inv._id} className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {inv.userId?.name} ({inv.role})
                    </span>
                    <span className="font-bold text-slate-500">{inv.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Incoming Join Requests */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900">
              Incoming Join Requests ({joinRequests.length})
            </h3>
            {joinRequests.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No pending join requests yet. Builders who swipe right on your team card appear here.
              </p>
            ) : (
              joinRequests.map((req) => (
                <div
                  key={req._id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar name={req.userId?.name} photoUrl={req.userId?.photoUrl} size="sm" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{req.userId?.name}</p>
                        <p className="text-[11px] text-indigo-600 font-semibold">
                          Applies as {req.role}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleJoinRequestRespond(req._id, 'ACCEPT')}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        title="Accept"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleJoinRequestRespond(req._id, 'DECLINE')}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600"
                        title="Decline"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {req.message && <p className="text-[11px] text-slate-600">{req.message}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
