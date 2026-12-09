import React, { useState, useMemo } from 'react';
import { Search, Plus, X, Github, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function SkillPicker({ allSkills = [], selected = [], onChange }) {
  const [query, setQuery] = useState('');
  const [githubUser, setGithubUser] = useState('');
  const [importing, setImporting] = useState(false);
  const { showToast } = useToast();

  const selectedIds = new Set(selected.map((s) => String(s.skillId)));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSkills
      .filter((s) => !selectedIds.has(String(s._id)))
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (s.aliases || []).some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [allSkills, query, selected]);

  const addSkill = (skill, level = 3) => {
    if (selected.length >= 12) {
      showToast('You can add up to 12 skills.', 'error');
      return;
    }
    onChange([...selected, { skillId: skill._id || skill.skillId, name: skill.name, level }]);
    setQuery('');
  };

  const updateLevel = (skillId, level) => {
    onChange(
      selected.map((s) => (String(s.skillId) === String(skillId) ? { ...s, level } : s))
    );
  };

  const removeSkill = (skillId) => {
    onChange(selected.filter((s) => String(s.skillId) !== String(skillId)));
  };

  const handleGithubImport = async () => {
    if (!githubUser.trim()) return;
    setImporting(true);
    try {
      const data = await apiRequest(`/profile/github-skills/${encodeURIComponent(githubUser.trim())}`);
      if (!data.suggestions?.length) {
        showToast('No matching taxonomy languages found for that GitHub handle.', 'info');
      } else {
        const next = [...selected];
        let added = 0;
        for (const sug of data.suggestions) {
          if (!next.some((s) => String(s.skillId) === String(sug.skillId)) && next.length < 12) {
            next.push({ skillId: sug.skillId, name: sug.name, level: sug.level });
            added += 1;
          }
        }
        onChange(next);
        showToast(`Imported ${added} suggested skill(s) from @${data.username}!`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* P2 GitHub Skill Import */}
      <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 mb-2">
          <Github className="w-4 h-4" />
          <span>Optional: Auto-suggest skills from your GitHub repositories</span>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={githubUser}
            onChange={(e) => setGithubUser(e.target.value)}
            placeholder="GitHub username (e.g. torvalds)"
            className="flex-1 px-3 py-2 text-sm bg-white border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={handleGithubImport}
            disabled={importing || !githubUser.trim()}
            className="px-3.5 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {importing ? 'Scanning...' : 'Import'}
          </button>
        </div>
      </div>

      {/* Selected skills with 1-5 level bars */}
      {selected.length > 0 && (
        <div className="space-y-2">
          {selected.map((sk) => (
            <div
              key={sk.skillId}
              className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
            >
              <span className="font-semibold text-sm text-slate-800">{sk.name}</span>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1" title="Skill level 1-5">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateLevel(sk.skillId, lvl)}
                      className={`w-6 h-6 rounded-md text-xs font-bold transition ${
                        lvl <= sk.level
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-400 hover:border-indigo-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => removeSkill(sk.skillId)}
                  className="p-1 text-slate-400 hover:text-rose-500"
                  aria-label={`Remove ${sk.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search & taxonomy chips */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search skills (React, Node.js, Figma, PyTorch...)"
          className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-500"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filtered.map((skill) => (
          <button
            key={skill._id}
            type="button"
            onClick={() => addSkill(skill, 3)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 hover:bg-indigo-50 transition"
          >
            <Plus className="w-3 h-3" />
            <span>{skill.name}</span>
            <span className="text-[10px] text-slate-400">{skill.category}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
