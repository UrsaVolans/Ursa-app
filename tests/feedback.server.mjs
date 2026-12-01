// node tests/feedback.server.mjs
// Настоящий HTTP-сервер, временная SQLite и полностью подменённый GitHub fetch.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mockGithub = fileURLToPath(new URL('./mock-github.cjs', import.meta.url));
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ursa-feedback-'));
let child = null;

async function freePort() {
  const probe = net.createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function startServer(configured) {
  const port = await freePort();
  const env = { ...process.env, PORT: String(port), DATA_DIR: tempDir, URSA_PASSWORD: 'test-only-password' };
  if (configured) {
    env.URSA_GITHUB_TOKEN = 'fake-test-token';
    env.URSA_TEST_GITHUB_LOG = path.join(tempDir, 'github-log.jsonl');
  } else {
    delete env.URSA_GITHUB_TOKEN;
    delete env.URSA_TEST_GITHUB_LOG;
  }
  const args = configured ? ['--require', mockGithub, 'server/server.js'] : ['server/server.js'];
  child = spawn(process.execPath, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Сервер не запустился: ' + output)), 5000);
    const check = () => {
      if (!output.includes('Ursa App слушает порт')) return;
      clearTimeout(timer);
      child.off('exit', exited);
      resolve();
    };
    const exited = code => {
      clearTimeout(timer);
      reject(new Error('Сервер завершился при запуске (' + code + '): ' + output));
    };
    child.stdout.on('data', check);
    child.stderr.on('data', check);
    child.once('exit', exited);
  });
  return 'http://127.0.0.1:' + port;
}

async function stopServer() {
  if (!child) return;
  const current = child;
  child = null;
  if (current.exitCode === null) {
    const exited = once(current, 'exit');
    current.kill('SIGTERM');
    await exited;
  }
}

async function login(base) {
  const response = await fetch(base + '/login', {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'password=test-only-password'
  });
  assert.equal(response.status, 303, 'Вход с выдуманным паролем');
  return response.headers.get('set-cookie').split(';')[0];
}

async function post(base, cookie, payload, withUrsa = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (withUrsa) headers['X-Ursa'] = '1';
  const response = await fetch(base + '/api/feedback', { method: 'POST', headers, body: JSON.stringify(payload) });
  return { status: response.status, body: await response.json() };
}

function githubCalls() {
  const file = path.join(tempDir, 'github-log.jsonl');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
}

try {
  let base = await startServer(false);
  let cookie = await login(base);
  const valid = { kind: 'idea', title: 'Выдуманное предложение', text: 'Подробности', screen: 'Сегодня' };

  let result = await post(base, null, valid);
  assert.equal(result.status, 401, 'Без входа — 401');
  assert.equal(result.body.code, 'unauthenticated');
  console.log('OK: без входа — 401');

  result = await post(base, cookie, valid, false);
  assert.equal(result.status, 403, 'Без X-Ursa — 403');
  assert.equal(result.body.code, 'forbidden');
  console.log('OK: без X-Ursa — 403');

  result = await post(base, cookie, { ...valid, title: 'д'.repeat(121) });
  assert.equal(result.status, 400, 'Заголовок длиннее 120 — 400');
  result = await post(base, cookie, { ...valid, text: 'т'.repeat(4001) });
  assert.equal(result.status, 400, 'Текст длиннее 4000 — 400');
  console.log('OK: лимиты title 120 и text 4000');

  result = await post(base, cookie, valid);
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { code: 'not_configured' });
  console.log('OK: без URSA_GITHUB_TOKEN — not_configured');
  await stopServer();

  base = await startServer(true);
  cookie = await login(base);
  result = await post(base, cookie, {
    kind: 'idea', title: '  Новая кнопка  ', text: '  Первая строка\nВторая строка  ', screen: '  Проекты  '
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.ok, true);
  let calls = githubCalls();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.Authorization, 'Bearer fake-test-token');
  assert.equal(calls[0].payload.title, 'Новая кнопка', 'Заголовок обрезан по краям');
  assert.match(calls[0].payload.body, /^Первая строка\nВторая строка\n\nЭкран: Проекты, отправлено из Ursa \d{2}\.\d{2}\.\d{4}$/);
  assert.deepEqual(calls[0].payload.labels, ['идея', 'садовник', 'приоритет: средний']);
  console.log('OK: GitHub подменён; trim, экран, дата и метки идеи');

  result = await post(base, cookie, { kind: 'bug', title: 'Выдуманный сбой', text: '', screen: 'Сферы' });
  assert.equal(result.status, 201);
  calls = githubCalls();
  assert.deepEqual(calls[1].payload.labels, ['идея', 'садовник', 'приоритет: средний', 'bug']);
  assert.match(calls[1].payload.body, /^Экран: Сферы, отправлено из Ursa /);
  console.log('OK: у бага добавляется метка bug');

  for (let i = 2; i < 20; i += 1) {
    result = await post(base, cookie, { ...valid, title: 'Проверка ' + i });
    assert.equal(result.status, 201, 'Отправка ' + (i + 1) + ' в пределах лимита');
  }
  result = await post(base, cookie, valid);
  assert.equal(result.status, 429);
  assert.equal(result.body.code, 'rate_limited');
  assert.equal(githubCalls().length, 20, '21-я отправка не обращается к GitHub');
  console.log('OK: лимит 20 отправок в час');
} finally {
  await stopServer();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
