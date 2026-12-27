// @ts-check
export const UTM_KEYS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];

/**
 * Adds UTM params to an HTTP/HTTPS URL without breaking the existing query or fragment.
 * @param {string} url
 * @param {Record<string,string|number|boolean|undefined|null>} [utm]
 * @param {{overwrite?:boolean}=} opts
 * @returns {string}
 */
export function mergeUtm(url, utm = {}, opts = {}) {
  if (typeof url !== 'string' || !url.trim()) throw new TypeError('invalid url');
  let u;
  try { u = new URL(url.trim()); } catch { throw new TypeError('invalid url'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('unsafe url protocol');
  }

  const params = utm && typeof utm === 'object' ? utm : {};
  const options = opts && typeof opts === 'object' ? opts : {};

  for (const key of UTM_KEYS) {
    const raw = params[key];
    if (raw == null || (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean')) continue;
    const value = String(raw).trim();
    if (!value) continue;
    if (u.searchParams.has(key) && !options.overwrite) continue;
    u.searchParams.set(key, value);
  }
  return u.toString();
}
