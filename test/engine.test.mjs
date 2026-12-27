import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/index.mjs';

test('normalizeUrl', async t => {
  const ok = [
    ['example.com', 'https://example.com/'],
    ['  example.com/path?a=1  ', 'https://example.com/path?a=1'],
    ['HTTP://EXAMPLE.com', 'http://example.com/'],
    ['https://example.com/a#frag', 'https://example.com/a#frag'],
    ['localhost:3000', 'https://localhost:3000/'],
    ['http://localhost', 'http://localhost/'],
    ['localhost:3000?a=1#h', 'https://localhost:3000/?a=1#h'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
    ['example.com:8080?x=1#top', 'https://example.com:8080/?x=1#top'],
    ['127.0.0.1:8080/health', 'https://127.0.0.1:8080/health'],
    ['https://192.168.1.1/admin', 'https://192.168.1.1/admin'],
    ['http://[::1]:3000/api', 'http://[::1]:3000/api'],
    ['[::1]:3000', 'https://[::1]:3000/'],
    ['https://[2001:db8::1]/path?q=1#s', 'https://[2001:db8::1]/path?q=1#s'],
    ['https://example.com/@handle', 'https://example.com/@handle'],
    ['https://example.com/?email=a@b.com', 'https://example.com/?email=a@b.com'],
  ];
  for (const [i, o] of ok) await t.test(`ok ${i}`, () => assert.deepEqual(E.normalizeUrl(i), { ok: true, url: o }));

  const bad = [
    ['', 'empty'],
    ['   ', 'empty'],
    [null, 'empty'],
    [undefined, 'empty'],
    [123, 'invalid'],
    ['javascript:alert(1)', 'unsafe-scheme'],
    ['JAVASCRIPT:alert(1)', 'unsafe-scheme'],
    ['javascript:123', 'unsafe-scheme'],
    ['vbscript:msgbox(1)', 'unsafe-scheme'],
    ['data:text/html,hi', 'unsafe-scheme'],
    ['ftp://example.com', 'unsafe-scheme'],
    ['file:///etc/passwd', 'unsafe-scheme'],
    ['mailto:a@b.com', 'unsafe-scheme'],
    ['tel:123456', 'unsafe-scheme'],
    ['http://user:pw@example.com', 'credentials'],
    ['http://user@example.com', 'credentials'],
    ['http://:pw@example.com', 'credentials'],
    ['http://@example.com', 'credentials'],
    ['not a url', 'whitespace'],
    ['https://example.com/a\tb', 'whitespace'],
    ['https://example.com/\x00', 'invalid'],
    ['//example.com', 'invalid'],
    ['///etc/passwd', 'invalid'],
    ['http:example.com', 'invalid'],
    ['http:///example.com', 'invalid'],
    ['example.com:abc', 'invalid'],
    ['https://example.com:99999', 'invalid'],
    ['http://nodot', 'invalid-host'],
    ['https://.com', 'invalid-host'],
    ['https://example..com', 'invalid-host'],
    ['https://example.com.', 'invalid-host'],
    ['https://-bad.com', 'invalid-host'],
    ['https://bad-.com', 'invalid-host'],
  ];
  for (const [i, e] of bad) await t.test(`bad ${String(i)}`, () => assert.equal(E.normalizeUrl(i).error, e));
});

test('validateSlug', async t => {
  const links = [{ id: '1', domain: 'sl.ink', slug: 'Promo' }];
  await t.test('valid', () => assert.equal(E.validateSlug('hello', links, 'sl.ink').ok, true));
  await t.test('min boundary 2 chars', () => assert.equal(E.validateSlug('ab', links, 'sl.ink').ok, true));
  await t.test('max boundary 32 chars', () => assert.equal(E.validateSlug('a'.repeat(32), links, 'sl.ink').ok, true));
  await t.test('empty', () => assert.equal(E.validateSlug('', links, 'sl.ink').error, 'empty'));
  await t.test('null and whitespace', () => {
    assert.equal(E.validateSlug(null, links, 'sl.ink').error, 'empty');
    assert.equal(E.validateSlug('   ', links, 'sl.ink').error, 'empty');
  });
  await t.test('non-string rejected', () => assert.equal(E.validateSlug(123, links, 'sl.ink').error, 'bad-characters'));
  await t.test('too short', () => assert.equal(E.validateSlug('a', links, 'sl.ink').error, 'too-short'));
  await t.test('too long', () => assert.equal(E.validateSlug('a'.repeat(33), links, 'sl.ink').error, 'too-long'));
  await t.test('bad chars including leading hyphen/underscore', () => {
    assert.equal(E.validateSlug('he llo', links, 'sl.ink').error, 'bad-characters');
    assert.equal(E.validateSlug('-abc', links, 'sl.ink').error, 'bad-characters');
    assert.equal(E.validateSlug('_abc', links, 'sl.ink').error, 'bad-characters');
    assert.equal(E.validateSlug('a/b', links, 'sl.ink').error, 'bad-characters');
  });
  await t.test('reserved case-insensitive', () => assert.equal(E.validateSlug('API', links, 'sl.ink').error, 'reserved'));
  await t.test('collision case-insensitive on slug and domain', () => {
    assert.equal(E.validateSlug('promo', links, 'sl.ink').error, 'taken');
    assert.equal(E.validateSlug('promo', links, 'SL.INK').error, 'taken');
  });
  await t.test('collision when existing link has no id', () => {
    const noIdLinks = [{ domain: 'sl.ink', slug: 'promo' }];
    assert.equal(E.validateSlug('promo', noIdLinks, 'sl.ink').error, 'taken');
  });
  await t.test('same slug other domain ok', () => assert.equal(E.validateSlug('promo', links, 'other.ink').ok, true));
  await t.test('editing self is not a collision (including numeric id 0)', () => {
    assert.equal(E.validateSlug('promo', links, 'sl.ink', '1').ok, true);
    assert.equal(E.validateSlug('zero', [{ id: 0, domain: 'sl.ink', slug: 'zero' }], 'sl.ink', 0).ok, true);
  });
  await t.test('suggestions skip used and respect max length', () => {
    const l = [...links, { id: '2', domain: 'sl.ink', slug: 'promo-2' }];
    assert.deepEqual(E.validateSlug('promo', l, 'sl.ink').suggestions, ['promo-3', 'promo-4', 'promo-5']);
    const longSlug = 'a'.repeat(32);
    const longRes = E.validateSlug(longSlug, [{ id: '3', domain: 'sl.ink', slug: longSlug }], 'sl.ink');
    assert.equal(longRes.error, 'taken');
    assert.equal(longRes.suggestions.length, 3);
    assert.ok(longRes.suggestions.every(s => s.length <= 32 && E.validateSlug(s, [], 'sl.ink').ok));
  });
  await t.test('suggestSlugs handles zero or negative count', () => {
    assert.deepEqual(E.suggestSlugs('promo', links, 'sl.ink', 0), []);
    assert.deepEqual(E.suggestSlugs('promo', links, 'sl.ink', -2), []);
  });
  await t.test('generateSlug deterministic, avoids collisions, validates inputs', () => {
    const a = E.generateSlug(E.seededRng(42));
    const b = E.generateSlug(E.seededRng(42));
    assert.equal(a, b);
    assert.equal(E.validateSlug(a, [], 'x').ok, true);

    // Collision avoidance: first generated slug is already taken
    const c = E.generateSlug(E.seededRng(42), [{ domain: 'x', slug: a }], 'x');
    assert.notEqual(c, a);
    assert.equal(E.validateSlug(c, [{ domain: 'x', slug: a }], 'x').ok, true);

    // Constant rng collides 50 times and throws
    const takenConstant = E.generateSlug(() => 0, [], 'x', 2);
    assert.throws(() => E.generateSlug(() => 0, [{ domain: 'x', slug: takenConstant }], 'x', 2), /could not generate/);

    // Invalid lengths and rng values
    assert.throws(() => E.generateSlug(null), TypeError);
    assert.throws(() => E.generateSlug(E.seededRng(1), [], 'x', 1), RangeError);
    assert.throws(() => E.generateSlug(E.seededRng(1), [], 'x', 33), RangeError);
    assert.throws(() => E.generateSlug(E.seededRng(1), [], 'x', 7.5), RangeError);
    assert.throws(() => E.generateSlug(E.seededRng(1), [], 'x', Infinity), RangeError);
    assert.throws(() => E.generateSlug(() => 1), RangeError);
    assert.throws(() => E.generateSlug(() => -0.1), RangeError);
    assert.throws(() => E.generateSlug(() => NaN), RangeError);
  });
});

test('mergeUtm', async t => {
  await t.test('adds to bare url', () => assert.equal(E.mergeUtm('https://a.com/', { utm_source: 'x' }), 'https://a.com/?utm_source=x'));
  await t.test('keeps existing query', () => assert.equal(E.mergeUtm('https://a.com/?a=1', { utm_source: 'x' }), 'https://a.com/?a=1&utm_source=x'));
  await t.test('keeps fragment', () => assert.equal(E.mergeUtm('https://a.com/#top', { utm_medium: 'm' }), 'https://a.com/?utm_medium=m#top'));
  await t.test('skips empty and nullish values', () => {
    assert.equal(E.mergeUtm('https://a.com/', { utm_source: '  ', utm_medium: null, utm_campaign: undefined }), 'https://a.com/');
  });
  await t.test('does not overwrite by default', () => assert.equal(E.mergeUtm('https://a.com/?utm_source=old', { utm_source: 'new' }), 'https://a.com/?utm_source=old'));
  await t.test('overwrite option collapses duplicate utm params', () => {
    assert.equal(E.mergeUtm('https://a.com/?utm_source=old', { utm_source: 'new' }, { overwrite: true }), 'https://a.com/?utm_source=new');
    assert.equal(E.mergeUtm('https://a.com/?utm_source=old1&utm_source=old2', { utm_source: 'new' }, { overwrite: true }), 'https://a.com/?utm_source=new');
  });
  await t.test('encodes values', () => assert.equal(E.mergeUtm('https://a.com/', { utm_campaign: 'a b&c=1#2' }), 'https://a.com/?utm_campaign=a+b%26c%3D1%232'));
  await t.test('ignores unknown keys', () => assert.equal(E.mergeUtm('https://a.com/', { foo: 'bar' }), 'https://a.com/'));
  await t.test('handles null utm and opts safely', () => assert.equal(E.mergeUtm('https://a.com/', null, null), 'https://a.com/'));
  await t.test('rejects invalid and unsafe urls', () => {
    assert.throws(() => E.mergeUtm('', { utm_source: 'x' }), TypeError);
    assert.throws(() => E.mergeUtm('not-a-url', { utm_source: 'x' }), TypeError);
    assert.throws(() => E.mergeUtm('javascript:alert(1)', { utm_source: 'x' }), /unsafe url protocol/);
    assert.throws(() => E.mergeUtm('ftp://example.com', { utm_source: 'x' }), /unsafe url protocol/);
  });
});

test('resolveLink', async t => {
  const now = '2026-12-27T00:00:00Z';
  const base = { url: 'https://a.com/' };
  await t.test('plain redirect tracks click', () => assert.deepEqual(E.resolveLink(base, { now }), { outcome: 'redirect', destination: 'https://a.com/', trackClick: true }));
  await t.test('disabled', () => assert.equal(E.resolveLink({ ...base, disabled: true }, { now }).reason, 'disabled'));
  await t.test('expired', () => assert.equal(E.resolveLink({ ...base, expiresAt: '2026-12-26T00:00:00Z' }, { now }).reason, 'expired'));
  await t.test('epoch 0 expiresAt is treated as expired', () => assert.equal(E.resolveLink({ ...base, expiresAt: 0 }, { now }).reason, 'expired'));
  await t.test('not yet expired', () => assert.equal(E.resolveLink({ ...base, expiresAt: '2026-12-28T00:00:00Z' }, { now }).outcome, 'redirect'));
  await t.test('expiry boundary is expired', () => assert.equal(E.resolveLink({ ...base, expiresAt: now }, { now }).reason, 'expired'));
  await t.test('click limit reached and zero limit', () => {
    assert.equal(E.resolveLink({ ...base, clickLimit: 3, clicks: 3 }, { now }).reason, 'click-limit');
    assert.equal(E.resolveLink({ ...base, clickLimit: 0, clicks: 0 }, { now }).reason, 'click-limit');
  });
  await t.test('click limit not reached', () => assert.equal(E.resolveLink({ ...base, clickLimit: 3, clicks: 2 }, { now }).outcome, 'redirect'));
  await t.test('password required', () => assert.equal(E.resolveLink({ ...base, passwordHash: 'h' }, { now }).reason, 'password-required'));
  await t.test('wrong password', () => assert.equal(E.resolveLink({ ...base, passwordHash: 'h' }, { now, passwordHash: 'x' }).reason, 'wrong-password'));
  await t.test('right password', () => assert.equal(E.resolveLink({ ...base, passwordHash: 'h' }, { now, passwordHash: 'h' }).outcome, 'redirect'));
  await t.test('full rule priority order: disabled > expired > click-limit > password > redirect', () => {
    assert.equal(E.resolveLink({ ...base, disabled: true, expiresAt: '2026-01-01T00:00:00Z', clickLimit: 1, clicks: 1, passwordHash: 'h' }, { now }).reason, 'disabled');
    assert.equal(E.resolveLink({ ...base, expiresAt: '2026-01-01T00:00:00Z', clickLimit: 1, clicks: 1, passwordHash: 'h' }, { now }).reason, 'expired');
    assert.equal(E.resolveLink({ ...base, clickLimit: 1, clicks: 1, passwordHash: 'h' }, { now }).reason, 'click-limit');
  });
  await t.test('blocked never tracks', () => assert.equal(E.resolveLink({ ...base, disabled: true }, { now }).trackClick, false));
  await t.test('rejects invalid dates, click limits, and link objects', () => {
    assert.throws(() => E.resolveLink(null, { now }), TypeError);
    assert.throws(() => E.resolveLink(base, { now: 'not-a-date' }), /invalid current time/);
    assert.throws(() => E.resolveLink({ ...base, expiresAt: 'not-a-date' }, { now }), /invalid expiresAt/);
    assert.throws(() => E.resolveLink({ ...base, clickLimit: -1 }, { now }), /invalid clickLimit/);
    assert.throws(() => E.resolveLink({ ...base, clickLimit: NaN }, { now }), /invalid clickLimit/);
    assert.throws(() => E.resolveLink({ ...base, clickLimit: 1.5 }, { now }), /invalid clickLimit/);
    assert.throws(() => E.resolveLink({ ...base, clickLimit: 5, clicks: -1 }, { now }), /invalid clicks/);
    assert.throws(() => E.resolveLink({ url: '' }, { now }), /invalid destination url/);
  });
  await t.test('hashPassword is salted, stable, validates args, and works without Web Crypto', async () => {
    const a = await E.hashPassword('pw', 's1');
    const b = await E.hashPassword('pw', 's1');
    const c = await E.hashPassword('pw', 's2');
    assert.equal(a, b);
    assert.notEqual(a, c);
    assert.equal(a.length, 64);
    assert.ok(!a.includes('pw'));

    await assert.rejects(() => E.hashPassword('', 's1'), /password/);
    await assert.rejects(() => E.hashPassword('pw', ''), /salt/);

    // Simulate missing globalThis.crypto.subtle and verify pure-JS SHA-256 fallback matches Web Crypto
    const origCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const fallbackDigest = await E.hashPassword('pw', 's1');
      assert.equal(fallbackDigest, a);
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: origCrypto, configurable: true });
    }
  });
});

test('events and analytics', async t => {
  const link = { id: 'L1', url: 'https://a.com/' };
  const ok = { trackClick: true };
  const no = { trackClick: false };
  await t.test('records click with defaults and trims blank metadata', () => {
    const res = E.recordClick([], link, { id: 'v1', ts: '2026-12-20T10:00:00Z', referrer: '   ' }, ok);
    assert.equal(res.length, 1);
    assert.equal(res[0].referrer, 'Direct');
    assert.equal(res[0].country, 'Unknown');
    assert.equal(res[0].device, 'Unknown');
  });
  await t.test('blocked not recorded', () => assert.equal(E.recordClick([], link, { id: 'v1', ts: '2026-12-20T10:00:00Z' }, no).length, 0));
  await t.test('duplicate visit id ignored', () => {
    const e = E.recordClick([], link, { id: 'v1', ts: '2026-12-20T10:00:00Z' }, ok);
    assert.equal(E.recordClick(e, link, { id: 'v1', ts: '2026-12-20T10:00:00Z' }, ok).length, 1);
  });
  await t.test('does not mutate input', () => {
    const e = [];
    E.recordClick(e, link, { id: 'v', ts: '2026-12-20T10:00:00Z' }, ok);
    assert.equal(e.length, 0);
  });
  await t.test('recordClick rejects invalid timestamp or missing ids on tracked click', () => {
    assert.throws(() => E.recordClick([], link, { id: 'v1', ts: 'bad-ts' }, ok), /invalid timestamp/);
    assert.throws(() => E.recordClick([], null, { id: 'v1', ts: '2026-12-20T10:00:00Z' }, ok), /invalid link or visit/);
  });

  const rng = E.seededRng(7);
  const events = Array.from({ length: 200 }, (_, i) => ({
    id: 'e' + i,
    linkId: i % 2 ? 'A' : 'B',
    ts: new Date(Date.UTC(2026, 11, 1) + Math.floor(rng() * 20 * 86400000)).toISOString(),
    referrer: ['Google', 'X', 'Direct'][i % 3],
  }));
  const range = { from: '2026-12-01T00:00:00Z', to: '2026-12-21T00:00:00Z' };

  await t.test('bucket total equals event count', () => assert.equal(E.aggregateClicks(events, range).reduce((s, b) => s + b.count, 0), 200));
  await t.test('zero buckets included', () => assert.equal(E.aggregateClicks([], range).length, 20));
  await t.test('link filter totals add up', () => {
    const a = E.aggregateClicks(events, { ...range, linkId: 'A' }).reduce((s, b) => s + b.count, 0);
    const b = E.aggregateClicks(events, { ...range, linkId: 'B' }).reduce((s, b) => s + b.count, 0);
    assert.equal(a + b, 200);
  });
  await t.test('events outside range and invalid timestamps excluded safely', () => {
    const mixed = [{ ts: '2026-11-01T00:00:00Z' }, { ts: 'invalid-date' }, null, { ts: '2026-12-21T00:00:00Z' }, { ts: '2026-12-05T00:00:00Z' }];
    assert.equal(E.aggregateClicks(mixed, range).reduce((s, b) => s + b.count, 0), 1);
  });
  await t.test('timezone shifts day boundary', () => {
    const e = [{ ts: '2026-12-01T20:00:00Z' }];
    const utc = E.aggregateClicks(e, { from: '2026-12-01T00:00:00Z', to: '2026-12-03T00:00:00Z' });
    const ist = E.aggregateClicks(e, { from: '2026-12-01T00:00:00Z', to: '2026-12-03T00:00:00Z', tzOffsetMinutes: 330 });
    assert.equal(utc[0].count, 1);
    assert.equal(ist[0].count, 0);
    assert.equal(ist[1].count, 1);
  });
  await t.test('invalid range or timezone throws', () => {
    assert.throws(() => E.aggregateClicks([], { from: range.to, to: range.from }), /invalid range/);
    assert.throws(() => E.aggregateClicks([], { from: range.from, to: range.from }), /invalid range/);
    assert.throws(() => E.aggregateClicks([], { from: 'bad', to: range.to }), /invalid range/);
    assert.throws(() => E.aggregateClicks([], { ...range, tzOffsetMinutes: NaN }), /invalid timezone/);
    assert.throws(() => E.aggregateClicks([], { ...range, tzOffsetMinutes: 900 }), /invalid timezone/);
  });
  await t.test('topBy ranks, tie-breaks, handles empty/negative limits', () => {
    assert.deepEqual(E.topBy([{ r: 'b' }, { r: 'a' }, { r: 'a' }, { r: 'c' }, { r: 'c' }], 'r', 2), [{ name: 'a', count: 2 }, { name: 'c', count: 2 }]);
    assert.deepEqual(E.topBy([], 'r', 5), []);
    assert.deepEqual(E.topBy([{ r: 'a' }], 'r', 0), []);
    assert.deepEqual(E.topBy([{ r: 'a' }], 'r', -1), []);
    assert.deepEqual(E.topBy([{ r: '  ' }, {}], 'r', 5), [{ name: 'Unknown', count: 2 }]);
    assert.throws(() => E.topBy([], ''), /invalid key/);
  });
  await t.test('seededRng deterministic for numbers and strings, rejects invalid seeds', () => {
    assert.equal(E.seededRng(1)(), E.seededRng(1)());
    assert.equal(E.seededRng('alpha')(), E.seededRng('alpha')());
    assert.notEqual(E.seededRng('alpha')(), E.seededRng('beta')());
    assert.throws(() => E.seededRng(NaN), TypeError);
    assert.throws(() => E.seededRng({}), TypeError);
  });
});

test('history', async t => {
  const add = n => ({ label: 'add' + n, apply: s => [...s, n], revert: s => s.filter(x => x !== n) });
  await t.test('execute then undo', () => {
    const h = E.createHistory();
    const s = h.execute([], add(1));
    assert.deepEqual(s, [1]);
    assert.deepEqual(h.undo(s), []);
  });
  await t.test('redo restores', () => {
    const h = E.createHistory();
    let s = h.execute([], add(1));
    s = h.undo(s);
    assert.equal(h.redoSize, 1);
    assert.deepEqual(h.redo(s), [1]);
  });
  await t.test('new action clears redo', () => {
    const h = E.createHistory();
    let s = h.execute([], add(1));
    s = h.undo(s);
    s = h.execute(s, add(2));
    assert.equal(h.canRedo, false);
    assert.equal(h.redoSize, 0);
  });
  await t.test('limit bounds stack and limit=0 tracks no undo', () => {
    const h = E.createHistory(3);
    let s = [];
    for (let i = 0; i < 5; i++) s = h.execute(s, add(i));
    assert.equal(h.size, 3);
    const h0 = E.createHistory(0);
    assert.deepEqual(h0.execute([], add(1)), [1]);
    assert.equal(h0.size, 0);
    assert.equal(h0.canUndo, false);
  });
  await t.test('batch is one undo and clear resets stacks', () => {
    const h = E.createHistory();
    const b = h.batch('bulk', [add(1), add(2), add(3)]);
    let s = h.execute([], b);
    assert.deepEqual(s, [1, 2, 3]);
    assert.deepEqual(h.undo(s), []);
    assert.equal(h.size, 0);
    assert.equal(h.canRedo, true);
    h.clear();
    assert.equal(h.canRedo, false);
  });
  await t.test('undo and redo on empty are safe', () => {
    const h = E.createHistory();
    assert.deepEqual(h.undo([9]), [9]);
    assert.deepEqual(h.redo([9]), [9]);
  });
  await t.test('error handling preserves stack consistency', () => {
    const h = E.createHistory();
    let s = h.execute([], add(1));
    const failingApply = { label: 'boom', apply: () => { throw new Error('apply fail'); }, revert: x => x };
    assert.throws(() => h.execute(s, failingApply), /apply fail/);
    assert.equal(h.size, 1);
    assert.equal(h.canRedo, false);

    const failingRevert = { label: 'bad-revert', apply: x => [...x, 2], revert: () => { throw new Error('revert fail'); } };
    s = h.execute(s, failingRevert);
    assert.equal(h.size, 2);
    assert.throws(() => h.undo(s), /revert fail/);
    assert.equal(h.size, 2);
    assert.equal(h.canRedo, false);
  });
  await t.test('validates history limit and command shapes', () => {
    assert.throws(() => E.createHistory(-1), RangeError);
    assert.throws(() => E.createHistory(NaN), RangeError);
    assert.throws(() => E.createHistory(1.5), RangeError);
    const h = E.createHistory();
    assert.throws(() => h.execute([], null), TypeError);
    assert.throws(() => h.batch('bad', 'not-array'), TypeError);
    assert.throws(() => h.batch('bad', [{}]), TypeError);
  });
});

test('module interactions: end-to-end link lifecycle and analytics', async () => {
  const normalized = E.normalizeUrl('example.com/launch?ref=home#hero');
  assert.equal(normalized.ok, true);
  const destination = E.mergeUtm(normalized.url, { utm_source: 'shortline', utm_campaign: 'spring 26' });
  assert.equal(destination, 'https://example.com/launch?ref=home&utm_source=shortline&utm_campaign=spring+26#hero');

  const rng = E.seededRng('shortline-demo');
  const slug = E.generateSlug(rng, [{ domain: 'sl.ink', slug: 'taken' }], 'sl.ink');
  assert.equal(E.validateSlug(slug, [], 'sl.ink').ok, true);

  const pwHash = await E.hashPassword('s3cr3t', 'salt-1');
  const link = { id: 'lnk-1', url: destination, clickLimit: 2, clicks: 0, passwordHash: pwHash };

  const blocked = E.resolveLink(link, { now: '2026-12-20T10:00:00Z' });
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.reason, 'password-required');

  const allowed = E.resolveLink(link, { now: '2026-12-20T10:00:00Z', passwordHash: await E.hashPassword('s3cr3t', 'salt-1') });
  assert.equal(allowed.outcome, 'redirect');

  let events = [];
  events = E.recordClick(events, link, { id: 'v1', ts: '2026-12-20T10:00:00Z', referrer: 'GitHub', device: 'Desktop' }, blocked);
  assert.equal(events.length, 0);
  events = E.recordClick(events, link, { id: 'v2', ts: '2026-12-20T10:00:00Z', referrer: 'GitHub', device: 'Desktop' }, allowed);
  assert.equal(events.length, 1);

  const daily = E.aggregateClicks(events, { from: '2026-12-19T00:00:00Z', to: '2026-12-22T00:00:00Z', linkId: 'lnk-1' });
  assert.deepEqual(daily.map(d => d.count), [0, 1, 0]);
  assert.deepEqual(E.topBy(events, 'referrer'), [{ name: 'GitHub', count: 1 }]);
});
