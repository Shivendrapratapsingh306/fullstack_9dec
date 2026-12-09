import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Search, Plus, X, Flame } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';

export default function Events() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [newEvent, setNewEvent] = useState({
    name: '',
    description: '',
    mode: 'HYBRID',
    location: 'Campus / Discord',
    startAt: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16),
    endAt: new Date(Date.now() + 86400000 * 4).toISOString().slice(0, 16),
    teamDeadline: new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 16),
    teamMin: 2,
    teamMax: 4,
    themes: 'AI, EdTech, HealthTech',
  });

  const loadEvents = async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/events?search=${encodeURIComponent(search)}&limit=20`);
      setEvents(data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...newEvent,
        teamMin: Number(newEvent.teamMin),
        teamMax: Number(newEvent.teamMax),
        themes: newEvent.themes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await apiRequest('/events', { method: 'POST', body: payload });
      showToast('Hackathon space created!', 'success');
      setCreateOpen(false);
      loadEvents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Hackathon Spaces
          </h1>
          <p className="text-sm text-slate-500">
            Pick an event, set the roles your team needs, and swipe through ranked builders.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events or themes..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {user?.role === 'ORGANISER' && (
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Host Event
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={3} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No hackathons matched your search"
          description="Try clearing the search query or check back soon for upcoming events."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {events.map((ev) => (
            <div
              key={ev._id}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                      {ev.mode}
                    </span>
                    {ev.isJoined && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">
                        Joined
                      </span>
                    )}
                    {ev.deadlinePassed && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700">
                        Teams Locked
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Team {ev.teamMin}–{ev.teamMax}
                  </span>
                </div>

                <h2 className="font-display text-xl font-extrabold text-slate-900 mb-1.5">
                  {ev.name}
                </h2>
                <p className="text-xs text-slate-600 mb-4 line-clamp-2">{ev.description}</p>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {(ev.themes || []).map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700"
                    >
                      {t}
                    </span>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs text-slate-500 mb-5">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-coral-500" />
                    <span>{ev.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-500" />
                    <span>
                      {ev.participantCount} builders · {ev.teamCount} teams formed
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-100">
                <Link
                  to={`/events/${ev._id}`}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-800 text-xs font-bold text-center hover:bg-slate-50"
                >
                  Space Details
                </Link>
                {user?.role === 'BUILDER' && ev.isJoined && !ev.deadlinePassed && (
                  <Link
                    to={`/events/${ev._id}/swipe`}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-xs font-bold text-center flex items-center justify-center gap-1.5"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Open Deck
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Event Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-extrabold">Create Hackathon Space</h2>
              <button onClick={() => setCreateOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                required
                value={newEvent.name}
                onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                placeholder="Hackathon Name (e.g. GLA HackFest 2026)"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
              />
              <textarea
                rows={2}
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                placeholder="Event summary & rules..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newEvent.mode}
                  onChange={(e) => setNewEvent({ ...newEvent, mode: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-xl"
                >
                  <option value="HYBRID">Hybrid</option>
                  <option value="IN_PERSON">In-Person</option>
                  <option value="REMOTE">Remote</option>
                </select>
                <input
                  value={newEvent.location}
                  onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                  placeholder="Location"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Min Team Size</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newEvent.teamMin}
                    onChange={(e) => setNewEvent({ ...newEvent, teamMin: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Max Team Size</label>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={newEvent.teamMax}
                    onChange={(e) => setNewEvent({ ...newEvent, teamMax: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Starts</label>
                  <input
                    type="datetime-local"
                    value={newEvent.startAt}
                    onChange={(e) => setNewEvent({ ...newEvent, startAt: e.target.value })}
                    className="w-full px-2 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Ends</label>
                  <input
                    type="datetime-local"
                    value={newEvent.endAt}
                    onChange={(e) => setNewEvent({ ...newEvent, endAt: e.target.value })}
                    className="w-full px-2 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Team Lock</label>
                  <input
                    type="datetime-local"
                    value={newEvent.teamDeadline}
                    onChange={(e) => setNewEvent({ ...newEvent, teamDeadline: e.target.value })}
                    className="w-full px-2 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <input
                value={newEvent.themes}
                onChange={(e) => setNewEvent({ ...newEvent, themes: e.target.value })}
                placeholder="Themes (comma separated): AI, EdTech, HealthTech"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
              >
                Publish Hackathon
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
