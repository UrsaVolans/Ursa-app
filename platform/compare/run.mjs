import fs from 'node:fs';
import { open, S, THEMES } from './lib.mjs';
import { SCENARIOS } from './scenarios.mjs';
const [which, only] = process.argv.slice(2);
const filter = only ? new RegExp(only) : null;
const { b, p, errs } = await open(which);
const setSkin = id => p.evaluate(s => { document.documentElement.dataset.skin = s; }, id);
const fails = [];
for (const dir of THEMES) fs.mkdirSync(`${S}/out/${which}/${dir}`, { recursive: true });
for (const [name, steps, after] of SCENARIOS) {
  if (filter && !filter.test(name)) continue;
  let failed = '';
  try {
    await p.goto(p.url().split('?')[0], { waitUntil: 'networkidle' });
    await p.getByRole('navigation', { name: 'Разделы' }).waitFor({ timeout: 15000 });
    await setSkin('B'); await p.waitForTimeout(900);
    await steps(p);
  } catch (e) { failed = String(e.message || e).split('\n')[0].slice(0, 140); fails.push(`${name}: ${failed}`); }
  await p.waitForTimeout(500);
  for (const t of THEMES) {
    await setSkin(t); await p.waitForTimeout(250);
    await p.screenshot({ path: `${S}/out/${which}/${t}/${name}${failed ? '-FAIL' : ''}.png` });
  }
  await setSkin('B');
  if (after && !failed) { try { await after(p); } catch (e) {} }
}
console.log(which, 'сценариев с ошибкой шага:', fails.length); fails.forEach(f => console.log(' -', f));
console.log('ошибки страницы:', errs.length ? [...new Set(errs)].slice(0, 6) : 'нет');
await b.close();
