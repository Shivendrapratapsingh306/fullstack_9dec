import React, { useState, useEffect } from 'react';
import { Shield, Users, Tags, CheckCircle2, Ban, Plus } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function Admin() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('reports');
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [skills, setSkills] = useState([]);
  const [search, setSearch] = useState('');
  const [newSkill, setNewSkill] = useState({ name: '', category: 'Frontend', aliases: '' });

  const loadAll = async () => {
    try {
      const [rep, usr, skl] = await Promise.all([
        apiRequest('/admin/reports?limit=50'),
        apiRequest(`/admin/users?limit=50&search=${encodeURIComponent(search)}`),
        apiRequest('/admin/skills?limit=100'),
      ]);
      setReports(rep.items || []);
      setUsers(usr.items || []);
      setSkills(skl.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, [search]);

  const handleResolveReport = async (id, status, banUser = false) => {
    try {
      await apiRequest(`/admin/reports/${id}`, {
        method: 'PATCH',
        body: { status, banUser, resolutionNote: banUser ? 'Banned by Admin' : `Marked ${status}` },
      });
      showToast(banUser ? 'User banned & report resolved.' : `Report ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleBan = async (u) => {
    try {
      await apiRequest(`/admin/users/${u._id}`, {
        method: 'PATCH',
        body: { isBanned: !u.isBanned },
      });
      showToast(u.isBanned ? 'User unbanned.' : 'User banned.', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleApproveOrganiser = async (u, approved) => {
    try {
      await apiRequest(`/admin/users/${u._id}`, {
        method: 'PATCH',
        body: { organiserApproved: approved },
      });
      showToast(approved ? 'Organiser approved!' : 'Organiser approval revoked.', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/skills', {
        method: 'POST',
        body: {
          name: newSkill.name,
          category: newSkill.category,
          aliases: newSkill.aliases
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      showToast('Skill added to taxonomy!', 'success');
      setNewSkill({ name: '', category: 'Frontend', aliases: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
          Admin Trust &amp; Taxonomy Console
        </h1>
        <p className="text-sm text-slate-500">
          Moderate safety reports, approve organisers, manage accounts, and curate skills taxonomy.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reports', label: `Reports Queue (${reports.filter((r) => r.status === 'OPEN').length})`, icon: Shield },
          { id: 'users', label: `Users & Organisers (${users.length})`, icon: Users },
          { id: 'skills', label: `Skills Taxonomy (${skills.length})`, icon: Tags },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
              tab === t.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.map((rep) => (
            <div
              key={rep._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold">
                    {rep.reason}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {rep.status}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  Target: {rep.against?.name} ({rep.against?.email})
                </p>
                <p className="text-xs text-slate-500">
                  Reported by {rep.from?.name} · {rep.details || 'No extra details'}
                </p>
              </div>
              {rep.status === 'OPEN' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleResolveReport(rep._id, 'RESOLVED', true)}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    Ban &amp; Resolve
                  </button>
                  <button
                    onClick={() => handleResolveReport(rep._id, 'DISMISSED', false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or username..."
            className="w-full sm:w-80 px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{u.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                    <td className="py-2.5 pr-3 font-semibold">{u.role}</td>
                    <td className="py-2.5 pr-3">
                      {u.isBanned ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                          Banned
                        </span>
                      ) : u.role === 'ORGANISER' && !u.organiserApproved ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                          Pending Approval
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 flex gap-2">
                      {u.role === 'ORGANISER' && (
                        <button
                          onClick={() => handleApproveOrganiser(u, !u.organiserApproved)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {u.organiserApproved ? 'Revoke' : 'Approve'}
                        </button>
                      )}
                      {u.role !== 'ADMIN' && (
                        <button
                          onClick={() => handleToggleBan(u)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold flex items-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {u.isBanned ? 'Unban' : 'Ban'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'skills' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddSkill}
            className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-600" /> Add Skill to Taxonomy
            </h3>
            <input
              required
              value={newSkill.name}
              onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
              placeholder="Skill name (e.g. Rust)"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
            <select
              value={newSkill.category}
              onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            >
              {['Frontend', 'Backend', 'AI/ML', 'Design', 'Mobile', 'DevOps', 'Product'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={newSkill.aliases}
              onChange={(e) => setNewSkill({ ...newSkill, aliases: e.target.value })}
              placeholder="Aliases (comma separated)"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
            >
              Add Skill
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap gap-2 h-fit">
            {skills.map((s) => (
              <span
                key={s._id}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
              >
                {s.name}{' '}
                <span className="text-[10px] text-indigo-600 font-bold">({s.category})</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
