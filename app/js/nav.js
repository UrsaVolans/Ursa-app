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
  ssSet('lifeapp.screen', JSON.stringify(rec));
}
function restoreScreen(){
  let rec = null;
  try { rec = JSON.parse(ssGet('lifeapp.screen') || 'null'); } catch(e){ rec = null; }
  if(!rec || !SCREEN_VIEWS.has(rec.view)) return;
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
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-'+v));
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
$('#openInbox').addEventListener('click', () => { setIb('in'); openSheet('inbox'); });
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

/* Потянуть вниз — полное обновление приложения (#27). Не трогаем системную «резинку»,
   пока жест не распознан как вертикальный; горизонтальные полосы и шторки живут своей жизнью. */
let ptr = null, ptrReloading = false, ptrHideTimer = 0;
const PTR_THRESHOLD = 70, PTR_VIEWS = new Set(['v-today','v-projects','v-spheres','v-project']);
function ptrPaint(pull){
  clearTimeout(ptrHideTimer);
  const el = $('#ptr'), progress = Math.min(1, Math.max(0, pull / PTR_THRESHOLD));
  el.classList.add('on'); el.classList.remove('settle');
  el.style.transform = 'translate(-50%,' + (-56 + 72 * progress) + 'px) scale(' + (.5 + .5 * progress) + ')';
  el.querySelector('svg').style.transform = 'rotate(' + (pull * 3) + 'deg)';
}
function ptrHide(){
  if(ptrReloading) return;
  const el = $('#ptr'); if(!el.classList.contains('on')) return;
  clearTimeout(ptrHideTimer); el.classList.remove('loading'); el.classList.add('settle');
  el.style.transform = 'translate(-50%,-56px) scale(.5)';
  ptrHideTimer = setTimeout(() => { el.classList.remove('on', 'settle'); el.querySelector('svg').style.transform = ''; }, 180);
}
function ptrBlocked(){
  const view = $('.view.on');
  return !view || !PTR_VIEWS.has(view.id) || !!document.querySelector('.sheet.on,.scrim.on,.modepop:not([hidden]),.pop:not([hidden])') || !!(tdrag || drag || pdrag || pjd);
}
async function ptrReload(){
  if(ptrReloading) return;
  ptrReloading = true; ptrPaint(PTR_THRESHOLD); $('#ptr').classList.add('loading');
  await Promise.allSettled([saving, ...writeJobs, ...queues.values()]);
  location.reload();
}
document.addEventListener('touchstart', e => {
  if(ptrReloading || e.touches.length !== 1 || window.scrollY > 0 || ptrBlocked()) return;
  if(e.target instanceof Element && e.target.closest('.days,.yrs,.navdock')) return;
  const t = e.touches[0]; ptr = {id:t.identifier, x:t.clientX, y:t.clientY, dy:0, pulling:false};
}, {passive:true});
document.addEventListener('touchmove', e => {
  if(!ptr) return;
  const t = [...e.touches].find(x => x.identifier === ptr.id);
  if(!t || e.touches.length !== 1 || window.scrollY > 0 || ptrBlocked()){ ptr = null; ptrHide(); return; }
  const dx = t.clientX - ptr.x, dy = t.clientY - ptr.y;
  if(!ptr.pulling){
    if(Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    if(Math.abs(dx) > Math.abs(dy) || dy <= 0){ ptr = null; ptrHide(); return; }
    ptr.pulling = true;
  }
  if(e.cancelable) e.preventDefault();
  ptr.dy = Math.min(140, dy); ptrPaint(ptr.dy);
}, {passive:false});
document.addEventListener('touchend', e => {
  if(!ptr || e.touches.length) return;
  if(ptrBlocked()){ ptr = null; ptrHide(); return; }
  const state = ptr; ptr = null;
  if(state.pulling && state.dy >= PTR_THRESHOLD) ptrReload(); else ptrHide();
}, {passive:true});
document.addEventListener('touchcancel', () => { ptr = null; ptrHide(); }, {passive:true});

function pressGroup(sel, attr, after){
  document.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if(after) after(b.dataset[attr]);
  }));
}
pressGroup('.filters .seg button','f', v => { dayFilter = v || 'all'; fillTasks(); });
pressGroup('[data-pv]','pv', v => { projView = v === 'grid' ? 'grid' : 'big'; lsSet('lifeapp.projView', projView); renderProjects(); });
let ibMode = 'in';
const hasLiveSphere = t => (t.sphereIds || []).some(id => { const sp = data.spheres.get(id); return sp && !sp.deletedAt; });
const isInbox = t => !t.deletedAt && t.status === 'open' && !t.projectId && !hasLiveSphere(t);
const isSomeday = t => !t.deletedAt && t.status === 'open' && !t.date && !inactiveTask(t);
function fillInbox(){
  if(typeof data === 'undefined') return;
  const items = [...data.tasks.values()].filter(ibMode === 'some' ? isSomeday : isInbox).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const list = $('#ibList'); list.textContent = '';
  items.forEach(t => {
    const w = taskCard(t, t.date || todayKey(), {fromInbox:true});
    if(t.date){ const d = document.createElement('small'); d.className = 'ibdate'; d.textContent = new Date(t.date + 'T12:00').toLocaleDateString('ru-RU', {day:'numeric', month:'short'}); w.querySelector('.task').append(d); }
    list.append(w);
  });
  $('#ibEmptyBox').hidden = items.length > 0;
}
function setIb(m){
  ibMode = m;
  const some = m === 'some';
  $('#inTitle').textContent = some ? 'Когда-нибудь' : 'Входящие';
  $('#inboxEmpty').textContent = some ? 'Пусто — нет дел без даты' : 'Пусто — всё разложено по местам 🌿';
  document.querySelectorAll('[data-ib]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ib === m)));
  fillInbox();
}
document.querySelectorAll('[data-ib]').forEach(b => b.addEventListener('click', () => setIb(b.dataset.ib)));
$('#ibAdd').addEventListener('click', () => openTaskEd(null, 'any', 'inbox', ibMode === 'some' ? {date:null} : {}));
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

