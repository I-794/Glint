// Glint Pro: share links kept against an account. The share itself is still a
// folder in Blob that anyone with the owner key can delete; this adds one
// Postgres row per link for a signed-in maker, which gives two things:
//
//   - "Your links" follows the person to any browser they sign in on
//     (GET /api/share-mine hands back each link with its owner key, which the
//     server can always work out again from the id).
//   - A view count (POST /api/share-view, sent by the viewer page once per
//     visit). Counting starts for every account link; reading the numbers is
//     a Glint Pro perk.
//
// All of it is on only when accounts are (a Clerk key and a database).
// Nothing here can block or break plain share links: the callers in
// _share-commit / _share-delete / _share-sweep treat a failure as "no account".
import { ApiError, parseBody } from './_shared.js';
import { accountConfig, readBearer, runSql, useCredits, userFromToken } from './_account.js';
import { requireEnabled, store, checkKey, keyFor, readManifest, sendError, siteOrigin } from './_share.js';
import { normalizeManifest, isShareId, isExpired } from '../src/share/share-core.js';

export const MAX_LINKS = 50;      // what "Your links" shows, and one claim call takes
const KINDS = ['image', 'tour', 'compare', 'roll', 'pins'];

// The name the editor's panel uses: a gallery is the Roll's or a page's Pins.
export function linkKind(manifest) {
  if (manifest.kind !== 'gallery') return manifest.kind;
  return manifest.gallery && manifest.gallery.source === 'pins' ? 'pins' : 'roll';
}

// ── store ────────────────────────────────────────────────────────────────────

const memory = new Map();   // id -> row (tests)
export function memoryLinks() { return memory; }

const INSERT = `insert into share_links (id, user_id, kind, title, created_at, expires_at)
  values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing`;
const LIST = `select id, kind, title, created_at, expires_at, views from share_links
  where user_id = $1 order by created_at desc limit ${MAX_LINKS}`;
const KNOWN = 'select id from share_links where id = any($1::text[])';
const VIEW = 'update share_links set views = views + 1, last_viewed_at = now() where id = $1';
const REMOVE = 'delete from share_links where id = $1';
const REMOVE_EXPIRED = 'delete from share_links where expires_at is not null and expires_at < now()';

const isoOrNull = (v) => {
  const t = v instanceof Date ? v.getTime() : Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

async function insertLink(cfg, userId, manifest) {
  const row = {
    id: manifest.id,
    user_id: userId,
    kind: KINDS.includes(linkKind(manifest)) ? linkKind(manifest) : 'image',
    title: String(manifest.title || '').slice(0, 120),
    created_at: isoOrNull(manifest.createdAt) || new Date().toISOString(),
    expires_at: isoOrNull(manifest.expiresAt),
  };
  if (cfg.memory) { if (!memory.has(row.id)) memory.set(row.id, { ...row, views: 0 }); return; }
  await runSql(cfg, INSERT, [row.id, row.user_id, row.kind, row.title, row.created_at, row.expires_at]);
}

async function listLinks(cfg, userId) {
  if (cfg.memory) {
    return [...memory.values()].filter((r) => r.user_id === userId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, MAX_LINKS);
  }
  return runSql(cfg, LIST, [userId]);
}

async function knownIds(cfg, ids) {
  if (!ids.length) return new Set();
  if (cfg.memory) return new Set(ids.filter((id) => memory.has(id)));
  return new Set((await runSql(cfg, KNOWN, [ids])).map((r) => r.id));
}

// ── what the other share routes call ─────────────────────────────────────────

// Who is making this request, and on which plan? Null when accounts are off,
// nobody is signed in, or the account could not be checked (a share link must
// still publish then, just without the account extras).
export async function shareAccount(req) {
  const cfg = accountConfig();
  if (!cfg.enabled) return null;
  try {
    const user = await userFromToken(cfg, readBearer(req));
    if (!user) return null;
    const usage = await useCredits(cfg, user.id, 0);
    return { cfg, userId: user.id, plan: usage.plan };
  } catch (e) {
    console.error('[share-links] account check failed:', e.message);
    return null;
  }
}

export async function recordLink(account, manifest) {
  if (!account) return false;
  try { await insertLink(account.cfg, account.userId, manifest); return true; } catch (e) { console.error('[share-links] record failed:', e.message); return false; }
}

export async function forgetLink(id) {
  const cfg = accountConfig();
  if (!cfg.enabled) return;
  try {
    if (cfg.memory) memory.delete(id); else await runSql(cfg, REMOVE, [id]);
  } catch (e) { console.error('[share-links] forget failed:', e.message); }
}

export async function forgetExpiredLinks() {
  const cfg = accountConfig();
  if (!cfg.enabled) return;
  try {
    if (cfg.memory) {
      for (const [id, r] of memory) if (r.expires_at && Date.parse(r.expires_at) < Date.now()) memory.delete(id);
    } else await runSql(cfg, REMOVE_EXPIRED, []);
  } catch (e) { console.error('[share-links] expiry cleanup failed:', e.message); }
}

// ── routes ───────────────────────────────────────────────────────────────────

async function signedIn(req) {
  const cfg = accountConfig();
  if (!cfg.enabled) throw new ApiError(501, 'Accounts are not set up.');
  const user = await userFromToken(cfg, readBearer(req));
  if (!user) throw new ApiError(401, 'Sign in first.');
  return { cfg, userId: user.id };
}

// GET /api/share-mine: the signed-in person's links, newest first.
export async function mine(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET') throw new ApiError(405, 'Method not allowed');
    const share = requireEnabled();
    const { cfg, userId } = await signedIn(req);
    const plan = (await useCredits(cfg, userId, 0)).plan;
    const counts = plan === 'pro';
    const origin = siteOrigin(req);
    const links = [];
    for (const r of await listLinks(cfg, userId)) {
      if (!isShareId(r.id)) continue;
      links.push({
        id: r.id,
        kind: KINDS.includes(r.kind) ? r.kind : 'image',
        title: String(r.title || ''),
        url: `${origin}/s/${r.id}`,
        key: await keyFor(share.secret, r.id),
        createdAt: isoOrNull(r.created_at),
        expiresAt: isoOrNull(r.expires_at),
        views: counts ? Math.max(0, Number(r.views) || 0) : null,
      });
    }
    res.status(200).json({ plan, counts, links });
  } catch (e) {
    sendError(res, e);
  }
}

// POST /api/share-claim { links: [{ id, key }] }: links this browser made
// before the person signed in join their account. The owner key proves each
// one; what gets stored comes from the published manifest, not the request.
export async function claim(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') throw new ApiError(405, 'Method not allowed');
    const share = requireEnabled();
    const { cfg, userId } = await signedIn(req);
    const body = parseBody(req);
    const asked = Array.isArray(body.links) ? body.links.slice(0, MAX_LINKS) : [];
    const owned = [];
    for (const l of asked) {
      if (l && isShareId(l.id) && typeof l.key === 'string' && !owned.includes(l.id) && await checkKey(share.secret, l.id, l.key)) owned.push(l.id);
    }
    const have = await knownIds(cfg, owned);
    const st = store(share);
    let claimed = 0;
    const gone = [];
    for (const id of owned) {
      if (have.has(id)) continue;
      const found = await readManifest(st, id);
      let manifest = null;
      try { manifest = found && normalizeManifest(found.manifest, { id }); } catch (e) { manifest = null; }
      if (!manifest || isExpired(manifest)) { gone.push(id); continue; }
      await insertLink(cfg, userId, manifest);
      claimed++;
    }
    res.status(200).json({ claimed, gone });
  } catch (e) {
    sendError(res, e);
  }
}

// POST /api/share-view { id }: the viewer page opened a link. Counts only for
// links kept against an account; says nothing either way.
export async function view(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') throw new ApiError(405, 'Method not allowed');
    let id = '';
    try { id = parseBody(req).id; } catch (e) { id = ''; }
    const cfg = accountConfig();
    if (cfg.enabled && isShareId(id)) {
      try {
        if (cfg.memory) { const r = memory.get(id); if (r) r.views += 1; } else await runSql(cfg, VIEW, [id]);
      } catch (e) { console.error('[share-links] view failed:', e.message); }
    }
    res.status(204).end();
  } catch (e) {
    sendError(res, e);
  }
}
