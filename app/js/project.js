/* Экран проекта — режим данных */
/* ===== Экран проекта — режим данных (задача 9.2, 29.11) ===== */
let curProj = null, pjDoneOpen = false, pjd = null, msd = null;
const PJ_IC = {
  back:'<path d="m15 5-7 7 7 7"/>',
  edit:'<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  freeze:PSTAT.frozen.ic, cancel:PSTAT.cancelled.ic, flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'
};
function openProject(id){ curProj = id; pjDoneOpen = false; pjNotesMode = false; show('project'); window.scrollTo({top:0}); }
function pjHead(name, count, extra){
  const h = document.createElement('div'); h.className = 'parthead';
  const t = document.createElement('h2'); t.textContent = name.toUpperCase();
  if(count != null && count !== ''){ const c = document.createElement('span'); c.className = 'count'; c.textContent = count; t.append(c); }
  h.append(t); if(extra) h.append(extra); return h;
}
function pjTask(t, withDate){
  const w = taskCard(t, t.date || todayKey(), {noDrag:true});
  if(withDate && t.date){ const d = document.createElement('small'); d.className = 'ibdate'; d.textContent = new Date(t.date + 'T12:00').toLocaleDateString('ru-RU', {day:'numeric', month:'short'}); w.querySelector('.task').append(d); }
  if(t.status === 'open') bindLongPress(w, {start:y => startPjDrag(y, w), move:movePjDrag, end:endPjDrag});
  return w;
}
function renderProject(){
  if(typeof data === 'undefined' || pjd || msd || !$('#v-project').classList.contains('on')) return;
  const p = curProj && data.projects.get(curProj);
  if(!p || p.deletedAt){ show('projects'); return; }
  const st = PSTAT[p.status] || PSTAT.active, s = projStats(p.id), body = $('#pjBody'); body.textContent = '';
  /* обложка */
  const cover = document.createElement('div'); cover.className = 'pcard pjcover';
  projBg(cover, p);
  if(!okCover(p.cover)) cover.classList.add('nocover', 'light'); else coverTone(p.cover, light => cover.classList.toggle('lightcover', light));
  const side = document.createElement('div'); side.className = 'pside tl';
  const pill = document.createElement('span'); pill.className = 'ppill'; pill.innerHTML = svgOf(icInner(p.icon), 20); side.append(pill);
  cover.append(side); body.append(cover);
  /* под обложкой: слева название и сфера, справа статус — всё прижато к картинке */
  const sp = (p.sphereIds || []).map(sphereOf).filter(Boolean);
  const row = document.createElement('div'); row.className = 'pjtitle';
  const meta = document.createElement('div'); meta.className = 'pjmeta';
  const h = document.createElement('h2'); h.textContent = p.title || 'Без названия'; meta.append(h);
  if(sp.length){ const ss = document.createElement('span'); ss.className = 'pjsph'; sp.forEach((x, i) => { const d = document.createElement('i'); d.style.background = x.color; ss.append(d); if(i === 0) ss.append(document.createTextNode(x.title + (sp.length > 1 ? ' +' + (sp.length - 1) : ''))); }); meta.append(ss); }
  const right = document.createElement('div'); right.className = 'pjright';
  const stl = document.createElement('div'); stl.className = 'pjst st-' + (p.status || 'active'); stl.innerHTML = svgOf(st.ic, 15, 2); stl.append(document.createTextNode(st.t)); right.append(stl);
  if(p.deadline && p.status !== 'done' && p.status !== 'cancelled'){
    const n = Math.round((new Date(p.deadline + 'T12:00') - new Date(todayKey() + 'T12:00')) / 864e5);
    const dl = document.createElement('div'); dl.className = 'pjdl' + (n < 0 ? ' late' : '');
    dl.textContent = n > 0 ? 'осталось ' + n + ' ' + plural(n, ['день','дня','дней']) : n === 0 ? 'дедлайн сегодня' : 'просрочен на ' + (-n) + ' ' + plural(-n, ['день','дня','дней']);
    right.append(dl);
  }
  row.append(meta, right); body.append(row);
  /* данные / заметки (9.4) */
  body.append(pjNotesTab());
  if(pjNotesMode){ body.append(pjNotesFeed(p)); return; }
  /* видение — ссылки Obsidian показываются коротко и открываются тапом */
  if(p.vision){
    const v = document.createElement('div'); v.className = 'pjvision'; v.setAttribute('role', 'button'); v.tabIndex = 0;
    linkifyNote(v, p.vision);
    const open = e => { if(e && e.target.closest('a')) return; openProjEd(p.id); };
    v.addEventListener('click', open);
    v.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(); } });
    body.append(v);
  }
  else { const v = document.createElement('button'); v.className = 'pjaddv'; v.innerHTML = svgOf(GIC.plus, 18, 2) + 'Добавить видение'; v.addEventListener('click', () => openProjEd(p.id)); body.append(v); }
  /* заметки в режиме данных: строка и последняя заметка (9.4) */
  body.append(pjNotesLatest(p));
  /* плашки */
  const stats = document.createElement('div'); stats.className = 'pjstats';
  [['Затрачено', s.min ? fmtMin(s.min) : '--'], ['Сделано', s.done || '--'], ['Привычки', '--']].forEach(([k, v]) => { const d = document.createElement('div'); const a = document.createElement('small'); a.textContent = k; const b = document.createElement('b'); b.textContent = v; d.append(a, b); stats.append(d); });
  body.append(stats);
  /* действия */
  const act = document.createElement('div'); act.className = 'pjact';
  const cur = p.status || 'active';
  const sbtn = (key, cls, inner, label) => { const b = document.createElement('button'); b.className = cls + ' pjbtn' + (cur === key ? ' on st-' + key : ''); b.setAttribute('aria-pressed', String(cur === key)); b.setAttribute('aria-label', label); b.innerHTML = inner; b.addEventListener('click', () => setProjStatus(p.id, cur === key ? 'active' : key)); return b; };
  act.append(sbtn('done', 'btn ghost', cur === 'done' ? 'Завершён' : 'Завершить', 'Завершить проект'), sbtn('frozen', 'round', svgOf(PSTAT.frozen.ic, 20), 'Заморозить'), sbtn('cancelled', 'round', svgOf(PSTAT.cancelled.ic, 20), 'Отменить'));
  body.append(act);
  /* вехи — сразу после действий, выше привычек и дел (9.3) */
  body.append(msBar(p));
  /* привычки — место под задачу 11 */
  const hb = document.createElement('div'); hb.className = 'pjsec'; hb.append(pjHead('Привычки'));
  const hs = document.createElement('p'); hs.className = 'soon'; hs.textContent = 'Появятся вместе с привычками'; hb.append(hs); body.append(hb);
  /* дела */
  const tasks = [...data.tasks.values()].filter(t => !t.deletedAt && t.projectId === p.id && t.status !== 'cancelled');
  const open = tasks.filter(t => t.status === 'open'), done = tasks.filter(t => t.status === 'done');
  const next = p.nextTaskId && open.find(t => t.id === p.nextTaskId);
  const ns = document.createElement('div'); ns.className = 'pjsec'; ns.append(pjHead('Следующий шаг'));
  const slot = document.createElement('div'); slot.id = 'pjSlot'; slot.className = 'pjslot' + (next ? ' has' : '');
  if(next) slot.append(pjTask(next, true)); else slot.textContent = 'Выбери следующий шаг';
  ns.dataset.sec = 'next'; ns.append(slot); body.append(ns);
  const rest = open.filter(t => t !== next);
  const dated = rest.filter(t => t.date).sort((a, b) => a.date.localeCompare(b.date) || (a.order || 0) - (b.order || 0));
  const some = rest.filter(t => !t.date).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  [['С датой', dated, true], ['Когда-нибудь', some, false]].forEach(([name, list, wd]) => {
    if(!list.length) return;
    const sec = document.createElement('div'); sec.className = 'pjsec'; sec.dataset.sec = wd ? 'dated' : 'some'; sec.append(pjHead(name, list.length));
    const l = document.createElement('div'); l.className = 'tasks'; list.forEach(t => l.append(pjTask(t, wd))); sec.append(l); body.append(sec);
  });
  const add = document.createElement('button'); add.className = 'add'; add.innerHTML = '<i></i>Добавить задачу';
  add.addEventListener('click', () => { if(canWrite()) openTaskEd(null, 'any', null, {projectId:p.id, sphereIds:(p.sphereIds || []).slice(), date:null}); });
  body.append(add);
  /* завершено */
  if(done.length){
    const sec = document.createElement('div'); sec.className = 'pjsec';
    let dm = 0; const ids = new Set(done.map(t => t.id));
    for(const m of data.timeLogs.values()) for(const day of Object.values(m.days || {})) for(const [tid, v] of Object.entries(day)) if(ids.has(tid)) dm += v;
    const tog = document.createElement('button'); tog.className = 'round'; tog.setAttribute('aria-expanded', String(pjDoneOpen)); tog.setAttribute('aria-label', pjDoneOpen ? 'Свернуть' : 'Развернуть');
    tog.innerHTML = svgOf(pjDoneOpen ? GIC.chevron : '<path d="m6 9 6 6 6-6"/>', 16, 2.2);
    const head = pjHead('Завершено', done.length + (dm ? ' · ' + fmtMin(dm) : ''));
    head.prepend(tog); head.classList.add('tap'); head.addEventListener('click', () => { pjDoneOpen = !pjDoneOpen; renderProject(); });
    sec.append(head);
    if(pjDoneOpen){ const l = document.createElement('div'); l.className = 'tasks'; done.sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt))).forEach(t => l.append(pjTask(t, true))); sec.append(l); }
    body.append(sec);
  }
}
