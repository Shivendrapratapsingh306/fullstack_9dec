const { AVAILABILITY_LABELS } = require('../models/constants');

function round1(n) {
  return Math.round(n * 10) / 10;
}

function normalizeSet(arr = []) {
  return new Set(
    (Array.isArray(arr) ? arr : [])
      .map((item) => String(item).trim().toLowerCase())
      .filter(Boolean)
  );
}

function intersection(setA, setB) {
  const out = [];
  for (const item of setA) {
    if (setB.has(item)) out.push(item);
  }
  return out;
}

function jaccard(arrA = [], arrB = []) {
  const setA = normalizeSet(arrA);
  const setB = normalizeSet(arrB);
  if (setA.size === 0 && setB.size === 0) return { ratio: 0, shared: [] };
  const shared = intersection(setA, setB);
  const unionSize = new Set([...setA, ...setB]).size;
  return {
    ratio: unionSize === 0 ? 0 : shared.length / unionSize,
    shared,
  };
}

function coveredRatio(needs = [], roles = []) {
  const needList = Array.isArray(needs) ? needs.filter(Boolean) : [];
  if (needList.length === 0) return { ratio: null, matched: [] };
  const roleSet = new Set((Array.isArray(roles) ? roles : []).map((r) => r.toUpperCase()));
  const matched = needList.filter((n) => roleSet.has(n.toUpperCase()));
  return {
    ratio: matched.length / needList.length,
    matched,
  };
}

/**
 * Pure compatibility scorer for two builders (A = viewer, B = candidate).
 * Matches the exact 5-component formula in SPEC.md & MATCHING.md:
 *   40*complement + 20*interests + 20*availability + 10*experience + 10*proximity
 */
function scorePair(viewer, candidate, options = {}) {
  const aNeeds = viewer.needs || [];
  const bNeeds = candidate.needs || [];
  const aRoles = viewer.roles || [];
  const bRoles = candidate.roles || [];

  const aCov = coveredRatio(aNeeds, bRoles);
  const bCov = coveredRatio(bNeeds, aRoles);

  let complement = 0;
  if (aCov.ratio !== null && bCov.ratio !== null) {
    complement = (aCov.ratio + bCov.ratio) / 2;
  } else if (aCov.ratio !== null) {
    complement = aCov.ratio;
  } else if (bCov.ratio !== null) {
    complement = bCov.ratio;
  } else {
    // Fallback when neither specified per-event needs: reward role diversity
    const roleJaccard = jaccard(aRoles, bRoles).ratio;
    complement = aRoles.length && bRoles.length ? 1 - roleJaccard * 0.7 : 0.4;
  }

  const interestsCalc = jaccard(viewer.interests, candidate.interests);
  const availCalc = jaccard(viewer.availability, candidate.availability);

  const aLevel = Number(viewer.experienceLevel || 2);
  const bLevel = Number(candidate.experienceLevel || 2);
  const experience = Math.max(0, 1 - Math.abs(aLevel - bLevel) / 4);

  const aCollege = (viewer.college || '').trim().toLowerCase();
  const bCollege = (candidate.college || '').trim().toLowerCase();
  const aCity = (viewer.city || '').trim().toLowerCase();
  const bCity = (candidate.city || '').trim().toLowerCase();

  let proximity = 0.3;
  let proximityReason = null;
  if (aCollege && bCollege && aCollege === bCollege) {
    proximity = 1.0;
    proximityReason = 'Same college';
  } else if (aCity && bCity && aCity === bCity) {
    proximity = 0.6;
    proximityReason = 'Same city';
  }

  const parts = {
    complementarity: round1(40 * complement),
    interests: round1(20 * interestsCalc.ratio),
    availability: round1(20 * availCalc.ratio),
    experience: round1(10 * experience),
    proximity: round1(10 * proximity),
  };

  const baseRaw =
    40 * complement +
    20 * interestsCalc.ratio +
    20 * availCalc.ratio +
    10 * experience +
    10 * proximity;

  const reasons = [];
  if (aCov.matched.length > 0) {
    reasons.push(`Covers your ${aCov.matched.join(', ')} need`);
  }
  if (bCov.matched.length > 0) {
    reasons.push(`You cover their ${bCov.matched.join(', ')} need`);
  }
  if (interestsCalc.shared.length > 0) {
    const prettyInterests = (candidate.interests || []).filter((i) =>
      interestsCalc.shared.includes(i.toLowerCase())
    );
    reasons.push(`Both into ${prettyInterests.slice(0, 2).join(', ')}`);
  }
  if (availCalc.shared.length > 0) {
    const labels = (candidate.availability || [])
      .filter((s) => availCalc.shared.includes(s.toLowerCase()))
      .map((s) => AVAILABILITY_LABELS[s] || s);
    reasons.push(`${labels.slice(0, 2).join(' & ')} overlap`);
  } else if ((viewer.availability || []).length > 0 && (candidate.availability || []).length > 0) {
    reasons.push('Limited schedule overlap');
  }
  if (proximityReason) {
    reasons.push(proximityReason);
  }

  // Re-ranking adjustments (feedback learning + staleness + recency)
  let delta = 0;
  if (availCalc.shared.length === 0 && (viewer.availability || []).length > 0) {
    delta -= 5;
  }

  const impressions = Number(options.impressions || 0);
  if (impressions > 3) {
    delta -= Math.min(12, (impressions - 3) * 3);
  }

  if (candidate.lastActiveAt) {
    const ageHours = (Date.now() - new Date(candidate.lastActiveAt).getTime()) / 3600000;
    if (ageHours <= 24) delta += 2;
  }

  // P2 LEARN-1: feedback learning from viewer's liked roles
  if (options.roleAffinity && typeof options.roleAffinity === 'object') {
    let bestLikedRole = null;
    let bestCount = 0;
    for (const r of bRoles) {
      const c = Number(
        typeof options.roleAffinity.get === 'function'
          ? options.roleAffinity.get(r) || 0
          : options.roleAffinity[r] || 0
      );
      if (c > bestCount) {
        bestCount = c;
        bestLikedRole = r;
      }
    }
    if (bestLikedRole && bestCount >= 2) {
      const boost = Math.min(6, Math.round(bestCount * 1.5));
      delta += boost;
      reasons.push(`Boosted: matches your recent likes for ${bestLikedRole}`);
    }
  }

  const applyRerank = options.applyRerank !== false;
  const finalScore = Math.max(
    0,
    Math.min(100, Math.round(applyRerank ? baseRaw + delta : baseRaw))
  );

  return {
    score: finalScore,
    rawScore: round1(baseRaw),
    why: {
      ...parts,
      reasons: reasons.slice(0, 5),
    },
  };
}

/**
 * Pure compatibility scorer for a recruiting Team card against a solo builder.
 * Complementarity = share of team.openRoles covered by builder.roles.
 * Remaining components are evaluated against the team captain.
 */
function scoreTeam(team, captain, builder, options = {}) {
  const openRoles = Array.isArray(team.openRoles) ? team.openRoles : [];
  const builderRoles = new Set((builder.roles || []).map((r) => r.toUpperCase()));
  const coveredOpen = openRoles.filter((r) => builderRoles.has(r.toUpperCase()));
  const complement = openRoles.length > 0 ? coveredOpen.length / openRoles.length : 0.25;

  const pairAgainstCaptain = scorePair(builder, captain || {}, { ...options, applyRerank: false });
  const parts = {
    complementarity: round1(40 * complement),
    interests: pairAgainstCaptain.why.interests,
    availability: pairAgainstCaptain.why.availability,
    experience: pairAgainstCaptain.why.experience,
    proximity: pairAgainstCaptain.why.proximity,
  };

  const totalRaw =
    40 * complement +
    parts.interests +
    parts.availability +
    parts.experience +
    parts.proximity;

  const reasons = [];
  if (coveredOpen.length > 0) {
    reasons.push(`You fill their open ${coveredOpen.join(', ')} role`);
  } else if (openRoles.length > 0) {
    reasons.push(`Recruiting for ${openRoles.join(', ')}`);
  }
  for (const r of pairAgainstCaptain.why.reasons) {
    if (!r.includes('need') && reasons.length < 5) reasons.push(r);
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(totalRaw))),
    rawScore: round1(totalRaw),
    why: {
      ...parts,
      reasons: reasons.slice(0, 5),
    },
  };
}

module.exports = {
  scorePair,
  scoreTeam,
  jaccard,
  coveredRatio,
};
