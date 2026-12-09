const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
  'cutt.ly',
  'buff.ly',
  'rebrand.ly',
]);

const URL_REGEX = /https?:\/\/[^\s/$.?#].[^\s]*/gi;

/**
 * Scans URLs in first messages of a new match and rejects URL shorteners
 * or unsafe protocols to protect builders against phishing.
 */
function scanMessageLinks(text, isFirstMessage = false) {
  if (!text || typeof text !== 'string') return { ok: true };
  if (/javascript:|data:text\/html/i.test(text)) {
    return { ok: false, reason: 'Unsafe URI scheme is not allowed.' };
  }
  const matches = text.match(URL_REGEX) || [];
  for (const raw of matches) {
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (SHORTENER_HOSTS.has(host)) {
        return {
          ok: false,
          reason: isFirstMessage
            ? 'URL shorteners are blocked in first messages. Share the direct URL instead.'
            : 'URL shorteners are not allowed for safety.',
        };
      }
    } catch {
      return { ok: false, reason: 'Malformed link detected.' };
    }
  }
  return { ok: true };
}

module.exports = { scanMessageLinks };
