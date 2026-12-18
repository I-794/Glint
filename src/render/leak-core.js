// v42.1 — Leak check: find things in a screenshot's text that should not be
// public. DOM-free, so the tests can run it in Node.
//
// Input is OCR output: words with pixel boxes ({ text, bbox: { x0, y0, x1, y1 } },
// what ocr.js recognizeWords() returns). Words are grouped back into lines, the
// detectors run over each line's text (a card number or a phone number spans
// several words), and each match is mapped back to the words it covers.
//
// A finding is { kind, box: { x, y, w, h } }. It never carries the matched
// text: the caller shows the pixels, and nothing here is worth logging.

// kind -> [singular, plural], in the order findings are summarized.
export const LEAK_KINDS = {
  key: ['API key or token', 'API keys or tokens'],
  card: ['card number', 'card numbers'],
  email: ['email address', 'email addresses'],
  phone: ['phone number', 'phone numbers'],
  ip: ['IP address', 'IP addresses'],
  token: ['long token', 'long tokens'],
};

// Secrets with a recognisable shape. Each is a provider's documented prefix.
// OCR often reads an underscore as a space ("sk live 51Nx…"), so a prefix's
// underscores match either; the match then simply spans the pieces.
const KEY_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  /\b[spr]k[_ ](?:live|test)[_ ][A-Za-z0-9]{10,}/g,     // Stripe
  /\bsk-[A-Za-z0-9_-]{20,}/g,                           // OpenAI, Anthropic and others
  /\bgh[pousr][_ ][A-Za-z0-9]{20,}/g,                   // GitHub
  /\bgithub[_ ]pat[_ ][A-Za-z0-9_]{20,}/g,
  /\bglpat-[A-Za-z0-9_-]{16,}/g,                        // GitLab
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,                     // AWS access key id
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g,                    // Slack
  /\bAIza[0-9A-Za-z_-]{30,}/g,                          // Google
  /\b(?:npm|hf)[_ ][A-Za-z0-9]{30,}/g,                  // npm, Hugging Face
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g,   // JWT
  /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/g,
];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// 13 to 19 digits, in groups or not. Kept only when the Luhn check passes.
const CARD = /(?<![\d.,])\d(?:[ -]?\d){12,18}(?![\d.,]|[ -]\d)/g;
const PHONE_INTL = /(?<![\w.])\+\d{1,3}(?:[ .-]?\(?\d{1,4}\)?){2,5}(?![\w])/g;
const PHONE_NANP = /(?<![\w.-])\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?![\w-])/g;
const IPV4 = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w]|\.\d)/g;
// One unbroken run of 20 or more key-like characters (validToken decides).
const TOKEN = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_-])/g;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const digitsOf = (s) => s.replace(/\D/g, '');

export function luhn(digits) {
  const d = digitsOf(String(digits || ''));
  if (d.length < 13 || d.length > 19) return false;
  if (/^(\d)\1+$/.test(d)) return false;   // 0000… passes the sum but is no card
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = d.charCodeAt(d.length - 1 - i) - 48;
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

function validPhone(s) {
  const n = digitsOf(s).length;
  return n >= 10 && n <= 15;
}

function validIp(s) {
  const parts = s.split('.');
  if (parts.some((p) => Number(p) > 255 || (p.length > 1 && p[0] === '0'))) return false;
  return s !== '0.0.0.0' && s !== '127.0.0.1';   // not private to anyone
}

// A long run counts as a token only when it looks random: letters mixed with
// digits. That leaves out long words, long numbers, ids in UUID form (far more
// often a record id than a secret) and slugs like "my-post-about-2026-plans".
// A shorter run (20 to 31) has to mix upper case, lower case and digits, which
// catches a key whose prefix the OCR misread without flagging identifiers.
function validToken(s) {
  if (UUID.test(s)) return false;
  const parts = s.split(/[-_]/).filter(Boolean);
  if (parts.length >= 3 && parts.every((p) => /^[A-Za-z]+$/.test(p) || /^\d+$/.test(p))) return false;
  const digits = (s.match(/\d/g) || []).length;
  const upper = (s.match(/[A-Z]/g) || []).length;
  const lower = (s.match(/[a-z]/g) || []).length;
  if (s.length >= 32) return digits >= 4 && upper + lower >= 6;
  return digits >= 3 && upper >= 3 && lower >= 3;
}

// Tried in this order; an earlier match owns its characters.
const DETECTORS = [
  ...KEY_PATTERNS.map((re) => ({ kind: 'key', re })),
  { kind: 'card', re: CARD, ok: luhn },
  { kind: 'email', re: EMAIL },
  { kind: 'phone', re: PHONE_INTL, ok: validPhone },
  { kind: 'phone', re: PHONE_NANP, ok: validPhone },
  { kind: 'ip', re: IPV4, ok: validIp },
  { kind: 'token', re: TOKEN, ok: validToken },
];

function cleanWords(words) {
  const out = [];
  for (const w of Array.isArray(words) ? words : []) {
    const b = w && w.bbox;
    const text = w && typeof w.text === 'string' ? w.text.trim() : '';
    if (!text || !b) continue;
    const x0 = Number(b.x0), y0 = Number(b.y0), x1 = Number(b.x1), y1 = Number(b.y1);
    if (![x0, y0, x1, y1].every(Number.isFinite) || x1 <= x0 || y1 <= y0) continue;
    out.push({ text, x0, y0, x1, y1 });
  }
  return out;
}

// Words -> lines, each a left-to-right list. A word joins a line when its
// middle sits inside the line's height. A gap wider than about three line
// heights starts a new run, so two columns on one row are not read as one
// sentence (which could make a "card number" out of two unrelated cells).
export function groupLines(words) {
  const list = cleanWords(words).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
  const rows = [];
  for (const w of list) {
    const mid = (w.y0 + w.y1) / 2;
    const row = rows.find((r) => mid >= r.y0 && mid <= r.y1);
    if (row) {
      row.words.push(w);
      row.y0 = Math.min(row.y0, w.y0); row.y1 = Math.max(row.y1, w.y1);
    } else rows.push({ y0: w.y0, y1: w.y1, words: [w] });
  }
  const lines = [];
  for (const row of rows) {
    row.words.sort((a, b) => a.x0 - b.x0);
    const gap = (row.y1 - row.y0) * 3;
    let run = [];
    for (const w of row.words) {
      if (run.length && w.x0 - run[run.length - 1].x1 > gap) { lines.push(run); run = []; }
      run.push(w);
    }
    if (run.length) lines.push(run);
  }
  return lines;
}

function scanLine(line) {
  let text = '';
  const spans = line.map((w) => {
    if (text) text += ' ';
    const start = text.length;
    text += w.text;
    return { start, end: text.length, w };
  });
  const taken = [];   // [start, end) ranges already claimed
  const found = [];
  for (const { kind, re, ok } of DETECTORS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      if (!m[0]) { re.lastIndex++; continue; }
      const start = m.index, end = start + m[0].length;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      if (ok && !ok(m[0])) continue;
      taken.push([start, end]);
      const hit = spans.filter((s) => s.start < end && s.end > start).map((s) => s.w);
      const x0 = Math.min(...hit.map((w) => w.x0)), y0 = Math.min(...hit.map((w) => w.y0));
      const x1 = Math.max(...hit.map((w) => w.x1)), y1 = Math.max(...hit.map((w) => w.y1));
      found.push({ kind, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
    }
  }
  return found;
}

// words -> findings, top to bottom then left to right.
export function findLeaks(words) {
  const out = [];
  for (const line of groupLines(words)) out.push(...scanLine(line));
  return out.sort((a, b) => (a.box.y - b.box.y) || (a.box.x - b.box.x));
}

// OCR may have run on a scaled copy; put the boxes back in the image's pixels.
export function scaleLeaks(leaks, factor) {
  const f = Number(factor);
  if (!Number.isFinite(f) || f <= 0 || f === 1) return leaks;
  return leaks.map((l) => ({ kind: l.kind, box: { x: l.box.x * f, y: l.box.y * f, w: l.box.w * f, h: l.box.h * f } }));
}

// "2 API keys or tokens and 1 email address"
export function summarizeLeaks(leaks) {
  const counts = {};
  for (const l of Array.isArray(leaks) ? leaks : []) counts[l.kind] = (counts[l.kind] || 0) + 1;
  const parts = Object.keys(LEAK_KINDS).filter((k) => counts[k])
    .map((k) => `${counts[k]} ${LEAK_KINDS[k][counts[k] === 1 ? 0 : 1]}`);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
