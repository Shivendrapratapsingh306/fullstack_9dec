const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'slut',
  'whore',
  'dickhead',
  'cunt',
];

const PROFANITY_REGEX = new RegExp(`\\b(${BLOCKED_TERMS.join('|')})\\b`, 'i');

function containsProfanity(text) {
  if (!text || typeof text !== 'string') return false;
  return PROFANITY_REGEX.test(text);
}

function censorProfanity(text) {
  if (!text || typeof text !== 'string') return text;
  return text.replace(new RegExp(`\\b(${BLOCKED_TERMS.join('|')})\\b`, 'gi'), (m) =>
    '*'.repeat(m.length)
  );
}

module.exports = { containsProfanity, censorProfanity };
