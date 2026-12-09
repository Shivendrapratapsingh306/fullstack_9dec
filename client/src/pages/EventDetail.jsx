import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  Users,
  Calendar,
  Megaphone,
  Plus,
  X,
  CheckCircle2,
  UserPlus,
} from 'lucide-react';
import { apiRequest, ROLES } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListSkeleton } from '../components/Skeletons';

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedNeeds, setSelectedNeeds] = useState([]);
  const [teamModal, setTeamModal] = useState(false);
  const [teamForm, setTeamForm] = useState({
    name: '',
    description: '',
    maxSize: 4,
    openRoles: ['DESIGN'],
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/events/${id}`);
      setData(res);
      setSelectedNeeds(res.myNeeds || []);
      setTeamForm((prev) => ({ ...prev, maxSize: res.event?.teamMax || 4 }));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const toggleNeed = (role) => {
    setSelectedNeeds((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleJoinOrUpdateNeeds = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await apiRequest(`/events/${id}/join`, {
        method: 'POST',
        body: { needs: selectedNeeds },
      });
      showToast(
        data?.isJoined ? 'Teammate needs updated!' : 'Joined hackathon space!',
        'success'
      );
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLeave = async () => {
    try {
      await apiRequest(`/events/${id}/leave`, { method: 'POST' });
      showToast('Left hackathon space.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      const team = await apiRequest('/teams', {
        method: 'POST',
        body: {
          eventId: id,
          name: teamForm.name,
          description: teamForm.description,
          maxSize: Number(teamForm.maxSize),
          openRoles: teamForm.openRoles,
        },
      });
      showToast(`Team ${team.name} created!`, 'success');
      setTeamModal(false);
      navigate(`/teams/${team._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleJoinRequest = async (team) => {
    const role =
      (user?.roles || []).find((r) => (team.openRoles || []).includes(r)) ||
      team.openRoles?.[0] ||
      user?.roles?.[0] ||
      'FULLSTACK';
    try {
      await apiRequest(`/teams/${team._id}/requests`, {
        method: 'POST',
        body: { role, message: `Interested in joining ${team.name}!` },
      });
      showToast(`Join request sent to ${team.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <ListSkeleton rows={4} />
      </div>
    );
  }
  if (!data) return null;

  const { event, isJoined, myTeam, teams, announcements } = data;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                {event.mode}
              </span>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Team Lock: {new Date(event.teamDeadline).toLocaleDateString()}
              </span>
              <span className="text-xs text-slate-500">
                · Size {event.teamMin}–{event.teamMax}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {event.name}
            </h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">{event.description}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {user?.role === 'BUILDER' && isJoined && !event.deadlinePassed && (
              <Link
                to={`/events/${id}/swipe`}
                className="px-5 py-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
              >
                <Flame className="w-4 h-4" />
                Start Swiping
              </Link>
            )}
            {(user?.role === 'ORGANISER' || user?.role === 'ADMIN') && (
              <Link
                to={`/org/events/${id}`}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Organiser Stats
              </Link>
            )}
          </div>
        </div>

        {/* Builder Needs & Participation */}
        {(!user || user.role === 'BUILDER') && (
          <div className="mt-6 pt-6 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Roles You Are Looking For In This Hackathon (Drives Compatibility Score)
            </p>
            <div className="flex flex-wrap gap-2 mb-4">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => toggleNeed(r)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    selectedNeeds.includes(r)
                      ? 'bg-coral-500 text-white border-coral-500'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-coral-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleJoinOrUpdateNeeds}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isJoined ? 'Save Teammate Needs' : 'Join Hackathon Space'}
              </button>

              {isJoined && !myTeam && !event.deadlinePassed && (
                <button
                  onClick={() => setTeamModal(true)}
                  className="px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center gap-1.5 hover:bg-indigo-100"
                >
                  <Plus className="w-4 h-4" />
                  Create Team
                </button>
              )}

              {myTeam && (
                <Link
                  to={`/teams/${myTeam._id}`}
                  className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
                >
                  <Users className="w-4 h-4" />
                  My Team: {myTeam.name} ({myTeam.members.length}/{myTeam.maxSize})
                </Link>
              )}

              {isJoined && !myTeam && (
                <button
                  onClick={handleLeave}
                  className="px-3 py-2 text-xs font-semibold text-slate-400 hover:text-rose-600"
                >
                  Leave Event
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Announcements */}
      {(announcements || []).length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <Megaphone className="w-4 h-4" />
            <span>Organiser Announcements</span>
          </div>
          {announcements.map((a) => (
            <div key={a._id} className="bg-white rounded-xl p-3.5 border border-amber-100">
              <p className="font-bold text-sm text-slate-900">{a.title}</p>
              <p className="text-xs text-slate-600 mt-1">{a.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Recruiting & Formed Teams */}
      <div>
        <h2 className="font-display text-lg font-extrabold text-slate-900 mb-3">
          Teams in {event.name} ({teams.length})
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {teams.map((t) => (
            <div
              key={t._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Link to={`/teams/${t._id}`} className="font-bold text-base text-slate-900 hover:text-indigo-600">
                    {t.name}
                  </Link>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      t.status === 'OPEN'
                        ? 'bg-emerald-50 text-emerald-700'
                        : t.status === 'FULL'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.status} · {t.members.length}/{t.maxSize}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mb-3">{t.description}</p>
                {(t.openRoles || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {t.openRoles.map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded-md bg-coral-50 text-coral-600 text-[11px] font-bold"
                      >
                        Needs: {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <span className="text-slate-500">Captain: {t.captainId?.name}</span>
                {user?.role === 'BUILDER' && isJoined && !myTeam && t.status === 'OPEN' && (
                  <button
                    onClick={() => handleJoinRequest(t)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold flex items-center gap-1 hover:bg-indigo-700"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Request Join
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Create Team Modal */}
      {teamModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-extrabold">Create Team</h3>
              <button onClick={() => setTeamModal(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Team Name</label>
                <input
                  required
                  value={teamForm.name}
                  onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                  placeholder="ChaiOps"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pitch / Idea</label>
                <textarea
                  rows={2}
                  value={teamForm.description}
                  onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
                  placeholder="What are you building together?"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Max Size ({event.teamMin}–{event.teamMax})
                </label>
                <input
                  type="number"
                  min={event.teamMin}
                  max={event.teamMax}
                  value={teamForm.maxSize}
                  onChange={(e) => setTeamForm({ ...teamForm, maxSize: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Open Roles to Recruit on Deck
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        setTeamForm((prev) => ({
                          ...prev,
                          openRoles: prev.openRoles.includes(r)
                            ? prev.openRoles.filter((x) => x !== r)
                            : [...prev.openRoles, r],
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        teamForm.openRoles.includes(r)
                          ? 'bg-coral-500 text-white border-coral-500'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
              >
                Launch Team
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
