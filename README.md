# Shortline Engine

A clean-room, dependency-free JavaScript (ES Module) link management engine for **Shortline**, a Clone Hackathon educational build inspired by modern link-management systems. Written from scratch with zero runtime dependencies, no scraped code, and no external bundles or assets.

---

## Table of Contents

- [Project Objectives](#project-objectives)
- [Key Features](#key-features)
- [Architecture Overview](#architecture-overview)
- [Project Directory Structure](#project-directory-structure)
- [Technology Stack](#technology-stack)
- [Module Breakdown](#module-breakdown)
- [Installation and Setup](#installation-and-setup)
- [Usage Examples](#usage-examples)
- [API Reference](#api-reference)
- [Error Handling](#error-handling)
- [Security Considerations](#security-considerations)
- [Testing Instructions](#testing-instructions)
- [Example Outputs](#example-outputs)
- [Limitations](#limitations)
- [Future Improvements](#future-improvements)
- [Contribution Guidelines](#contribution-guidelines)
- [Attribution & Disclosures](#attribution--disclosures)

---

## Project Objectives

Shortline Engine provides the pure, deterministic core business logic required by a URL shortener and link analytics platform:

1. **Validate and normalize destination URLs** safely before storing or redirecting.
2. **Validate, scope, suggest, and generate short slugs** per domain with reserved-word protection.
3. **Merge UTM tracking parameters** cleanly without corrupting existing query strings or URL fragments.
4. **Enforce deterministic link resolution rules** (`disabled > expired > click limit > password > destination`) with salted password hashing.
5. **Track and aggregate click analytics** purely from recorded visit events—ensuring blocked visits never count toward metrics.
6. **Support reversible state edits** via an immutable command-based undo/redo history manager with batch support.

---

## Key Features

- **Zero external dependencies**: Uses standard JavaScript ES Modules and built-in Node.js / Web APIs (`URL`, `URLSearchParams`, `TextEncoder`, `crypto.subtle` with a pure-JS SHA-256 fallback).
- **Strict URL sanitization**: Defaults bare hosts to `https://`, normalizes casing, supports `localhost`, IPv4, IPv6 (`[::1]`), and ports, and rejects unsafe schemes (`javascript:`, `data:`, `vbscript:`, `file:`, `ftp:`, `mailto:`, etc.), embedded credentials, control characters, and malformed hostnames.
- **Per-domain slug validation**: Case-insensitive collision detection per domain, reserved keyword blocking, self-edit exemption (`selfId`), length-safe slug suggestions, and deterministic PRNG-based slug generation.
- **Safe UTM merging**: Preserves existing query parameters and URL `#fragments`, skips blank values, optionally overwrites existing UTM keys, and rejects non-HTTP(S) URLs.
- **Deterministic link resolution**: Enforces strict rule precedence, validates expiration timestamps and click limits, compares password hashes in constant time, and provides a pure-JS SHA-256 fallback when Web Crypto is unavailable.
- **Event-driven analytics**: Deduplicates clicks by visit ID, ignores blocked visits, fills empty daily buckets with `0` across configurable UTC timezone offsets, and ranks dimensions (`referrer`, `country`, `device`, etc.) deterministically.
- **Command-pattern undo/redo**: Bounded undo/redo stacks with atomic error handling (failed commands never corrupt history) and multi-command batches.

---

## Architecture Overview

Every module is stateless and side-effect-free (except the explicitly stateful closure returned by `createHistory`). All functions operate on plain JavaScript objects and arrays, returning new values without mutating inputs.

```text
                  +------------------+
                  |  src/index.mjs   |  (Public barrel exports)
                  +--------+---------+
                           |
   +-----------+-----------+-----------+-----------+-----------+
   |           |           |           |           |           |
   v           v           v           v           v           v
url.mjs    slug.mjs     utm.mjs   resolve.mjs  events.mjs  history.mjs
   |           |           |           |           |           |
normalize  validate/   mergeUtm    resolveLink  recordClick  createHistory
  Url     generateSlug             hashPassword aggregateClicks execute/undo
                                                 topBy / rng   redo/batch
```

### Typical Data Flow

1. **Link Creation**: `normalizeUrl(rawUrl)` validates the destination -> `mergeUtm(url, utm)` appends campaign parameters -> `validateSlug` / `generateSlug` assigns a unique domain slug -> `hashPassword(pw, salt)` secures optional password protection -> `history.execute(...)` records the change.
2. **Link Visit & Analytics**: `resolveLink(link, ctx)` evaluates rules -> `recordClick(events, link, visit, decision)` appends an event only when `decision.trackClick === true` -> `aggregateClicks` and `topBy` compute all dashboard metrics directly from stored events.

---

## Project Directory Structure

```text
shortline-engine/
├── src/
│   ├── index.mjs        # Re-exports all public APIs from the engine modules
│   ├── url.mjs          # URL normalization and security validation
│   ├── slug.mjs         # Slug validation, suggestions, and deterministic generation
│   ├── utm.mjs          # UTM query parameter merging
│   ├── resolve.mjs      # Link rule resolution and salted SHA-256 password hashing
│   ├── events.mjs       # Click recording, daily aggregation, ranking, and seeded PRNG
│   └── history.mjs      # Command-based undo/redo history stack with batching
├── test/
│   └── engine.test.mjs  # Node.js test suite covering unit, edge, security, and integration tests
├── package.json         # Package manifest (ESM, node --test script, zero dependencies)
├── README.md            # Project documentation
├── AI_DISCLOSURE.md     # Clean-room & AI assistance disclosure
└── .gitignore           # Git exclusions for local artifacts and environment files
```

---

## Technology Stack

- **Language**: JavaScript (ES Modules, `.mjs`), type-checked with JSDoc `// @ts-check`
- **Runtime**: Node.js `>=20` (verified on `v24.13.0`)
- **Cryptography**: Web Crypto API (`globalThis.crypto.subtle.digest`) with a pure-JS RFC 6234 SHA-256 fallback
- **Testing**: Built-in Node.js test runner (`node --test`) and `node:assert/strict`
- **Dependencies**: None (`0` runtime dependencies, `0` dev dependencies)

---

## Module Breakdown

| Module | Responsibility | Key Exports |
| --- | --- | --- |
| [`src/url.mjs`](src/url.mjs) | Normalizes and validates HTTP/HTTPS destination URLs | `normalizeUrl` |
| [`src/slug.mjs`](src/slug.mjs) | Validates slugs, checks domain collisions, suggests & generates slugs | `RESERVED`, `validateSlug`, `suggestSlugs`, `generateSlug` |
| [`src/utm.mjs`](src/utm.mjs) | Merges standard `utm_*` parameters into HTTP/HTTPS URLs | `UTM_KEYS`, `mergeUtm` |
| [`src/resolve.mjs`](src/resolve.mjs) | Evaluates redirect rules in priority order and hashes passwords | `resolveLink`, `hashPassword` |
| [`src/events.mjs`](src/events.mjs) | Records valid clicks, aggregates daily series, ranks dimensions, seeded PRNG | `recordClick`, `aggregateClicks`, `topBy`, `seededRng` |
| [`src/history.mjs`](src/history.mjs) | Manages bounded undo/redo stacks and atomic command batches | `createHistory` |
| [`src/index.mjs`](src/index.mjs) | Unified entry point re-exporting all module exports | `*` from all modules |

---

## Installation and Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/SARUKKESH-M/SHORTLINE-ENGINE.git
   cd SHORTLINE-ENGINE
   ```

2. Verify Node.js 20 or newer is installed:

   ```bash
   node --version
   ```

3. Run the test suite (no `npm install` required):

   ```bash
   npm test
   ```

---

## Usage Examples

### 1. Normalizing a URL and Merging UTM Parameters

```js
import { normalizeUrl, mergeUtm } from './src/index.mjs';

const result = normalizeUrl('example.com/pricing?plan=pro#faq');
if (!result.ok) {
  throw new Error(`Invalid URL: ${result.error}`);
}

const trackedUrl = mergeUtm(result.url, {
  utm_source: 'newsletter',
  utm_medium: 'email',
  utm_campaign: 'spring launch',
});
// -> 'https://example.com/pricing?plan=pro&utm_source=newsletter&utm_medium=email&utm_campaign=spring+launch#faq'
```

### 2. Validating, Suggesting, and Generating Slugs

```js
import { validateSlug, generateSlug, seededRng } from './src/index.mjs';

const existingLinks = [
  { id: '1', domain: 'sl.ink', slug: 'launch' },
  { id: '2', domain: 'sl.ink', slug: 'launch-2' },
];

const check = validateSlug('Launch', existingLinks, 'sl.ink');
// -> { ok: false, error: 'taken', suggestions: ['Launch-3', 'Launch-4', 'Launch-5'] }

const editingSelf = validateSlug('Launch', existingLinks, 'sl.ink', '1');
// -> { ok: true, slug: 'Launch' }

const randomSlug = generateSlug(seededRng(42), existingLinks, 'sl.ink', 7);
// -> deterministic 7-character free slug
```

### 3. Password-Protected Link Resolution & Click Recording

```js
import { hashPassword, resolveLink, recordClick, aggregateClicks, topBy } from './src/index.mjs';

const salt = 'link-1-salt';
const passwordHash = await hashPassword('open-sesame', salt);

const link = {
  id: 'lnk-1',
  url: 'https://example.com/docs',
  expiresAt: '2027-01-01T00:00:00Z',
  clickLimit: 100,
  clicks: 12,
  passwordHash,
};

const attemptHash = await hashPassword('open-sesame', salt);
const decision = resolveLink(link, {
  now: '2026-12-27T12:00:00Z',
  passwordHash: attemptHash,
});
// -> { outcome: 'redirect', destination: 'https://example.com/docs', trackClick: true }

let events = [];
events = recordClick(
  events,
  link,
  { id: 'visit-1', ts: '2026-12-27T12:00:00Z', referrer: 'GitHub', country: 'IN', device: 'Desktop' },
  decision
);

const daily = aggregateClicks(events, {
  from: '2026-12-26T00:00:00Z',
  to: '2026-12-28T00:00:00Z',
  tzOffsetMinutes: 330,
  linkId: 'lnk-1',
});

const topReferrers = topBy(events, 'referrer', 5);
```

### 4. Undo/Redo History Management

```js
import { createHistory } from './src/index.mjs';

const history = createHistory(20);
const addTag = tag => ({
  label: `add:${tag}`,
  apply: list => [...list, tag],
  revert: list => list.filter(t => t !== tag),
});

let tags = [];
tags = history.execute(tags, history.batch('init-tags', [addTag('promo'), addTag('q4')]));
// tags -> ['promo', 'q4'], history.size -> 1

tags = history.undo(tags);
// tags -> [], history.canRedo -> true

tags = history.redo(tags);
// tags -> ['promo', 'q4']
```

---

## API Reference

### `src/url.mjs`

#### `normalizeUrl(raw)`
- **Parameters**: `raw` (`string`) — Raw destination URL input.
- **Returns**: `{ ok: true, url: string } | { ok: false, error: string }`
- **Behavior**:
  - Trims leading/trailing whitespace; defaults scheme-less hosts (including `host:port`) to `https://`.
  - Allows `http:` and `https:` protocols only.
  - Supports `localhost`, IPv4, IPv6 literals (e.g., `[::1]`, `[2001:db8::1]`), and domain names with valid DNS labels.
  - Error codes: `'empty'`, `'whitespace'`, `'unsafe-scheme'`, `'credentials'`, `'invalid-host'`, `'invalid'`.

---

### `src/slug.mjs`

#### `RESERVED`
`['api', 'app', 'admin', 'login', 'logout', 'settings', 'dashboard', 'analytics', 'links', 'r', 'static', 'assets', 'help']`

#### `validateSlug(slug, links = [], domain = '', selfId)`
- **Parameters**:
  - `slug` (`string`): Candidate short slug (2–32 chars, `/^[a-z0-9][a-z0-9_-]{1,31}$/i`).
  - `links` (`Array<{ domain: string, slug: string, id?: string }>`): Existing links to check for collisions.
  - `domain` (`string`): Target domain (compared case-insensitively after trimming).
  - `selfId` (`string | number | undefined`): Optional ID of the link being edited so it does not collide with itself.
- **Returns**: `{ ok: true, slug: string } | { ok: false, error: string, suggestions?: string[] }`
- **Error codes**: `'empty'`, `'too-short'`, `'too-long'`, `'bad-characters'`, `'reserved'`, `'taken'`.

#### `suggestSlugs(base, links = [], domain = '', count = 3)`
- Generates up to `count` unused, non-reserved slugs formatted as `<base>-2`, `<base>-3`, ..., truncating `base` when needed so suggestions never exceed 32 characters.

#### `generateSlug(rng, links = [], domain = '', length = 7)`
- Generates a valid, non-colliding slug of `length` (`2..32` integer) using unambiguous characters `abcdefghijkmnpqrstuvwxyz23456789` and an `rng()` function returning finite values in `[0, 1)`.
- Retries up to 50 times to avoid reserved/taken collisions before throwing `Error('could not generate a free slug')`.

---

### `src/utm.mjs`

#### `UTM_KEYS`
`['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']`

#### `mergeUtm(url, utm = {}, opts = {})`
- **Parameters**:
  - `url` (`string`): Valid `http:` or `https:` URL.
  - `utm` (`Record<string, string | number | boolean | undefined | null>`): UTM key-value pairs; unknown keys and blank/nullish values are ignored.
  - `opts` (`{ overwrite?: boolean }`): When `overwrite` is `true`, existing UTM parameters (including duplicates) are replaced.
- **Returns**: `string` — Updated URL with existing query parameters and `#fragment` preserved.
- **Throws**: `TypeError` for invalid URLs; `Error` for non-HTTP(S) protocols.

---

### `src/resolve.mjs`

#### `resolveLink(link, ctx = {})`
- **Parameters**:
  - `link`: `{ url: string, disabled?: boolean, expiresAt?: string | number | Date | null, clickLimit?: number | null, clicks?: number, passwordHash?: string | null }`
  - `ctx`: `{ now?: string | number | Date, passwordHash?: string | null }` (`now` defaults to `Date.now()`)
- **Rule Priority**: `disabled > expired > click-limit > password > destination`
- **Returns**:
  - `{ outcome: 'redirect', destination: string, trackClick: true }`
  - `{ outcome: 'blocked', reason: 'disabled' | 'expired' | 'click-limit' | 'password-required' | 'wrong-password', trackClick: false }`
- **Throws**: `Error` / `TypeError` if `link`, `ctx.now`, `expiresAt`, `clickLimit`, `clicks`, or `link.url` is malformed/invalid.

#### `hashPassword(password, salt)`
- **Parameters**: `password` (`string`, non-empty), `salt` (`string`, non-empty).
- **Returns**: `Promise<string>` — 64-character lowercase hexadecimal salted SHA-256 digest of `${salt}:${password}`. Uses `globalThis.crypto.subtle.digest` when available and falls back to pure-JS SHA-256 otherwise.

---

### `src/events.mjs`

#### `recordClick(events, link, visit, decision)`
- Appends `{ id, linkId, ts, referrer, country, device }` to a new array when `decision?.trackClick` is truthy and `visit.id` has not already been recorded. Never mutates `events`. Defaults blank metadata to `'Direct'` (`referrer`) and `'Unknown'` (`country`, `device`).

#### `aggregateClicks(events, range)`
- **Parameters**:
  - `events`: Array of `{ ts: string, linkId?: string }`.
  - `range`: `{ from: string | number | Date, to: string | number | Date, tzOffsetMinutes?: number, linkId?: string }` (`tzOffsetMinutes` must be between `-840` and `840`).
- **Returns**: `Array<{ start: string, count: number }>` — Chronological local-day buckets with zero-filled gaps. Invalid event timestamps are safely skipped.

#### `topBy(events, key, n = 5)`
- Counts events grouped by `e[key]` (blank/missing values become `'Unknown'`), sorted by descending count then alphabetically by name, returning up to `n` entries `{ name, count }`.

#### `seededRng(seed = 0)`
- Deterministic Mulberry32 PRNG accepting finite numeric seeds or string seeds (FNV-1a hashed).

---

### `src/history.mjs`

#### `createHistory(limit = 20)`
- **Parameters**: `limit` (`number`) — Non-negative integer or `Infinity`.
- **Methods & Getters**:
  - `execute(state, cmd)` — Runs `cmd.apply(state)`, pushes `cmd` onto the undo stack (evicting oldest beyond `limit`), and clears the redo stack.
  - `undo(state)` — Reverts the most recent command and moves it to the redo stack; returns `state` if empty.
  - `redo(state)` — Re-applies the most recent undone command and moves it back to the undo stack; returns `state` if empty.
  - `batch(label, cmds)` — Combines an array of commands into a single composite command whose `revert` runs in reverse order.
  - `clear()` — Empties both undo and redo stacks.
  - `canUndo` (`boolean`), `canRedo` (`boolean`), `size` (`number`), `redoSize` (`number`).

---

## Error Handling

The engine separates **expected user validation outcomes** from **invalid programmatic inputs**:

- **Structured Result Objects** (`normalizeUrl`, `validateSlug`, `resolveLink`):
  Return `{ ok: false, error, ... }` or `{ outcome: 'blocked', reason, trackClick: false }` for user-facing validation and rule blocks so callers can render actionable messages without `try/catch` overhead.
- **Thrown Exceptions** (`generateSlug`, `mergeUtm`, `resolveLink` invalid config, `hashPassword`, `recordClick` invalid tracked visit, `aggregateClicks`, `topBy`, `seededRng`, `createHistory`):
  Throw `TypeError`, `RangeError`, or `Error` when given malformed configuration, out-of-bounds parameters, invalid timestamps/ranges, or broken command objects—preventing silent corruption such as bypassed expirations, broken click limits, or corrupted undo stacks.

---

## Security Considerations

- **Scheme & Injection Defense**: `normalizeUrl` and `mergeUtm` allow only `http:` and `https:` protocols, blocking `javascript:`, `data:`, `vbscript:`, `file:`, `mailto:`, `tel:`, protocol-relative (`//`), and control-character (`\x00-\x1f`, `\x7f`) payloads.
- **Credential Stripping Prevention**: URLs containing userinfo (`user:pw@host`, `user@host`, `:pw@host`, or `@host` in the authority) are rejected to prevent open-redirect phishing and credential leakage.
- **Hostname Validation**: Rejects empty/malformed DNS labels (`.com`, `a..b`, `-bad.com`, `bad-.com`, trailing dots) while legitimately supporting `localhost`, IPv4, and bracketed IPv6 literals.
- **Password Hashing & Comparison**: `hashPassword` enforces non-empty passwords and salts, computes salted SHA-256 via Web Crypto (with pure-JS SHA-256 fallback for environments without `crypto.subtle`), and `resolveLink` compares digests with a constant-time byte loop.
  > **Note**: Salted SHA-256 is intentionally used here for zero-dependency educational demonstration. A production authentication system should use an adaptive password-hashing function such as Argon2id, scrypt, or bcrypt.

---

## Testing Instructions

Run the complete test suite using Node.js (`v20+`):

```bash
node --version
npm test
```

The test suite in [`test/engine.test.mjs`](test/engine.test.mjs) uses Node's built-in `node --test` runner and covers **119 test cases** across:
- URL normalization (IPv4, IPv6, localhost, ports, unsafe schemes, credentials, malformed hosts, control chars)
- Slug validation, domain-scoped case-insensitive uniqueness, self-editing, max-length suggestions, and RNG/length boundary checks
- UTM merging, duplicate parameter collapsing, fragment preservation, encoding, and invalid URL rejection
- Link resolution rule priority, boundary timestamps, invalid config rejection, constant-time password verification, and Web Crypto fallback
- Click deduplication, blocked-visit exclusion, timezone-aware bucketing, invalid timestamp resilience, ranking tie-breaks, and seeded PRNG determinism
- Undo/redo stack limits, batch atomicity, and error-safe stack consistency
- End-to-end multi-module lifecycle integration

---

## Example Outputs

```js
normalizeUrl('example.com:8080?x=1#top')
// { ok: true, url: 'https://example.com:8080/?x=1#top' }

normalizeUrl('http://user:pw@example.com')
// { ok: false, error: 'credentials' }

validateSlug('API', [], 'sl.ink')
// { ok: false, error: 'reserved' }

resolveLink({ url: 'https://a.com/', disabled: true, expiresAt: '2020-01-01T00:00:00Z' }, { now: '2026-12-27T00:00:00Z' })
// { outcome: 'blocked', reason: 'disabled', trackClick: false }

aggregateClicks(
  [{ ts: '2026-12-01T20:00:00Z', linkId: 'L1' }],
  { from: '2026-12-01T00:00:00Z', to: '2026-12-03T00:00:00Z', tzOffsetMinutes: 330 }
)
// [
//   { start: '2026-11-30T18:30:00.000Z', count: 0 },
//   { start: '2026-12-01T18:30:00.000Z', count: 1 },
//   { start: '2026-12-02T18:30:00.000Z', count: 0 }
// ]
```

---

## Limitations

- **Engine-only library**: This repository contains only the pure JavaScript engine modules and tests—there is no web UI, HTTP server, database adapter, cloud deployment configuration, or production session/auth layer.
- **In-memory data structures**: Links, events, and undo history operate on in-memory arrays and objects supplied by the caller; persistence must be wired by an integrating application.
- **Demo password hashing**: `hashPassword` uses single-pass salted SHA-256 rather than a memory-hard KDF (Argon2/scrypt).
- **No `LICENSE` file**: No software license file is currently present in the repository.

---

## Future Improvements

- Add optional TypeScript declaration files (`.d.ts`) generated from the existing JSDoc annotations.
- Support configurable custom reserved-slug lists per domain.
- Add hourly or weekly aggregation granularities alongside daily buckets in `events.mjs`.
- Support configurable key-stretching (e.g., PBKDF2 via Web Crypto) for stronger client/server password verification.

---

## Contribution Guidelines

1. Fork the repository and create a descriptive feature or fix branch.
2. Keep the codebase dependency-free and clean-room (do not introduce external packages or copied third-party source).
3. Maintain JSDoc `// @ts-check` annotations and pure/immutable module boundaries.
4. Add or update unit tests in [`test/engine.test.mjs`](test/engine.test.mjs) for all behavioral changes.
5. Ensure `npm test` passes completely with zero failures before opening a pull request.

---

## Attribution & Disclosures

- **Repository**: [SARUKKESH-M/SHORTLINE-ENGINE](https://github.com/SARUKKESH-M/SHORTLINE-ENGINE)
- **Project**: Shortline (Clone Hackathon educational build)
- **AI & Clean-Room Disclosure**: See [`AI_DISCLOSURE.md`](AI_DISCLOSURE.md).
