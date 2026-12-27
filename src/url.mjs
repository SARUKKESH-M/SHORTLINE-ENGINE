// @ts-check
const LOCAL = 'localhost';

/**
 * Validates whether a non-localhost, non-IP hostname is structurally sound.
 * @param {string} host
 * @returns {boolean}
 */
function isValidDomain(host) {
  if (!host.includes('.') || host.length > 253) return false;
  if (host.startsWith('.') || host.endsWith('.') || host.includes('..')) return false;
  const labels = host.split('.');
  if (labels.some(l => l.length === 0 || l.length > 63 || l.startsWith('-') || l.endsWith('-'))) return false;
  // Reject all-numeric final label on non-IPv4 domain names
  if (/^\d+$/.test(labels[labels.length - 1])) return false;
  return true;
}

/**
 * Normalizes and validates a destination URL for HTTP/HTTPS redirects.
 * Rejects empty input, whitespace/control chars, unsafe schemes, credentials, and invalid hosts.
 * @param {string} raw
 * @returns {{ok:true,url:string}|{ok:false,error:string}}
 */
export function normalizeUrl(raw) {
  if (raw == null) return { ok: false, error: 'empty' };
  if (typeof raw !== 'string') return { ok: false, error: 'invalid' };
  const input = raw.trim();
  if (!input) return { ok: false, error: 'empty' };
  if (/\s/.test(input)) return { ok: false, error: 'whitespace' };
  if (/[\x00-\x1f\x7f]/.test(input)) return { ok: false, error: 'invalid' };
  if (input.startsWith('/')) return { ok: false, error: 'invalid' };

  const scheme = input.match(/^([a-z][a-z0-9+.-]*):(.*)$/i);
  let candidate = input;
  if (scheme) {
    const prefix = scheme[1];
    const rest = scheme[2];
    const isHttpScheme = /^https?$/i.test(prefix);
    const looksLikeHost = prefix.toLowerCase() === LOCAL || prefix.includes('.');
    const isHostPort = looksLikeHost && /^\d+(?:[/?#]|$)/.test(rest);

    if (isHostPort) {
      candidate = 'https://' + input;
    } else if (isHttpScheme) {
      if (!rest.startsWith('//') || rest.startsWith('///')) {
        return { ok: false, error: 'invalid' };
      }
    } else if (rest.startsWith('//') || !looksLikeHost) {
      return { ok: false, error: 'unsafe-scheme' };
    } else {
      return { ok: false, error: 'invalid' };
    }
  } else {
    candidate = 'https://' + input;
  }

  // Reject any '@' in the authority component (including empty credentials like http://@example.com)
  const authMatch = candidate.match(/^https?:\/\/([^/?#]*)/i);
  if (authMatch && authMatch[1].includes('@')) return { ok: false, error: 'credentials' };

  let u;
  try { u = new URL(candidate); } catch { return { ok: false, error: 'invalid' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'unsafe-scheme' };
  if (u.username || u.password) return { ok: false, error: 'credentials' };

  const host = u.hostname;
  if (!host) return { ok: false, error: 'invalid-host' };
  const isIpv6 = host.startsWith('[') && host.endsWith(']');
  const isIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
  if (host !== LOCAL && !isIpv6 && !isIpv4 && !isValidDomain(host)) {
    return { ok: false, error: 'invalid-host' };
  }
  return { ok: true, url: u.toString() };
}
