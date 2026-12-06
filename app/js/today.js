/* Экран «Сегодня»: полоса дней, группировки, карточки дел, перетаскивание, итог дня, темы, тосты, статус, сохранение настроек */
/* Полоса дней листается пальцем в прошлое и будущее (задача #14): показана неделя,
   у края дорисовывается ещё одна, выбранный день и «сегодня» остаются выделены. */
let weekFrom = null, weekTo = null;
function weekStart(d){ const m = new Date(d); m.setHours(0,0,0,0); m.setDate(m.getDate() - ((m.getDay()+6)%7)); return m; }
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function pulseCalendar(el, pop){
  if(!pop || !el) return;
  el.classList.remove('dpulse'); el.offsetWidth; el.classList.add('dpulse');
}
/* Тап по дню или году ставит его в центр полосы (#51). Общая прокрутка для обеих полос
   живёт здесь: today.js подключается раньше projects.js и boot.js. При prefers-reduced-motion — мгновенно. */
function calendarScrollBehavior(smooth){
  return (smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'smooth' : 'auto';
}
function scrollSelIntoCenter(box, sel, smooth){
  if(!box || !sel || !sel.offsetWidth) return;
  const br = box.getBoundingClientRect(), sr = sel.getBoundingClientRect();
  box.scrollTo({
    left: box.scrollLeft + (sr.left + sr.right) / 2 - (br.left + br.right) / 2,
    behavior: calendarScrollBehavior(smooth)
  });
}
function moveBar(animate){
  const box = $('#days'), bar = box.querySelector('.daybar'), sel = box.querySelector('.day.sel');
  if(!bar || !sel || !sel.offsetWidth) return;
  if(!animate) bar.style.transition = 'none';
  bar.style.transform = 'translateX(' + (sel.offsetLeft + sel.offsetWidth / 2) + 'px)';
  if(!animate){ bar.offsetWidth; bar.style.transition = ''; }
}
function scrollSelDay(smooth){
  const box = $('#days'), sel = box.querySelector('.day.sel');
  if(sel) scrollSelIntoCenter(box, sel, smooth);
}
let dayMotionUntil = 0, dayExtendTimer = 0, dayExtendDir = 0;
function queueDayExtend(dir){
  dayExtendDir = dir; clearTimeout(dayExtendTimer);
  dayExtendTimer = setTimeout(() => {
    if(Date.now() < dayMotionUntil){ queueDayExtend(dayExtendDir); return; }
    const next = dayExtendDir; dayExtendDir = 0;
    if(next) extendDays(next);
  }, Math.max(120, dayMotionUntil - Date.now()));
}
function selectDay(d, {pop = false} = {}){
  selDay = d;
  const today = nowDay(), mon = weekStart(d), key = ymd(d);
  if(pop) dayMotionUntil = Date.now() + 450;
  const paint = () => {
    moveBar(pop);
    scrollSelDay(pop);
    pulseCalendar($('#days').querySelector('.day.sel'), pop);
  };
  if(!weekFrom || mon < weekFrom || mon > weekTo){
    weekFrom = addDays(mon, -14); weekTo = addDays(mon, 14);
    renderDays(null, paint);
  } else {
    $('#days').querySelectorAll('.day').forEach(b => { const on = b.dataset.d === key; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); });
    paint();
  }
  $('#month').textContent = MONTHS[selDay.getMonth()];
  $('#backToday').hidden = key === ymd(today);
  fillTasks();
}
/* Точка над числом будущего дня, если на нём есть открытые дела (#67).
   Считаем только обычные дела: привычки не в счёт, сделанные, отменённые и удалённые — тоже.
   Повторяющиеся дела (#84) точку не зажигают — когда повтор появится, исключить их здесь же. */
const dayHasPlan = t => !t.deletedAt && t.status === 'open' && !!t.date && !inactiveTask(t);
function paintDayDots(){
  if(typeof data === 'undefined') return;
  const planned = new Set(), today = ymd(nowDay());
  data.tasks.forEach(t => { if(dayHasPlan(t) && t.date > today) planned.add(t.date); });
  document.querySelectorAll('#days .day').forEach(b => b.classList.toggle('planned', planned.has(b.dataset.d)));
}
function renderDays(preserve, ready){
  const today = nowDay();
  if(!weekFrom){ weekFrom = addDays(weekStart(selDay), -14); weekTo = addDays(weekStart(selDay), 14); }
  const box = $('#days'), prevLeft = preserve ? box.scrollLeft : 0, prevWidth = preserve ? box.scrollWidth : 0;
  box.textContent = '';
  for(let mon = new Date(weekFrom); mon <= weekTo; mon = addDays(mon, 7)){
    const wk = document.createElement('div'); wk.className = 'week';
    for(let i = 0; i < 7; i++){
      const d = new Date(mon); d.setDate(mon.getDate() + i);
      const b = document.createElement('button'); b.dataset.d = ymd(d);
      b.className = 'day' + (ymd(d) === ymd(today) ? ' today' : d < today ? ' past' : '') + (ymd(d) === ymd(selDay) ? ' sel' : '');
      const ph = photoDemo && d <= today ? SAMPLE_PHOTOS[ymd(d)] : null;
      if(ph){
        const isToday = ymd(d) === ymd(today);
        b.classList.add('photo');
        b.style.backgroundImage = 'linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)),url(' + ph + ')';
        b.style.filter = isToday ? '' : 'saturate(.55)';
      }
      b.setAttribute('aria-label', d.getDate() + ' ' + MONTHS[d.getMonth()].toLowerCase());
      b.setAttribute('aria-pressed', String(ymd(d) === ymd(selDay)));
      const n = document.createElement('b'); n.textContent = d.getDate();
      const w = document.createElement('small'); w.textContent = WD[i];
      b.append(n, w);
      b.addEventListener('click', () => selectDay(d, {pop:true}));
      b.addEventListener('animationend', () => b.classList.remove('dpulse'));
      wk.append(b);
    }
    box.append(wk);
  }
  const bar = document.createElement('i'); bar.className = 'daybar'; bar.setAttribute('aria-hidden','true'); box.append(bar);
  paintDayDots();
  requestAnimationFrame(() => {
    if(preserve) box.scrollLeft = prevLeft + (preserve.adjust ? box.scrollWidth - prevWidth : 0);
    if(ready) ready();
    else { if(!preserve) scrollSelDay(false); moveBar(false); }
  });
}
function extendDays(dir){
  if(Date.now() < dayMotionUntil){ queueDayExtend(dir); return; }
  const box = $('#days'), left = box.scrollLeft, width = box.scrollWidth;
  if(dir < 0) weekFrom = addDays(weekFrom, -7); else weekTo = addDays(weekTo, 7);
  renderDays({left, width, adjust:dir < 0});
}
let dayScrollRaf = 0;
$('#days').addEventListener('scroll', () => {
  if(dayScrollRaf) return;
  dayScrollRaf = requestAnimationFrame(() => {
    dayScrollRaf = 0;
    const box = $('#days');
    if(!box.querySelector('.week')) return;
    const w = box.clientWidth;
    if(box.scrollLeft < w * .4) queueDayExtend(-1);
    else if(box.scrollLeft + w > box.scrollWidth - w * .4) queueDayExtend(1);
    else if(dayExtendDir){ dayExtendDir = 0; clearTimeout(dayExtendTimer); }
  });
});
window.addEventListener('resize', () => moveBar(false));
$('#backToday').addEventListener('click', () => selectDay(nowDay(), {pop:true}));
/* Кнопка «↶ текущий год» на «Проектах» (#21): видна, только когда выбран не текущий год */
$('#backYear').addEventListener('click', () => { const cy = curYear(); if(projYear !== cy) selectYear(cy, {pop:true}); });

function renderParts(){ fillTasks(); }
/* Группировки «Сегодня» (задача 8, 29.11): части дня · сферы · проекты · «Сейчас и Потом».
   Каждый день начинается с частей дня; выбранный днём режим держится до завтра. */
const PART_KEYS = ['morning','day','evening','any'];
const MODES = [
  {k:'parts', name:'Утро · день · вечер', ic:'<path d="M3 16.5h18"/><path d="M6.5 16.5a5.5 5.5 0 0 1 11 0"/><path d="M6 20h12" opacity=".5"/>'},
  {k:'spheres', name:'По сферам', ic:'<circle cx="12" cy="12" r="8" stroke-width="2.2" stroke-dasharray="9.5 3.07" transform="rotate(-80 12 12)"/>'},
  {k:'projects', name:'По проектам', ic:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 15 5-4 4 3 3-2 6 4"/>'},
  {k:'now', name:'Сейчас и Потом', ic:'<rect x="4" y="4" width="16" height="7" rx="2.5"/><path d="M6.5 16h11" opacity=".5"/><path d="M8 19.5h8" opacity=".3"/>'}
];
const GIC = {
  none:'<circle cx="12" cy="12" r="8" stroke-dasharray="3 3.2"/>',
  now:'<path d="M8.5 5.5v13l10-6.5z"/>',
  later:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  chevron:'<path d="m6 15 6-6 6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="m5 12 5 5 9-10"/>'
};
const ORDER_KEY = {parts:'order', spheres:'orderS', projects:'orderP', now:'orderN'};
const svgOf = (inner, s, w) => '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
const modeOf = k => MODES.find(m => m.k === k) || MODES[0];
let localMode = null;
try { localMode = JSON.parse(lsGet('lifeapp.groupMode') || 'null'); } catch(e){ localMode = null; }
function curMode(){
  const c = [settings && settings.groupMode, localMode].filter(x => x && x.m).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0];
  return c && c.day === todayKey() && MODES.some(m => m.k === c.m) ? c.m : 'parts';
}
function paintModeBtn(){ const m = modeOf(curMode()), b = $('#modeBtn'); b.innerHTML = svgOf(m.ic, 22); b.setAttribute('aria-label', 'Группировка: ' + m.name); }
function closeModePop(){ $('#modePop').hidden = true; $('#modeBtn').setAttribute('aria-expanded', 'false'); }
function openModePop(){
  const k = curMode(), p = $('#modePop'); p.textContent = '';
  MODES.forEach(m => {
    const b = document.createElement('button'); b.className = 'mrow'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(m.k === k));
    b.innerHTML = svgOf(m.ic) + '<span></span>' + (m.k === k ? svgOf(GIC.check, 18, 2.4) : '');
    b.querySelector('span').textContent = m.name;
    b.addEventListener('click', () => setMode(m.k));
    p.append(b);
  });
  p.hidden = false; $('#modeBtn').setAttribute('aria-expanded', 'true');
}
function setMode(k){
  const v = {m:k, day:todayKey(), at:new Date().toISOString()};
  localMode = v; lsSet('lifeapp.groupMode', JSON.stringify(v));
  closeModePop(); fillTasks();
  if(booted && cloudOk) saveSettings({groupMode:v}, 'Режим включён, но в облаке не сохранился');
}
$('#modeBtn').addEventListener('click', () => { if($('#modePop').hidden) openModePop(); else closeModePop(); });
document.addEventListener('pointerdown', e => { if(!$('#modePop').hidden && !e.target.closest('#modePop,#modeBtn')) closeModePop(); });
const isNow = t => !!t.nowDay && t.nowDay === t.date;
/* дела замороженного, завершённого или отменённого проекта не видны в «Сегодня» и не переносятся */
const inactiveTask = t => { if(!t.projectId) return false; const p = data.projects.get(t.projectId); return !!p && !p.deletedAt && !!p.status && p.status !== 'active'; };
const projectOf = id => { const p = id && data.projects.get(id); return p && !p.deletedAt ? p : null; };
/* Привычки живут в тех же группах, что и дела (05.12): эти помощники понимают и то и другое */
const isHabit = x => data.habits.get(x.id) === x;
const doneOn = (x, day) => isHabit(x) ? x.dir !== 'quit' && habitDone(x, day) : x.status === 'done';
const nowOn = (x, day) => isHabit(x) ? x.nowDay === day : isNow(x);
function groupsFor(mode, items, day){
  if(mode === 'spheres' || mode === 'projects'){
    const by = new Map(), none = [];
    items.forEach(t => {
      const g = mode === 'spheres' ? (t.sphereIds || []).map(sphereOf).filter(Boolean)[0] : projectOf(t.projectId);
      if(!g){ none.push(t); return; }
      if(!by.has(g.id)) by.set(g.id, {rec:g, items:[]});
      by.get(g.id).items.push(t);
    });
    const ranked = mode === 'spheres' ? liveSpheres() : [...data.projects.values()].filter(p => !p.deletedAt).sort((a, b) => (a.order || 0) - (b.order || 0));
    const rank = new Map(ranked.map((x, i) => [x.id, i])), rk = id => rank.has(id) ? rank.get(id) : 999;
    const out = [...by.values()].sort((a, b) => rk(a.rec.id) - rk(b.rec.id)).map(x => ({
      key:x.rec.id, title:x.rec.title || 'Без названия', sphere:mode === 'spheres' ? x.rec : null, ic:mode === 'projects' ? icInner(x.rec.icon) : null, items:x.items,
      add:mode === 'spheres' ? {sphereIds:[x.rec.id]} : {projectId:x.rec.id}}));
    /* «Без сферы» / «Без проекта» видны всегда: сюда заводится дело, потом его перетаскивают или назначают (29.11) */
    out.push({key:'none', title:mode === 'spheres' ? 'Без сферы' : 'Без проекта', ic:GIC.none, items:none, add:{}});
    return out;
  }
  if(mode === 'now') return [
    /* сделанные — в конце «Потом» (#126); nowDay остаётся, снятая отметка возвращает дело в «Сейчас» */
    {key:'now', title:'Сейчас', ic:GIC.now, items:items.filter(t => nowOn(t, day) && !doneOn(t, day)), add:{now:true}},
    {key:'later', title:'Потом', ic:GIC.later, items:items.filter(t => !nowOn(t, day) || doneOn(t, day)), add:{}, dim:true}
  ];
  return PART_KEYS.map((k, i) => ({key:k, title:PARTS[i], ic:GIC.chevron, chev:true, items:items.filter(t => (t.dayPart || 'any') === k), add:{part:k}}));
}
function addIn(g){ openTaskEd(null, g.add.part || 'any', null, {sphereIds:g.add.sphereIds, projectId:g.add.projectId, now:g.add.now}); }
/* Что меняется у дела, когда его перетаскивают в другую группу */
function dropPatch(mode, key, from, t, day){
  if(mode === 'parts') return {dayPart:key};
  if(mode === 'now') return {nowDay:key === 'now' ? (isHabit(t) ? day : t.date) : null};
  if(key === from) return {};
  if(mode === 'projects') return {projectId:key === 'none' ? null : key};
  const cur = (t.sphereIds || []).filter(x => sphereOf(x));
  if(key === 'none') return {sphereIds:[]};
  if(from === 'none' || !cur.includes(from)) return {sphereIds:[key, ...cur.filter(x => x !== key)]};
  return {sphereIds:[...new Set(cur.map(x => x === from ? key : x))]};
}
const fmtMin = m => { m = Math.max(0, Math.round(m || 0)); const h = Math.floor(m / 60), r = m % 60; return h ? h + 'ч' + (r ? ' ' + r + 'м' : '') : r + 'м'; };
const monthOf = d => d.slice(0, 7);
function spentOn(id, day){ const m = data.timeLogs.get(monthOf(day)); return (m && m.days && m.days[day] && m.days[day][id]) || 0; }
async function setSpent(id, day, min){
  const key = monthOf(day), cur = data.timeLogs.get(key) || {id:key, days:{}};
  const next = JSON.parse(JSON.stringify(cur)); next.days = next.days || {};
  next.days[day] = next.days[day] || {};
  if(min > 0) next.days[day][id] = Math.round(min); else delete next.days[day][id];
  return put('timeLogs', next);
}
const sphereOf = id => { const sp = data.spheres.get(id); return sp && !sp.deletedAt ? sp : null; };
function taskCard(t, day, opt){
  opt = opt || {};
  const c = document.createElement('div'); c.className = 'card task' + (t.status === 'done' ? ' done' : ''); c.dataset.id = t.id;
  const ring = document.createElement('button'); ring.className = 'ring'; ring.setAttribute('aria-label', t.status === 'done' ? 'Снять отметку' : 'Отметить сделанным');
  if(t.status === 'done') ring.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
  ring.addEventListener('click', e => { e.stopPropagation(); toggleDone(t.id); });
  const body = document.createElement('button'); body.className = 'tbody';
  const tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = t.title || 'Без названия';
  body.append(tt);
  const sps = (t.sphereIds || []).map(sphereOf).filter(Boolean), project = projectOf(t.projectId);
  if(sps.length && opt.mode === 'spheres'){
    const own = sps.find(sp => sp.id === opt.group) || sps[0], rest = sps.filter(sp => sp !== own);
    const meta = document.createElement('span'); meta.className = 'meta dots';
    const dot = document.createElement('i'); dot.style.background = own.color;
    meta.append(dot, document.createTextNode(own.title));
    rest.forEach(sp => { const d = document.createElement('i'); d.style.background = sp.color; d.title = sp.title; meta.append(d); });
    if(project) meta.append(document.createTextNode(' · ' + (project.title || 'Без названия')));
    if(rest.length) meta.setAttribute('aria-label', own.title + ', ещё: ' + rest.map(sp => sp.title).join(', ') + (project ? ', проект: ' + (project.title || 'Без названия') : ''));
    body.append(meta);
  } else if(sps.length || project){
    const meta = document.createElement('span'); meta.className = 'meta';
    if(sps.length){
      const dot = document.createElement('i'); dot.style.background = sps[0].color;
      meta.append(dot, document.createTextNode(sps[0].title + (sps.length > 1 ? ' +' + (sps.length - 1) : '')));
    }
    if(project) meta.append(document.createTextNode((sps.length ? ' · ' : '') + (project.title || 'Без названия')));
    body.append(meta);
  }
  body.addEventListener('click', () => openTaskEd(t.id, null, opt.fromInbox ? 'inbox' : null));
  c.append(ring, body);
  const m = spentOn(t.id, day);
  if(m){ const tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = fmtMin(m); c.append(tm); }
  const wrap = document.createElement('div'); wrap.className = 'twrap' + (t.status === 'done' ? ' done' : ''); wrap.dataset.id = t.id; wrap.append(c);
  if(t.note){ const n = document.createElement('div'); n.className = 'tnote'; linkifyNote(n, t.note); wrap.append(n); wrap.classList.add('hasnote'); }
  if(!opt.fromInbox && !opt.noDrag) bindLongPress(wrap, {start:y => startTaskDrag(y, wrap), move:moveTaskDrag, end:endTaskDrag});
  return wrap;
}
/* Фильтр «Все / Задачи / Привычки» над «Сегодня» (01.12): в «Привычках» дела не показываются */
let dayFilter = 'all';
function fillTasks(){
  if(typeof data === 'undefined' || tdrag) return;
  paintDayDots();
  paintModeBtn();
  const day = ymd(selDay || nowDay()), mode = curMode(), ok = ORDER_KEY[mode];
  const showTasks = dayFilter !== 'habits';
  const showHabits = dayFilter !== 'tasks';
  const habitOnly = dayFilter === 'habits';
  const sortK = t => t[ok] != null ? t[ok] : 1000 + (t.order || 0);
  const items = showTasks ? [...data.tasks.values()].filter(t => !t.deletedAt && t.status !== 'cancelled' && t.date === day && !inactiveTask(t)) : [];
  /* Привычки (11.2): только по расписанию и не из архива. Группируются и перетаскиваются вместе с делами. */
  const hs = showHabits ? liveHabits().filter(h => habitOnDay(h, day)) : [];
  let groups = groupsFor(mode, [...items, ...hs], day);
  if(habitOnly) groups = !hs.length ? [] : mode === 'now' ? groups : groups.filter(g => g.items.length);
  const box = $('#parts'); box.textContent = ''; box.dataset.mode = mode;
  groups.forEach(g => {
    g.items.sort((a, b) => (mode === 'now' ? doneOn(a, day) - doneOn(b, day) : 0) || sortK(a) - sortK(b) || String(a.createdAt).localeCompare(String(b.createdAt)));
    const part = document.createElement('div'); part.className = 'part' + (g.dim ? ' later' : ''); part.dataset.g = g.key;
    const head = document.createElement('div'); head.className = 'parthead';
    const ic = document.createElement('span'); ic.className = 'round'; ic.setAttribute('aria-hidden', 'true');
    if(g.sphere){ ic.classList.add('gic'); glow(ic, g.sphere.color || COLORS[0], 10); ic.innerHTML = icSvg(g.sphere.icon, 18); }
    else ic.innerHTML = svgOf(g.ic, g.chev ? 16 : 18, g.chev ? 2.2 : 1.8);
    const h2 = document.createElement('h2'); h2.textContent = g.title.toUpperCase();
    const total = g.items.length;
    const doneTotal = g.items.filter(t => isHabit(t) ? habitDone(t, day) : t.status === 'done').length;
    const cnt = document.createElement('span'); cnt.className = 'count'; cnt.textContent = total ? doneTotal + '/' + total : '';
    h2.append(cnt);
    const habitPreset = {dayPart:g.add.part, sphereIds:g.add.sphereIds, projectId:g.add.projectId};
    const plus = document.createElement('button'); plus.className = 'round'; plus.innerHTML = svgOf(GIC.plus, 18, 2);
    if(habitOnly){
      plus.setAttribute('aria-label', 'Добавить привычку в «' + g.title + '»');
      plus.addEventListener('click', () => openHabitEd(null, habitPreset));
    } else {
      plus.setAttribute('aria-label', 'Добавить в «' + g.title + '»');
      plus.addEventListener('click', () => addIn(g));
    }
    head.append(ic, h2, plus);
    const list = document.createElement('div'); list.className = 'tasks'; list.dataset.list = g.key;
    g.items.forEach(t => list.append((isHabit(t) ? habitCard : taskCard)(t, day, {mode, group:g.key})));
    part.append(head, list);
    if(g.key === 'now' && !g.items.length){ const h = document.createElement('p'); h.className = 'nowhint'; h.textContent = 'Перетащи сюда 1–3 ' + (habitOnly ? 'привычки' : 'дела') + ' из «Потом»'; part.append(h); }
    const add = document.createElement('button'); add.className = 'add';
    if(habitOnly){
      add.innerHTML = '<i></i>Добавить привычку';
      add.addEventListener('click', () => openHabitEd(null, habitPreset));
    } else {
      add.innerHTML = '<i></i>Добавить задачу';
      add.addEventListener('click', () => addIn(g));
    }
    part.insertBefore(add, list);   // «Добавить» всегда первой в блоке: не уезжает вниз, привычки и дела — под ней (05.12)
    box.append(part);
  });
  if(!groups.length){
    const e = document.createElement('div'); e.className = 'part';
    const p = document.createElement('p'); p.className = 'nowhint'; p.textContent = habitOnly ? 'На этот день привычек нет' : 'На этот день дел нет';
    const add = document.createElement('button'); add.className = 'add';
    if(habitOnly){ add.innerHTML = '<i></i>Добавить привычку'; add.addEventListener('click', () => openHabitEd(null)); }
    else { add.innerHTML = '<i></i>Добавить задачу'; add.addEventListener('click', () => openTaskEd(null, 'any')); }
    e.append(p, add); box.append(e);
  }
  if(habitOnly){ $('#total').hidden = true; }
  else { $('#total').hidden = false; renderTotal(day); }
}
function renderTotal(day){
  const m = data.timeLogs.get(monthOf(day)), byTask = (m && m.days && m.days[day]) || {};
  let total = 0; const bySp = new Map();
  Object.entries(byTask).forEach(([id, min]) => {
    total += min;
    const t = data.tasks.get(id); if(!t) return;
    (t.sphereIds || []).map(sphereOf).filter(Boolean).forEach(sp => bySp.set(sp.id, (bySp.get(sp.id) || 0) + min));
  });
  const box = $('#total'); box.textContent = '';
  const big = document.createElement('p'); big.className = 'big'; big.textContent = fmtMin(total); box.append(big);
  const cap = document.createElement('small'); cap.textContent = 'за день'; box.append(cap);
  [...bySp.entries()].sort((a, b) => b[1] - a[1]).forEach(([id, min]) => {
    const sp = data.spheres.get(id), row = document.createElement('div'); row.className = 'bysp';
    const dot = document.createElement('i'); dot.style.background = sp.color;
    const nm = document.createElement('span'); nm.textContent = sp.title;
    const v = document.createElement('b'); v.textContent = fmtMin(min);
    row.append(dot, nm, v); box.append(row);
  });
}
async function toggleDone(id){
  const t = data.tasks.get(id); if(!t) return;
  const done = t.status !== 'done';
  if(await put('tasks', Object.assign({}, t, {status:done ? 'done' : 'open', doneAt:done ? new Date().toISOString() : null}))){ fillTasks(); fillInbox(); }
}

/* Перетаскивание дел между блоками долгим тапом */
let tdrag = null;
function startTaskDrag(y, wrap){
  if(!booted || !cloudOk){ canWrite(); return false; }
  const fromPart = wrap.closest('.part');
  tdrag = {wrap, y0:y, dy:0, raf:0, target:null, index:0, from:fromPart ? fromPart.dataset.g : null};
  wrap.classList.add('drag'); return true;
}
function paintTaskDrag(){
  if(!tdrag) return; tdrag.raf = 0;
  const {wrap, dy} = tdrag;
  wrap.style.transform = 'translate3d(0,' + dy + 'px,0) scale(1.02)';
  const r = wrap.getBoundingClientRect(), cy = r.top + r.height / 2;
  let best = null;
  document.querySelectorAll('.part').forEach(p => { const b = p.getBoundingClientRect(); if(cy >= b.top - 20 && cy <= b.bottom + 20) best = p; });
  document.querySelectorAll('.part').forEach(p => p.classList.toggle('dropon', p === best));
  tdrag.target = best;
  if(best){
    const others = [...best.querySelectorAll('.twrap')].filter(w => w !== wrap);
    let idx = others.length;
    for(let i = 0; i < others.length; i++){ const b = others[i].getBoundingClientRect(); if(cy < b.top + b.height / 2){ idx = i; break; } }
    tdrag.index = idx; tdrag.others = others;
  }
}
function moveTaskDrag(y){ if(!tdrag) return; tdrag.dy = y - tdrag.y0; if(!tdrag.raf) tdrag.raf = requestAnimationFrame(paintTaskDrag); }
async function endTaskDrag(){
  if(!tdrag) return;
  const {wrap, target, index, others, raf, from} = tdrag; tdrag = null;
  if(raf) cancelAnimationFrame(raf);
  wrap.classList.remove('drag'); wrap.style.transform = '';
  document.querySelectorAll('.part').forEach(p => p.classList.remove('dropon'));
  if(!target || !target.dataset.g){ fillTasks(); return; }
  const mode = curMode(), ok = ORDER_KEY[mode], key = target.dataset.g;
  const ids = (others || []).map(w => w.dataset.id); ids.splice(index, 0, wrap.dataset.id);
  const day = ymd(selDay || nowDay()), boxOf = id => data.tasks.has(id) ? 'tasks' : 'habits', recOf = id => data[boxOf(id)].get(id);
  const t0 = recOf(wrap.dataset.id), patch = dropPatch(mode, key, from, t0, day);
  if(isHabit(t0) && t0.archived) patch.endDate = habitEnd(t0);   // правка не должна сдвинуть день окончания
  ids.forEach((id, i) => { const t = recOf(id); if(t) data[boxOf(id)].set(id, Object.assign({}, t, {[ok]:i + 1}, id === t0.id ? patch : {})); });
  fillTasks();
  for(const id of ids){ const t = recOf(id); if(t) await put(boxOf(id), t); }
}

function renderThemes(){
  $('#themes').innerHTML = THEMES.map(t => `
    <button class="theme" data-t="${t.id}" aria-pressed="false">
      <div class="mini" style="background:${t.bg}"><i style="background:${t.card};width:70%"></i><i style="background:${t.card}"></i><i style="background:${t.card}"></i></div>
      Тема ${t.name}
    </button>`).join('');
  $('#themes').querySelectorAll('.theme').forEach(b => b.addEventListener('click', () => chooseTheme(b.dataset.t)));
  applyTheme(root.dataset.skin);
}

function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400);
}
function banner(msg){ const b = $('#notice'); b.textContent = msg || ''; b.hidden = !msg; }
function setStatus(){
  $('#status').textContent = cloudOk
    ? 'Данные хранятся в облаке приложения · версия схемы ' + SCHEMA
    : 'Облако не отвечает' + (loadError ? ' (' + loadError + ')' : '') + ' — изменения сейчас не сохраняются · версия схемы ' + SCHEMA;
}

/* Сохранение настроек: только после настоящей загрузки и только когда облако на связи. */
let saving = Promise.resolve();
function saveSettings(patch, failMsg){
  const next = Object.assign({}, settings || {}, patch, {schemaVersion:SCHEMA, updatedAt:new Date().toISOString()});
  saving = saving.then(() => db.doc('settings/main').set(next)).then(() => { settings = next; renderData(); })
    .catch(e => { toast(failMsg || 'Не получилось сохранить настройки'); console.error(e); });
  return saving;
}
function chooseTheme(id){
  applyTheme(id); lsSet('lifeapp.theme', id);
  if(!booted || !cloudOk){ toast('Тема включена, но не сохранится: облако не на связи'); return; }
  if(settings && settings.theme === id) return;
  saveSettings({theme:id}, 'Не получилось сохранить тему');
}

