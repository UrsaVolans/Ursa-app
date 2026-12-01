// Ursa App — маленький сервер: отдаёт приложение и хранит записи в SQLite.
// Без внешних зависимостей: только встроенные модули Node (нужен Node 22.13+).
// Один пользователь, вход по паролю из переменной URSA_PASSWORD.

'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const APP_DIR = path.join(__dirname, '..', 'app');
const PASSWORD = process.env.URSA_PASSWORD || '';
const COOKIE = 'ursa_session';
const SESSION_DAYS = 365;
const MAX_BODY = 8 * 1024 * 1024; // 8 МБ на одну запись: обложки и части бэкапов
const SEG = /^[A-Za-z0-9_-]{1,128}$/;

if (PASSWORD.length < 10) {
  console.error('URSA_PASSWORD не задан или короче 10 символов — сервер не запускается.');
  process.exit(1);
}

// ---------- База ----------
try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.accessSync(DATA_DIR, fs.constants.W_OK); }
catch (e) { console.error('Папка данных недоступна для записи: ' + DATA_DIR); process.exit(1); }

const db = new DatabaseSync(path.join(DATA_DIR, 'ursa.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS docs (
    coll TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY (coll, id));
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, ua TEXT);
`);
const q = {
  get: db.prepare('SELECT data FROM docs WHERE coll = ? AND id = ?'),
  set: db.prepare(`INSERT INTO docs (coll, id, data, updated_at) VALUES (?, ?, ?, ?)
                   ON CONFLICT (coll, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`),
  del: db.prepare('DELETE FROM docs WHERE coll = ? AND id = ?'),
  list: db.prepare('SELECT id, data FROM docs WHERE coll = ? ORDER BY id'),
  sessGet: db.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?'),
  sessAdd: db.prepare('INSERT INTO sessions (token_hash, created_at, expires_at, ua) VALUES (?, ?, ?, ?)'),
  sessDel: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  sessGc: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
};
q.sessGc.run(new Date().toISOString());

// ---------- Вход ----------
const sha = s => crypto.createHash('sha256').update(s).digest();
const PASS_HASH = sha(PASSWORD);
const fails = new Map(); // ip -> {n, until}
const feedbackCalls = []; // время отправок: один пользователь, не больше 20 в час

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  return (typeof xf === 'string' && xf.split(',')[0].trim()) || req.socket.remoteAddress || '?';
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function authed(req) {
  const t = parseCookies(req)[COOKIE];
  if (!t || t.length > 200) return false;
  const row = q.sessGet.get(sha(t).toString('hex'));
  return !!row && row.expires_at > new Date().toISOString();
}

// ---------- Ответы ----------
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000',
};
function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8' }, SEC, extra || {}));
  res.end(body);
}
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('too_large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
// Без входа доступны только иконки и манифест — их телефон берёт сам, без cookie.
const PUBLIC = new Set(['/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/favicon.png']);

function serveFile(res, rel, cache) {
  const file = path.join(APP_DIR, rel);
  if (!file.startsWith(APP_DIR + path.sep)) return send(res, 404, 'Нет такого');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Нет такого');
    send(res, 200, buf, TYPES[path.extname(file)] || 'application/octet-stream', { 'Cache-Control': cache });
  });
}

const LOGIN_PAGE = fs.readFileSync(path.join(__dirname, 'login.html'), 'utf8');
const loginPage = (res, msg) => send(res, 200, LOGIN_PAGE.replace('<!--MSG-->', msg ? '<p class="msg">' + msg + '</p>' : ''),
  'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });

// ---------- API ----------
function splitPath(p) {
  const parts = String(p || '').split('/');
  if (parts.length !== 2 || !SEG.test(parts[0]) || !SEG.test(parts[1])) return null;
  return parts;
}

async function api(req, res, url) {
  if (!authed(req)) return json(res, 401, { code: 'unauthenticated' });
  // Изменения — только со своей страницы: чужой сайт не может послать этот заголовок без разрешения.
  if (req.method !== 'GET' && req.headers['x-ursa'] !== '1') return json(res, 403, { code: 'forbidden' });

  if (url.pathname === '/api/feedback') {
    if (req.method !== 'POST') return json(res, 405, { code: 'method' });
    let body;
    try { body = await readBody(req); } catch (e) { return json(res, e.code === 413 ? 413 : 400, { code: e.code === 413 ? 'too_large' : 'bad_body' }); }
    let obj; try { obj = JSON.parse(body); } catch (e) { return json(res, 400, { code: 'bad_json' }); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return json(res, 400, { code: 'bad_json' });
    if (typeof obj.title !== 'string' || (obj.text !== undefined && typeof obj.text !== 'string') || (obj.screen !== undefined && typeof obj.screen !== 'string')) return json(res, 400, { code: 'invalid_feedback' });
    const kind = obj.kind, title = obj.title.trim(), text = (obj.text || '').trim(), screen = (obj.screen || '').trim();
    if ((kind !== 'bug' && kind !== 'idea') || !title || title.length > 120 || text.length > 4000) return json(res, 400, { code: 'invalid_feedback' });
    const token = String(process.env.URSA_GITHUB_TOKEN || '').trim();
    if (!token) return json(res, 503, { code: 'not_configured' });

    const now = Date.now(), hourAgo = now - 3600000;
    while (feedbackCalls.length && feedbackCalls[0] < hourAgo) feedbackCalls.shift();
    if (feedbackCalls.length >= 20) return json(res, 429, { code: 'rate_limited' });
    feedbackCalls.push(now);

    const labels = ['идея', 'садовник', 'приоритет: средний'];
    if (kind === 'bug') labels.push('bug');
    const footer = 'Экран: ' + (screen || 'не указан') + ', отправлено из Ursa ' + new Date(now).toLocaleDateString('ru-RU');
    let gh;
    try {
      gh = await fetch('https://api.github.com/repos/UrsaVolans/Ursa-app/issues', {
        method: 'POST',
        headers: {
          'Accept': 'application/vnd.github+json',
          'Authorization': 'Bearer ' + token,
          'Content-Type': 'application/json',
          'User-Agent': 'Ursa-App',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: JSON.stringify({ title, body: text ? text + '\n\n' + footer : footer, labels }),
        signal: AbortSignal.timeout(10000)
      });
    } catch (e) { console.error('feedback: GitHub недоступен:', e && e.name); return json(res, 502, { code: 'github_unavailable' }); }
    if (!gh.ok) {
      /* Причина — в лог Dokploy и в ответ приложению: статус и короткое сообщение GitHub, без токена */
      let msg = ''; try { msg = String((await gh.json()).message || '').slice(0, 160); } catch (e) {}
      console.error('feedback: GitHub ответил', gh.status, msg);
      return json(res, 502, { code: 'github_error', status: gh.status, message: msg });
    }
    let issue = {}; try { issue = await gh.json(); } catch (e) {}
    return json(res, 201, { ok: true, number: issue.number || null });
  }
  if (url.pathname === '/api/doc') {
    const pp = splitPath(url.searchParams.get('path'));
    if (!pp) return json(res, 400, { code: 'bad_path' });
    if (req.method === 'GET') {
      const row = q.get.get(pp[0], pp[1]);
      return json(res, 200, row ? { exists: true, data: JSON.parse(row.data) } : { exists: false });
    }
    if (req.method === 'PUT') {
      let body;
      try { body = await readBody(req); } catch (e) { return json(res, e.code === 413 ? 413 : 400, { code: e.code === 413 ? 'too_large' : 'bad_body' }); }
      let obj; try { obj = JSON.parse(body); } catch (e) { return json(res, 400, { code: 'bad_json' }); }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return json(res, 400, { code: 'bad_json' });
      q.set.run(pp[0], pp[1], JSON.stringify(obj), new Date().toISOString());
      return json(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') { q.del.run(pp[0], pp[1]); return json(res, 200, { ok: true }); }
    return json(res, 405, { code: 'method' });
  }
  if (url.pathname === '/api/collection' && req.method === 'GET') {
    const c = url.searchParams.get('name');
    if (!SEG.test(c || '')) return json(res, 400, { code: 'bad_name' });
    const docs = q.list.all(c).map(r => ({ id: r.id, data: JSON.parse(r.data) }));
    return json(res, 200, { docs });
  }
  return json(res, 404, { code: 'not_found' });
}

// ---------- Маршруты ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    const p = url.pathname;

    if (p === '/healthz') return send(res, 200, 'ok');
    if (PUBLIC.has(p)) return serveFile(res, p.slice(1), 'public, max-age=86400');

    if (p === '/login' && req.method === 'POST') {
      const ip = clientIp(req), f = fails.get(ip);
      if (f && f.n >= 5 && f.until > Date.now()) return loginPage(res, 'Слишком много попыток. Подожди 15 минут.');
      let body = ''; try { body = await readBody(req); } catch (e) { return loginPage(res, 'Не получилось.'); }
      const pass = new URLSearchParams(body).get('password') || '';
      if (!crypto.timingSafeEqual(sha(pass), PASS_HASH)) {
        const n = (f && f.until > Date.now() ? f.n : 0) + 1;
        fails.set(ip, { n, until: Date.now() + 15 * 60000 });
        await new Promise(r => setTimeout(r, 800));
        return loginPage(res, 'Пароль не подошёл.');
      }
      fails.delete(ip);
      const token = crypto.randomBytes(32).toString('base64url');
      const now = new Date(), exp = new Date(now.getTime() + SESSION_DAYS * 864e5);
      q.sessAdd.run(sha(token).toString('hex'), now.toISOString(), exp.toISOString(), String(req.headers['user-agent'] || '').slice(0, 200));
      return send(res, 303, '', 'text/plain', {
        'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
        'Location': '/', 'Cache-Control': 'no-store' });
    }
    if (p === '/logout' && req.method === 'POST') {
      const t = parseCookies(req)[COOKIE]; if (t) q.sessDel.run(sha(t).toString('hex'));
      return send(res, 303, '', 'text/plain', { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Location': '/' });
    }
    if (p.startsWith('/api/')) return await api(req, res, url);

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Нет');
    if (!authed(req)) return loginPage(res, '');
    if (p === '/' || p === '/index.html') return serveFile(res, 'index.html', 'no-cache');
    return serveFile(res, p.slice(1), 'no-cache');
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { code: 'server_error' });
  }
});

server.listen(PORT, () => console.log('Ursa App слушает порт ' + PORT + ', данные — ' + DATA_DIR));
const stop = () => { server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
