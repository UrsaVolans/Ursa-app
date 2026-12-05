/* Разделы и шторки, потянуть вниз, фильтры, входящие, переключатели, первый рисунок */
/* Разделы и шторки */
/* Запоминаем открытый экран в sessionStorage (#55): живёт до закрытия приложения,
   при новом запуске с иконки снова открывается «Сегодня». */
/* Заметка под делом: долгий тап выделяет текст, а не начинает перетаскивание (#46).
   Перетаскивание вешаем на саму карточку, не на обёртку с заметкой. */
bindLongPress = (function(orig){
  return function(card, h){
    const target = card && card.classList && card.classList.contains('twrap')
      ? (card.querySelector('.task') || card)
      : card;
    return orig(target, h);
  };
})(bindLongPress);

let screenReady = false;
const SCREEN_VIEWS = new Set(['today','projects','project','spheres','diary']);
function rememberScreen(){
  if(!screenReady) return;
  const on = document.querySelector('.view.on');
  const view = on && on.id.slice(0, 2) === 'v-' ? on.id.slice(2) : '';
  if(!SCREEN_VIEWS.has(view)) return;
  const rec = {view};
  if(selDay) rec.day = ymd(selDay);
  if(projYear != null) rec.year = projYear;
  if(curProj) rec.projectId = curProj;
  if(dayFilter !== 'all') rec.filter = dayFilter;   // «Все / Задачи / Привычки» (#117)
  ssSet('lifeapp.screen', JSON.stringify(rec));
}
function restoreScreen(){
  let rec = null;
  try { rec = JSON.parse(ssGet('lifeapp.screen') || 'null'); } catch(e){ rec = null; }
  if(!rec || !SCREEN_VIEWS.has(rec.view)) return;
  if(rec.filter === 'tasks' || rec.filter === 'habits'){
    dayFilter = rec.filter;
    document.querySelectorAll('.filters .seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === dayFilter)));
  }
  if(typeof rec.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.day)){
    const [y, m, d] = rec.day.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if(!isNaN(dt.getTime()) && ymd(dt) === rec.day) selectDay(dt);
  }
  if(Number.isFinite(+rec.year) && +rec.year >= 1000 && +rec.year <= 9999) projYear = +rec.year;
  if(rec.view === 'project'){
    const p = rec.projectId && data.projects.get(rec.projectId);
    if(p && !p.deletedAt){ curProj = rec.projectId; show('project'); return; }
    show('projects');
    return;
  }
  show(rec.view);
}
function show(v){
  const prev = document.querySelector('.view.on');
  document.querySelectorAll('.view').forEach(s => { s.classList.toggle('on', s.id === 'v-'+v); s.classList.remove('enter'); });
  const next = $('#v-'+v);
  /* Анимацию появления не запускаем при первом показе после загрузки или обновления (#86). */
  if(screenReady && prev && next && prev !== next) next.classList.add('enter');
  document.querySelectorAll('.nav button').forEach(b => b.toggleAttribute('aria-current', b.dataset.v === (v === 'project' ? 'projects' : v)));
  document.querySelectorAll('.nav button[aria-current]').forEach(b => b.setAttribute('aria-current','page'));
  window.scrollTo({top:0});
  if(v === 'today') requestAnimationFrame(() => moveBar(false));
  if(v === 'projects') selectYear(projYear == null ? curYear() : projYear);
  if(v === 'project') renderProject();
  rememberScreen();
}
document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.v)));

function openSheet(id){ $('#scrim').classList.add('on'); $('#'+id).classList.add('on'); }
function closeSheets(){ $('#scrim').classList.remove('on'); document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); if(typeof cfResolve === 'function'){ const r = cfResolve; cfResolve = null; r(false); } }
$('#openSettings').addEventListener('click', () => openSheet('settings'));
$('#openInbox').addEventListener('click', () => { closeIbSort(); fillInbox(); openSheet('inbox'); });
$('#scrim').addEventListener('click', closeSheets);
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheets));
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeSheets(); });
/* Шторки тянутся пальцем вверх-вниз и, когда отпускаешь, мягко возвращаются на место. */
document.querySelectorAll('.sheet').forEach(sh => {
  let y0 = null, dragging = false;
  const start = y => { y0 = y; dragging = false; };
  const move = (y, e) => {
    if(y0 === null) return;
    const dy = y - y0;
    if(!dragging){
      if(Math.abs(dy) < 6) return;
      if(dy > 0 && sh.scrollTop > 0) { y0 = null; return; }   // сначала докручиваем содержимое
      if(dy < 0 && sh.scrollHeight > sh.clientHeight + 2 && sh.scrollTop + sh.clientHeight < sh.scrollHeight - 1) { y0 = null; return; }
      dragging = true; sh.style.transition = 'none';
    }
    const t = dy > 0 ? dy * .85 : dy * .3;                      // вверх — туже, как резинка
    lastT = t;
    sh.style.transform = 'translate(-50%,' + t + 'px)';
    if(e && e.cancelable) e.preventDefault();
  };
  let lastT = 0;
  const end = () => {
    if(dragging){
      sh.style.transition = ''; sh.style.transform = '';
      if(lastT > Math.min(160, sh.offsetHeight * .28)){ if(sh.id === 'confirm') cfDone(false); else closeSheets(); }
    }
    y0 = null; dragging = false; lastT = 0;
  };
  sh.addEventListener('touchstart', e => start(e.touches[0].clientY), {passive:true});
  sh.addEventListener('touchmove', e => move(e.touches[0].clientY, e), {passive:false});
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  sh.addEventListener('pointerdown', e => { if(e.pointerType === 'mouse' && e.target.closest('.grab,.sheethead h3')) { start(e.clientY); sh.setPointerCapture(e.pointerId); } });
  sh.addEventListener('pointermove', e => { if(e.pointerType === 'mouse') move(e.clientY, e); });
  sh.addEventListener('pointerup', e => { if(e.pointerType === 'mouse') end(); });
});

/* Потянуть вниз — полное обновление приложения (#27, #50).
   Индикатор — как в iPhone: 8 лучиков проявляются по одному, пока тянешь, и крутятся шагами после отпускания.
   Слушатель touchmove (он может отменять прокрутку, {passive:false}) висит на документе только пока идёт
   жест, который начался наверху страницы: обычная прокрутка его не ждёт и не дёргается (#44).
   Рисуем один раз за кадр (requestAnimationFrame) и только через transform и opacity. */
let ptr = null, ptrReloading = false, ptrHideTimer = 0, ptrFrame = 0, ptrPull = 0;
const PTR_THRESHOLD = 70, PTR_SLOP = 6, PTR_MAX = 140, PTR_VIEWS = new Set(['v-today','v-projects','v-spheres','v-project']);
function ptrPaint(pull){
  clearTimeout(ptrHideTimer);
  const el = $('#ptr'), progress = Math.min(1, Math.max(0, pull / PTR_THRESHOLD));
  const over = Math.min(1, Math.max(0, (pull - PTR_THRESHOLD) / (PTR_MAX - PTR_THRESHOLD)));
  el.classList.add('on'); el.classList.remove('settle');
  el.style.setProperty('--p', progress);
  el.style.transform = 'translate3d(-50%,' + ((progress - 1) * 60 + over * 40) + '%,0)';
}
function ptrQueue(pull){
  ptrPull = pull;
  if(!ptrFrame) ptrFrame = requestAnimationFrame(() => { ptrFrame = 0; ptrPaint(ptrPull); });
}
function ptrHide(){
  if(ptrReloading) return;
  const el = $('#ptr'); if(!el.classList.contains('on')) return;
  clearTimeout(ptrHideTimer); el.classList.remove('loading'); el.classList.add('settle');
  el.style.setProperty('--p', 0);
  el.style.transform = 'translate3d(-50%,-60%,0)';
  ptrHideTimer = setTimeout(() => { el.classList.remove('on', 'settle'); }, 200);
}
function ptrBlocked(){
  const view = $('.view.on');
  return !view || !PTR_VIEWS.has(view.id) || !!document.querySelector('.sheet.on,.scrim.on,.modepop:not([hidden]),.pop:not([hidden])') || !!(tdrag || drag || pdrag || pjd);
}
function ptrStop(){
  document.removeEventListener('touchmove', ptrMove);
  if(ptrFrame){ cancelAnimationFrame(ptrFrame); ptrFrame = 0; }
  ptr = null;
}
async function ptrReload(){
  if(ptrReloading) return;
  ptrReloading = true;
  const el = $('#ptr');
  clearTimeout(ptrHideTimer);
  el.classList.add('on', 'settle', 'loading');
  el.style.setProperty('--p', 1);
  el.style.transform = 'translate3d(-50%,0,0)';
  await Promise.allSettled([saving, ...writeJobs, ...queues.values()]);
  location.reload();
}
function ptrMove(e){
  if(!ptr) return;
  const t = [...e.touches].find(x => x.identifier === ptr.id);
  if(!t || e.touches.length !== 1 || window.scrollY > 0 || ptrBlocked()){ ptrStop(); ptrHide(); return; }
  const dx = t.clientX - ptr.x, dy = t.clientY - ptr.y;
  if(!ptr.pulling){
    if(Math.abs(dx) < PTR_SLOP && Math.abs(dy) < PTR_SLOP) return;
    if(Math.abs(dx) > Math.abs(dy) || dy <= 0){ ptrStop(); ptrHide(); return; }   // не наш жест: отпускаем прокрутку
    ptr.pulling = true; ptr.base = dy;                                             // отсчёт с нуля, без скачка на первых пикселях
  }
  if(e.cancelable) e.preventDefault();
  ptr.dy = Math.min(PTR_MAX, Math.max(0, dy - ptr.base)); ptrQueue(ptr.dy);
}
document.addEventListener('touchstart', e => {
  if(ptr){ ptrStop(); ptrHide(); }
  if(ptrReloading || e.touches.length !== 1 || window.scrollY > 0 || ptrBlocked()) return;
  if(e.target instanceof Element && e.target.closest('.days,.yrs,.navdock')) return;
  const t = e.touches[0]; ptr = {id:t.identifier, x:t.clientX, y:t.clientY, dy:0, base:0, pulling:false};
  document.addEventListener('touchmove', ptrMove, {passive:false});
}, {passive:true});
document.addEventListener('touchend', e => {
  if(!ptr || e.touches.length) return;
  const state = ptr; ptrStop();
  if(ptrBlocked()){ ptrHide(); return; }
  if(state.pulling && state.dy >= PTR_THRESHOLD) ptrReload(); else ptrHide();
}, {passive:true});
document.addEventListener('touchcancel', () => { ptrStop(); ptrHide(); }, {passive:true});

function pressGroup(sel, attr, after){
  document.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if(after) after(b.dataset[attr]);
  }));
}
pressGroup('.filters .seg button','f', v => { dayFilter = v || 'all'; fillTasks(); rememberScreen(); });
pressGroup('[data-pv]','pv', v => { projView = v === 'grid' ? 'grid' : 'big'; lsSet('lifeapp.projView', projView); renderProjects(); });
/* «Входящие» и «Когда-нибудь» — один список с сортировкой (#123) */
const IB_SORTS = [['new', 'Последние внесённые'], ['old', 'Сначала первые'], ['date', 'По дате'], ['sphere', 'По сфере'], ['project', 'По проекту']];
let ibSort = IB_SORTS.some(x => x[0] === lsGet('lifeapp.ibSort')) ? lsGet('lifeapp.ibSort') : 'new';
const hasLiveSphere = t => (t.sphereIds || []).some(id => { const sp = data.spheres.get(id); return sp && !sp.deletedAt; });
const isInbox = t => !t.deletedAt && t.status === 'open' && !t.projectId && !hasLiveSphere(t);
const isSomeday = t => !t.deletedAt && t.status === 'open' && !t.date && !inactiveTask(t);
const inInbox = t => isInbox(t) || isSomeday(t);
function inboxGroups(items){
  const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  if(ibSort === 'old') return [{items:items.sort((a, b) => newest(b, a))}];
  if(ibSort === 'date') return [{items:items.sort((a, b) => (!a.date - !b.date) || String(a.date || '').localeCompare(String(b.date || '')) || newest(a, b))}];
  if(ibSort === 'new') return [{items:items.sort(newest)}];
  const bySphere = ibSort === 'sphere';
  const recs = bySphere ? liveSpheres() : [...data.projects.values()].filter(p => !p.deletedAt).sort((a, b) => (a.order || 0) - (b.order || 0));
  const of = t => bySphere ? (t.sphereIds || []).map(sphereOf).filter(Boolean)[0] : projectOf(t.projectId);
  items.sort(newest);
  return [...recs.map(r => ({title:r.title || 'Без названия', items:items.filter(t => { const x = of(t); return x && x.id === r.id; })})),
    {title:bySphere ? 'Без сферы' : 'Без проекта', items:items.filter(t => !of(t))}].filter(g => g.items.length);
}
function fillInbox(){
  if(typeof data === 'undefined') return;
  const items = [...data.tasks.values()].filter(inInbox);
  const list = $('#ibList'); list.textContent = '';
  inboxGroups(items).forEach(g => {
    if(g.title){ const h = document.createElement('p'); h.className = 'label ibgroup'; h.textContent = g.title; list.append(h); }
    g.items.forEach(t => {
      const w = taskCard(t, t.date || todayKey(), {fromInbox:true});
      if(t.date){ const d = document.createElement('small'); d.className = 'ibdate'; d.textContent = new Date(t.date + 'T12:00').toLocaleDateString('ru-RU', {day:'numeric', month:'short'}); w.querySelector('.task').append(d); }
      list.append(w);
    });
  });
  $('#ibEmptyBox').hidden = items.length > 0;
}
function closeIbSort(){ $('#ibSortPop').hidden = true; $('#ibSortBtn').setAttribute('aria-expanded', 'false'); }
function openIbSort(){
  const p = $('#ibSortPop'); p.textContent = '';
  IB_SORTS.forEach(([k, name]) => {
    const b = document.createElement('button'); b.className = 'mrow'; b.dataset.sort = k; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(k === ibSort));
    b.innerHTML = '<span></span>' + (k === ibSort ? svgOf(GIC.check, 18, 2.4) : '');
    b.querySelector('span').textContent = name;
    b.addEventListener('click', () => { ibSort = k; lsSet('lifeapp.ibSort', k); closeIbSort(); fillInbox(); });
    p.append(b);
  });
  p.hidden = false; $('#ibSortBtn').setAttribute('aria-expanded', 'true');
}
$('#ibSortBtn').addEventListener('click', () => { if($('#ibSortPop').hidden) openIbSort(); else closeIbSort(); });
document.addEventListener('pointerdown', e => { if(!$('#ibSortPop').hidden && !e.target.closest('#ibSortPop,#ibSortBtn')) closeIbSort(); });
$('#ibAdd').addEventListener('click', () => openTaskEd(null, 'any', 'inbox', {date:null}));
document.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if(b) openTaskEd(null, PART_KEYS[+b.dataset.add]); });

function setInbox(n){ const b = $('#openInbox'); b.classList.toggle('dim', !n); b.setAttribute('aria-label', 'Входящие и когда-нибудь' + (n ? '' : ': пусто')); }
photoDemo = lsGet('lifeapp.photoDemo') !== 'off';
$('#photoDemo').setAttribute('aria-checked', String(photoDemo));
$('#photoDemo').addEventListener('click', () => { photoDemo = !photoDemo; lsSet('lifeapp.photoDemo', photoDemo ? 'on' : 'off'); $('#photoDemo').setAttribute('aria-checked', String(photoDemo)); renderDays(); });
/* Переключатель вида полосы вех: а/б, по умолчанию а (#3) */
msFill = lsGet('lifeapp.msFill') === 'b' ? 'b' : 'a';
$('#msFillTgl').setAttribute('aria-checked', String(msFill === 'b'));
$('#msFillTgl').addEventListener('click', () => { msFill = msFill === 'b' ? 'a' : 'b'; lsSet('lifeapp.msFill', msFill); $('#msFillTgl').setAttribute('aria-checked', String(msFill === 'b')); renderProject(); });
selectDay(nowDay()); renderParts(); renderThemes(); setStatus(); setInbox(0);
const _selectDay = selectDay;
selectDay = function(d, opt){ _selectDay(d, opt); rememberScreen(); };
const _selectYear = selectYear;
selectYear = function(y, opt){ _selectYear(y, opt); rememberScreen(); };

