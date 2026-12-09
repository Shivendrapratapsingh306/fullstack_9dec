import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Users, Download, Megaphone, UserX, Layers, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListSkeleton } from '../components/Skeletons';

export default function OrgDashboard() {
  const { id: paramEventId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState(paramEventId || '');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ann, setAnn] = useState({ title: '', message: '', audience: 'SOLO_BUILDERS' });
  const [sendingAnn, setSendingAnn] = useState(false);

  useEffect(() => {
    apiRequest('/org/events')
      .then((d) => {
        const list = d.items || [];
        setEvents(list);
        if (!paramEventId && list[0]?._id) {
          setSelectedId(list[0]._id);
        } else if (paramEventId) {
          setSelectedId(paramEventId);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        showToast(err.message, 'error');
        setLoading(false);
      });
  }, [paramEventId]);

  const loadStats = async (eid) => {
    if (!eid) return;
    setLoading(true);
    try {
      const data = await apiRequest(`/org/events/${eid}/stats`);
      setStats(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedId) loadStats(selectedId);
  }, [selectedId]);

  const handleExportCsv = async () => {
    try {
      const csv = await apiRequest(`/org/events/${selectedId}/export.csv`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `teams-${stats?.event?.slug || selectedId}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Teams CSV exported!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSendingAnn(true);
    try {
      await apiRequest(`/org/events/${selectedId}/announcements`, {
        method: 'POST',
        body: ann,
      });
      showToast('Announcement broadcasted in real time!', 'success');
      setAnn({ title: '', message: '', audience: 'SOLO_BUILDERS' });
      loadStats(selectedId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingAnn(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {user?.role === 'ORGANISER' && !user?.organiserApproved && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            Your Organiser account is awaiting Admin approval before creating new hackathons.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Organiser Command Center
          </h1>
          <p className="text-sm text-slate-500">
            Track team formation velocity, role balance, solo builders, and broadcast updates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {events.length > 0 && (
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                navigate(`/org/events/${e.target.value}`);
              }}
              className="px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl font-semibold"
            >
              {events.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
          {selectedId && (
            <button
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : !stats ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No hackathon spaces owned yet.{' '}
          <Link to="/events" className="text-indigo-600 font-bold hover:underline">
            Create one from Hackathons
          </Link>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Builders', val: stats.kpis.totalBuilders, icon: Users, color: 'text-indigo-600 bg-indigo-50' },
              { label: 'Teams Formed', val: stats.kpis.teamsFormed, icon: Layers, color: 'text-emerald-600 bg-emerald-50' },
              { label: 'Still Solo', val: stats.kpis.soloBuildersCount, icon: UserX, color: 'text-coral-600 bg-coral-50' },
              { label: 'Full Teams', val: stats.kpis.fullTeamsCount, icon: Users, color: 'text-amber-600 bg-amber-50' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <div className={`w-9 h-9 rounded-xl ${k.color} flex items-center justify-center mb-3`}>
                  <k.icon className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black font-display text-slate-900">{k.val}</p>
                <p className="text-xs font-semibold text-slate-500">{k.label}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Role Supply vs Demand Chart */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
              <h2 className="font-bold text-slate-900 mb-4">
                Role Supply vs. Team Demand
              </h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.roleDistribution}>
                    <XAxis dataKey="role" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="supply" name="Builders Available" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="demand" name="Roles Needed" fill="#FF5A5F" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Broadcast Announcement */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
              <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
                <Megaphone className="w-4 h-4 text-coral-500" />
                Broadcast Announcement
              </h2>
              <form onSubmit={handleBroadcast} className="space-y-3">
                <select
                  value={ann.audience}
                  onChange={(e) => setAnn({ ...ann, audience: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl"
                >
                  <option value="SOLO_BUILDERS">
                    Solo Builders Only ({stats.kpis.soloBuildersCount} builders)
                  </option>
                  <option value="ALL">
                    All Participants ({stats.kpis.totalBuilders} builders)
                  </option>
                </select>
                <input
                  required
                  value={ann.title}
                  onChange={(e) => setAnn({ ...ann, title: e.target.value })}
                  placeholder="Announcement title..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
                <textarea
                  required
                  rows={4}
                  value={ann.message}
                  onChange={(e) => setAnn({ ...ann, message: e.target.value })}
                  placeholder="Write a helpful nudge or deadline reminder..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={sendingAnn}
                  className="w-full py-2.5 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold disabled:opacity-50"
                >
                  {sendingAnn ? 'Broadcasting...' : 'Send Live Notification'}
                </button>
              </form>
            </div>
          </div>

          {/* Teams Table & Solo Builders */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs overflow-x-auto">
              <h2 className="font-bold text-slate-900 mb-3">
                Teams ({stats.teams.length})
              </h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Team</th>
                    <th className="py-2 pr-3">Captain</th>
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Open Roles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.teams.map((t) => (
                    <tr key={t._id}>
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{t.name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{t.captainId?.name}</td>
                      <td className="py-2.5 pr-3">
                        {t.members.length}/{t.maxSize}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-[10px]">
                          {t.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500">
                        {(t.openRoles || []).join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
              <h2 className="font-bold text-slate-900 mb-3">
                Solo Builders ({stats.soloBuilders.length})
              </h2>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {stats.soloBuilders.slice(0, 30).map((b) => (
                  <div key={b._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{b.name}</p>
                      <p className="text-slate-500">{(b.roles || []).join(', ')}</p>
                    </div>
                    <span className="text-slate-400">{b.college || b.city}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
