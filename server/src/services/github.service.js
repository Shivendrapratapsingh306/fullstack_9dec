const { Skill } = require('../models');

/**
 * Fetches top public repositories for a GitHub username and maps
 * repository languages against the TeamUp skills taxonomy (P2 PROF-3).
 */
async function suggestSkillsFromGithub(githubUsername) {
  const clean = String(githubUsername || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\/.*$/, '');

  if (!clean || !/^[a-zA-Z0-9-]+$/.test(clean)) {
    return { username: clean, suggestions: [], source: 'invalid' };
  }

  const langCounts = {};
  let source = 'github-api';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://api.github.com/users/${encodeURIComponent(clean)}/repos?sort=updated&per_page=15`,
      {
        headers: { 'User-Agent': 'TeamUp-Hackathon-App', Accept: 'application/vnd.github+json' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const repos = await resp.json();
      for (const repo of repos) {
        if (repo.language) {
          langCounts[repo.language] = (langCounts[repo.language] || 0) + 1;
        }
      }
    } else {
      source = 'github-unavailable';
    }
  } catch {
    source = 'github-unavailable';
  }

  const allSkills = await Skill.find({ isActive: true }).lean();
  const suggestions = [];
  const seenSkillIds = new Set();

  for (const [lang, count] of Object.entries(langCounts)) {
    const lower = lang.toLowerCase();
    const matched = allSkills.filter((sk) => {
      if (sk.name.toLowerCase() === lower) return true;
      if ((sk.aliases || []).some((al) => al.toLowerCase() === lower)) return true;
      if (lower === 'javascript' && ['React', 'Node.js', 'Express'].includes(sk.name)) return true;
      if (lower === 'typescript' && ['TypeScript', 'React', 'Next.js'].includes(sk.name)) return true;
      if (lower === 'python' && ['Python', 'PyTorch', 'FastAPI'].includes(sk.name)) return true;
      return false;
    });

    for (const sk of matched) {
      if (seenSkillIds.has(String(sk._id))) continue;
      seenSkillIds.add(String(sk._id));
      suggestions.push({
        skillId: String(sk._id),
        name: sk.name,
        category: sk.category,
        level: Math.min(5, Math.max(2, count + 1)),
        reason: `Detected ${count} GitHub repo(s) in ${lang}`,
      });
    }
  }

  return { username: clean, suggestions: suggestions.slice(0, 8), source };
}

module.exports = { suggestSkillsFromGithub };
