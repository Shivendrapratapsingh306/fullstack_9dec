/**
 * Computes profile completeness percentage (0-100).
 * Builders below 60% are blocked from swiping (PROF-2).
 */
function calculateCompleteness(user) {
  if (!user) return 0;
  let score = 0;
  if (user.headline && user.headline.trim().length >= 5) score += 15;
  if (Array.isArray(user.skills)) {
    if (user.skills.length >= 2) score += 20;
    else if (user.skills.length === 1) score += 10;
  }
  if (Array.isArray(user.roles) && user.roles.length >= 1) score += 15;
  if (Array.isArray(user.interests) && user.interests.length >= 1) score += 10;
  if (Array.isArray(user.availability) && user.availability.length >= 1) score += 15;
  if ((user.college && user.college.trim()) || (user.city && user.city.trim())) score += 10;
  if (user.whatToBuild && user.whatToBuild.trim().length >= 10) score += 10;
  const hasLinks =
    user.links && (user.links.github || user.links.linkedin || user.links.portfolio);
  if (hasLinks || user.photoUrl) score += 5;
  return Math.min(100, score);
}

module.exports = { calculateCompleteness };
