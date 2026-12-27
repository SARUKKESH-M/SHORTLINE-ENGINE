// @ts-check

function cleanMeta(value, fallback) {
  if (value == null) return fallback;
  const trimmed = String(value).trim();
  return trimmed || fallback;
}

/**
 * Records a resolved visit click if allowed and not a duplicate visit ID (never mutates input).
 * @param {any[]} events
 * @param {{id:string,url?:string}} link
 * @param {{id:string,ts:string|number|Date,referrer?:string,country?:string,device?:string}} visit
 * @param {{trackClick?:boolean}} decision
 */
export function recordClick(events, link, visit, decision) {
  const list = Array.isArray(events) ? events : [];
  if (!decision?.trackClick) return list;
  if (!link || !link.id || !visit || !visit.id) throw new Error('invalid link or visit');
  const tsMs = new Date(visit.ts).getTime();
  if (!Number.isFinite(tsMs)) throw new Error('invalid timestamp');
  if (list.some(e => e && e.id === visit.id)) return list;
  return [
    ...list,
    {
      id: visit.id,
      linkId: link.id,
      ts: typeof visit.ts === 'string' ? visit.ts : new Date(tsMs).toISOString(),
      referrer: cleanMeta(visit.referrer, 'Direct'),
      country: cleanMeta(visit.country, 'Unknown'),
      device: cleanMeta(visit.device, 'Unknown'),
    },
  ];
}

const DAY = 86400000;

/**
 * Buckets events per local day. Includes zero buckets so charts have no gaps.
 * @param {{ts:string,linkId?:string}[]} events
 * @param {{from:string|number|Date,to:string|number|Date,tzOffsetMinutes?:number,linkId?:string}} range
 */
export function aggregateClicks(events, range) {
  if (!range || typeof range !== 'object') throw new Error('invalid range');
  const tz = range.tzOffsetMinutes ?? 0;
  if (typeof tz !== 'number' || !Number.isFinite(tz) || tz < -840 || tz > 840) {
    throw new Error('invalid timezone offset');
  }
  const off = tz * 60000;
  const from = new Date(range.from).getTime();
  const to = new Date(range.to).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to) || !(to > from)) {
    throw new Error('invalid range');
  }

  const dayStart = t => Math.floor((t + off) / DAY) * DAY - off;
  const buckets = new Map();
  for (let d = dayStart(from); d < to; d += DAY) buckets.set(d, 0);

  for (const e of Array.isArray(events) ? events : []) {
    if (!e || e.ts == null) continue;
    if (range.linkId != null && range.linkId !== '' && e.linkId !== range.linkId) continue;
    const t = new Date(e.ts).getTime();
    if (!Number.isFinite(t) || t < from || t >= to) continue;
    const k = dayStart(t);
    buckets.set(k, (buckets.get(k) ?? 0) + 1);
  }

  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, count]) => ({ start: new Date(t).toISOString(), count }));
}

/**
 * Ranks events by a dimension key, breaking ties alphabetically.
 * @param {any[]} events
 * @param {string} key
 * @param {number=} n
 */
export function topBy(events, key, n = 5) {
  if (typeof key !== 'string' || !key) throw new Error('invalid key');
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return [];
  const limit = Math.floor(n);

  const m = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    if (!e || typeof e !== 'object') continue;
    const label = cleanMeta(e[key], 'Unknown');
    m.set(label, (m.get(label) ?? 0) + 1);
  }

  return [...m.entries()]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

/**
 * Seeded PRNG (mulberry32) so demo data is identical on every load.
 * Accepts integer seeds or string seeds (hashed via FNV-1a).
 * @param {number|string} [seed=0]
 * @returns {() => number}
 */
export function seededRng(seed = 0) {
  let a;
  if (typeof seed === 'string') {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    a = h >>> 0;
  } else if (typeof seed === 'number' && Number.isFinite(seed)) {
    a = seed >>> 0;
  } else {
    throw new TypeError('seed must be a finite number or string');
  }

  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
