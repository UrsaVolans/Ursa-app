// Подмена fetch только для серверного автотеста: наружу запросы не уходят.
'use strict';
const fs = require('node:fs');
const expected = 'https://api.github.com/repos/UrsaVolans/Ursa-app/issues';
let calls = 0;

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  if (url !== expected) throw new Error('Внешний запрос в тесте запрещён: ' + url);
  calls += 1;
  const record = { url, method: init.method, headers: init.headers, payload: JSON.parse(init.body) };
  fs.appendFileSync(process.env.URSA_TEST_GITHUB_LOG, JSON.stringify(record) + '\n');
  return new Response(JSON.stringify({ number: 9000 + calls }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' }
  });
};
