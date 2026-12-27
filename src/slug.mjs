// @ts-check
export const RESERVED = ['api','app','admin','login','logout','settings','dashboard','analytics','links','r','static','assets','help'];
const PATTERN = /^[a-z0-9][a-z0-9_-]{1,31}$/i;
const MIN_LEN = 2;
const MAX_LEN = 32;

/**
 * Validates a slug for syntax, reserved words, and case-insensitive domain uniqueness.
 * @param {string} slug
 * @param {{domain:string,slug:string,id?:string}[]} [links]
 * @param {string} [domain]
 * @param {string=} selfId
 */
export function validateSlug(slug, links = [], domain = '', selfId) {
  if (slug == null) return { ok: false, error: 'empty' };
  if (typeof slug !== 'string') return { ok: false, error: 'bad-characters' };
  const s = slug.trim();
  if (!s) return { ok: false, error: 'empty' };
  if (s.length < MIN_LEN) return { ok: false, error: 'too-short' };
  if (s.length > MAX_LEN) return { ok: false, error: 'too-long' };
  if (!PATTERN.test(s)) return { ok: false, error: 'bad-characters' };
  if (RESERVED.includes(s.toLowerCase())) return { ok: false, error: 'reserved' };

  const normDomain = String(domain ?? '').trim().toLowerCase();
  const safeLinks = Array.isArray(links) ? links : [];
  const hasSelfId = selfId !== undefined && selfId !== null && selfId !== '';

  const clash = safeLinks.some(l => {
    if (!l || typeof l.slug !== 'string') return false;
    if (String(l.domain ?? '').trim().toLowerCase() !== normDomain) return false;
    if (l.slug.toLowerCase() !== s.toLowerCase()) return false;
    if (hasSelfId && l.id === selfId) return false;
    return true;
  });
  if (clash) return { ok: false, error: 'taken', suggestions: suggestSlugs(s, safeLinks, normDomain) };
  return { ok: true, slug: s };
}

/**
 * Suggests available slug alternatives for a domain, respecting max length and reserved words.
 * @param {string} base
 * @param {{domain:string,slug:string}[]} [links]
 * @param {string} [domain]
 * @param {number=} count
 * @returns {string[]}
 */
export function suggestSlugs(base, links = [], domain = '', count = 3) {
  const cleanBase = String(base ?? '').trim();
  if (!cleanBase || typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return [];

  const normDomain = String(domain ?? '').trim().toLowerCase();
  const safeLinks = Array.isArray(links) ? links : [];
  const used = new Set(
    safeLinks
      .filter(l => l && typeof l.slug === 'string' && String(l.domain ?? '').trim().toLowerCase() === normDomain)
      .map(l => l.slug.toLowerCase())
  );

  const seen = new Set();
  const out = [];
  const target = Math.floor(count);
  for (let i = 2; out.length < target && i < 1000; i++) {
    const suffix = `-${i}`;
    const prefix = cleanBase.slice(0, MAX_LEN - suffix.length);
    if (!prefix) break;
    const c = `${prefix}${suffix}`;
    const lower = c.toLowerCase();
    if (PATTERN.test(c) && !RESERVED.includes(lower) && !used.has(lower) && !seen.has(lower)) {
      seen.add(lower);
      out.push(c);
    }
  }
  return out;
}

/**
 * Deterministic slug generator.
 * @param {() => number} rng returns [0, 1)
 * @param {{domain:string,slug:string,id?:string}[]} [links]
 * @param {string} [domain]
 * @param {number} [length]
 * @returns {string}
 */
export function generateSlug(rng, links = [], domain = '', length = 7) {
  if (typeof rng !== 'function') throw new TypeError('rng must be a function');
  if (!Number.isInteger(length) || length < MIN_LEN || length > MAX_LEN) {
    throw new RangeError(`length must be an integer between ${MIN_LEN} and ${MAX_LEN}`);
  }
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let s = '';
    for (let i = 0; i < length; i++) {
      const r = rng();
      if (typeof r !== 'number' || !Number.isFinite(r) || r < 0 || r >= 1) {
        throw new RangeError('rng must return a finite number in [0, 1)');
      }
      s += alphabet[Math.floor(r * alphabet.length)];
    }
    if (validateSlug(s, links, domain).ok) return s;
  }
  throw new Error('could not generate a free slug');
}
