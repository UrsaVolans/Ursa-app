/* Сферы */
/* ===== Сферы ===== */
const COLORS = ['#F08A3C','#4CC38A','#3CC4E8','#8B6CF0','#F06CA8','#F2B730','#4C8DF0','#F0605A','#2FB8A6','#9BCB3C'];
const ICONS = {
  people:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .3 5.5 2.7 5.5 5.8"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
  case:'<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 13h18"/>',
  coin:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.3c-.5-.9-1.6-1.5-2.8-1.5-1.6 0-2.8.9-2.8 2.1 0 2.8 5.8 1.4 5.8 4.2 0 1.2-1.3 2.1-3 2.1-1.3 0-2.4-.6-2.9-1.5M12 6.5v1.3M12 16.2v1.3"/>',
  leaf:'<path d="M5 19c0-8 5.5-13 15-14-1 9.5-6 15-14 15"/><path d="M5 19 13 11"/>',
  home:'<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19z"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  sprout:'<path d="M12 20v-8"/><path d="M12 12c0-4 2.7-6.5 7-6.5 0 4.3-2.8 6.5-7 6.5zM12 14c0-3.3-2.3-5.5-6-5.5 0 3.6 2.4 5.5 6 5.5z"/>',
  star:'<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  book:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  paw:'<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 11.5c-2.8 0-5 3-5 5.2 0 1.6 1.2 2.3 2.6 2.3 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.7 2.6-2.3 0-2.2-2.2-5.2-5-5.2z"/>',
  brush:'<path d="M15 4.5 19.5 9 11 17.5 6.5 13z"/><path d="M6.5 13c-2 0-3 1.5-3 3.2 0 1.5-.5 2.6-1 3.3 2.7.2 6.2-.4 7.5-3"/>'
};
/* Иконки для пилюли проекта (задача 9.1) */
const PIC = {
  bed:'<path d="M3 18v-8m0 4h18v4m0-4v-1.5a2.5 2.5 0 0 0-2.5-2.5H11v4"/><circle cx="7" cy="11.5" r="1.5"/>',
  apple:'<path d="M12 7.5c-1.5-1-4.5-1-6 1.5s-.5 7 1.5 9.5c1.3 1.6 3 1.5 4.5.7 1.5.8 3.2.9 4.5-.7 2-2.5 3-7 1.5-9.5s-4.5-2.5-6-1.5z"/><path d="M12 7.5c0-2 1-3.5 3-4"/>',
  dumbbell:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  chat:'<path d="M4 5.5h16v10H9l-5 4z"/>',
  gift:'<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8zm0 0c1-3 5-4 5-1.5S14 8 12 8z"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1"/>',
  laptop:'<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
  chart:'<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  pen:'<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2 2M14 9l2 2"/>',
  cup:'<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16"/>',
  music:'<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  camera:'<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  cap:'<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5v5"/>',
  bulb:'<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.5 1.5-1.5 2.5h-4c0-1-.7-1.9-1.5-2.5z"/>',
  globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 3 2.5 14 0 17M12 3.5c-2.5 3-2.5 14 0 17"/>',
  wallet:'<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zM4 7l11-3v3"/><circle cx="16" cy="13.5" r="1"/>',
  card:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  plane:'<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m10 13 4-4"/>',
  mountain:'<path d="M3 19 9.5 8l4 6.5 2-3L21 19z"/>',
  game:'<rect x="3" y="7.5" width="18" height="10" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>'
};
const SEED = [
  {title:'Семья и друзья', icon:'people', includes:'близкие, друзья, общение'},
  {title:'Партнёр', icon:'heart', includes:'отношения, время вдвоём'},
  {title:'Карьера', icon:'case', includes:'работа, поиск работы, учёба для работы'},
  {title:'Финансы', icon:'coin', includes:'деньги, бюджет, накопления'},
  {title:'Здоровье', icon:'leaf', includes:'тело, сон, питание, движение'},
  {title:'Дом', icon:'home', includes:'быт, уют, порядок'},
  {title:'Досуг и творчество', icon:'smile', includes:'хобби, творчество, игры'},
  {title:'Личностный рост', icon:'sprout', includes:'развитие, обучение, осознанность'}
];
const icSvg = (k, size) => '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || PIC[k] || ICONS.star) + '</svg>';
function rgba(hex, a){ const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function lighten(hex, k){ const n = parseInt(hex.slice(1), 16); const f = c => Math.round(c + (255 - c) * k); return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
/* Светящийся значок сферы (образец «A + C», дизайн-спек 27.11) */
function glow(el, color, r){
  el.style.background = 'radial-gradient(circle at 50% 40%,' + lighten(color, .28) + ',' + color + ' 70%)';
  el.style.boxShadow = '0 0 ' + (r || 22) + 'px ' + rgba(color, .6) + ',inset 0 0 10px rgba(255,220,180,.45)';
}
const liveSpheres = () => [...data.spheres.values()].filter(x => !x.deletedAt && !x.archived).sort((a, b) => (a.order || 0) - (b.order || 0));
function nextColor(){ const used = new Set(liveSpheres().map(x => x.color)); return COLORS.find(c => !used.has(c)) || COLORS[liveSpheres().length % COLORS.length]; }

function renderSpheres(){
  if(typeof data === 'undefined' || drag) return;
  const box = $('#sphereList'); box.textContent = '';
  const list = liveSpheres();
  if(!list.length){
    const e = document.createElement('div'); e.className = 'card empty';
    e.innerHTML = '<strong>Сфер пока нет</strong><p>Добавь свою или возьми классический набор.</p>';
    const b = document.createElement('button'); b.className = 'btn ghost'; b.style.marginTop = 'var(--sp-7)'; b.textContent = 'Показать классический набор';
    b.addEventListener('click', () => openOnboard());
    e.append(b); box.append(e); return;
  }
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  list.forEach(sp => {
    const done = [...data.tasks.values()].filter(t => !t.deletedAt && t.status === 'done' && (t.sphereIds || []).includes(sp.id) && t.doneAt && new Date(t.doneAt) >= weekAgo).length;
    const card = document.createElement('div'); card.className = 'card sph'; card.dataset.id = sp.id;
    const b = document.createElement('button'); b.className = 'main';
    const ic = document.createElement('span'); ic.className = 'ic'; glow(ic, sp.color || COLORS[0]); ic.innerHTML = icSvg(sp.icon, 24);
    const nm = document.createElement('span'); nm.className = 'nm';
    const t = document.createElement('b'); t.textContent = sp.title || 'Без названия';
    const sm = document.createElement('small'); sm.textContent = '0м · ' + done + ' дел · 0 привычек — за неделю';
    nm.append(t, sm); b.append(ic, nm);
    b.addEventListener('click', () => openSphereEd(sp.id));
    bindLongPress(card);
    card.append(b); box.append(card);
  });
}

/* Порядок сфер: тянуть за точки справа. Палец — через touch-события (в айфоне так надёжнее), мышь — через pointer. */
let drag = null;
function startDrag(y, card){
  if(!booted || !cloudOk){ canWrite(); return false; }
  const cards = [...$('#sphereList').querySelectorAll('.sph')];
  const idx = cards.indexOf(card), step = card.offsetHeight + 10;
  drag = {card, cards, idx, to:idx, step, y0:y, dy:0, raf:0};
  card.classList.add('drag');
  cards.forEach(c => { if(c !== card) c.classList.add('shifting'); });
  return true;
}
function paintDrag(){
  if(!drag) return;
  drag.raf = 0;
  const {dy, idx, step, cards, card} = drag;
  card.style.transform = 'translate3d(0,' + dy + 'px,0) scale(1.02)';
  const to = Math.max(0, Math.min(cards.length - 1, idx + Math.round(dy / step)));
  drag.to = to;
  cards.forEach((c, i) => {
    if(c === card) return;
    let shift = 0;
    if(to > idx && i > idx && i <= to) shift = -step;
    if(to < idx && i < idx && i >= to) shift = step;
    c.style.transform = shift ? 'translate3d(0,' + shift + 'px,0)' : '';
  });
}
function moveDrag(y){ if(!drag) return; drag.dy = y - drag.y0; if(!drag.raf) drag.raf = requestAnimationFrame(paintDrag); }
async function endDrag(){
  if(!drag) return;
  const {idx, to, cards, raf} = drag; drag = null;
  if(raf) cancelAnimationFrame(raf);
  const ids = cards.map(c => c.dataset.id);
  const [moved] = ids.splice(idx, 1); ids.splice(to, 0, moved);
  cards.forEach(c => { c.classList.remove('drag', 'shifting'); c.style.transform = ''; });
  if(idx === to) return;
  ids.forEach((id, i) => { const sp = data.spheres.get(id); if(sp) data.spheres.set(id, Object.assign({}, sp, {order:i + 1})); });
  renderSpheres();
  for(let i = 0; i < ids.length; i++){ const sp = data.spheres.get(ids[i]); if(sp) await put('spheres', sp); }
}
/* Долгий тап (≈0,4 с) захватывает карточку; дальше тянешь. Быстрое движение до этого — обычная прокрутка. */
let suppressClick = false;
function bindLongPress(card, h){
  h = h || {start:y => startDrag(y, card), move:moveDrag, end:endDrag};
  let timer = 0, sx = 0, sy = 0, armed = false;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  const own = e => e.target.closest && e.target.closest('.hval,.hminus');   // у значения привычки свой долгий тап
  const arm = (x, y) => { sx = x; sy = y; armed = false; cancel();
    timer = setTimeout(() => { timer = 0; if(h.start(sy)){ armed = true; suppressClick = true; if(navigator.vibrate) try { navigator.vibrate(12); } catch(e){} } }, 420); };
  card.addEventListener('touchstart', e => { if(e.touches.length === 1 && !own(e)) arm(e.touches[0].clientX, e.touches[0].clientY); }, {passive:true});
  card.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if(armed){ e.preventDefault(); h.move(t.clientY); return; }
    if(timer && (Math.abs(t.clientX - sx) > 8 || Math.abs(t.clientY - sy) > 8)) cancel();
  }, {passive:false});
  const fin = () => { cancel(); if(armed){ armed = false; h.end(); setTimeout(() => { suppressClick = false; }, 50); } };
  card.addEventListener('touchend', fin); card.addEventListener('touchcancel', fin);
  card.addEventListener('contextmenu', e => e.preventDefault());
  card.addEventListener('pointerdown', e => { if(e.pointerType === 'mouse' && e.button === 0 && !own(e)){ arm(e.clientX, e.clientY); try { card.setPointerCapture(e.pointerId); } catch(err){} } });
  card.addEventListener('pointermove', e => {
    if(e.pointerType !== 'mouse') return;
    if(armed){ h.move(e.clientY); return; }
    if(timer && (Math.abs(e.clientX - sx) > 6 || Math.abs(e.clientY - sy) > 6)) cancel();
  });
  card.addEventListener('pointerup', e => { if(e.pointerType === 'mouse') fin(); });
  card.addEventListener('click', e => { if(suppressClick){ e.stopPropagation(); e.preventDefault(); } }, true);
}

/* Первый запуск: классический набор, можно снять и переименовать */
let obRows = [];
function openOnboard(){
  obRows = SEED.map((x, i) => Object.assign({on:true, color:COLORS[i]}, x));
  const box = $('#obList'); box.textContent = '';
  obRows.forEach((r, i) => {
    const row = document.createElement('div'); row.className = 'obrow';
    const chk = document.createElement('button'); chk.className = 'chk'; chk.setAttribute('role','checkbox'); chk.setAttribute('aria-checked','true'); chk.setAttribute('aria-label','Взять сферу');
    chk.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
    const ic = document.createElement('span'); ic.className = 'ic'; glow(ic, r.color, 14); ic.innerHTML = icSvg(r.icon, 21);
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = r.title; inp.maxLength = 60; inp.setAttribute('aria-label','Название сферы');
    inp.addEventListener('input', () => { r.title = inp.value; });
    chk.addEventListener('click', () => { r.on = !r.on; chk.setAttribute('aria-checked', String(r.on)); row.classList.toggle('off', !r.on); });
    row.append(chk, ic, inp); box.append(row);
  });
  closeSheets(); openSheet('onboard');
}
$('#obGo').addEventListener('click', async () => {
  if(!canWrite()) return;
  const pick = obRows.filter(r => r.on && r.title.trim());
  closeSheets();
  let n = 0, base = liveSpheres().length;
  for(const r of pick){ if(await put('spheres', {title:r.title.trim(), includes:r.includes, icon:r.icon, color:r.color, order:base + n + 1, vision:'', archived:false})) n++; else break; }
  await saveSettings({spheresSetup:true});
  toast(n ? 'Сферы на месте: ' + n + ' 🌿' : 'Сферы не сохранились');
  show('spheres');
});
$('#obSkip').addEventListener('click', () => { closeSheets(); if(booted && cloudOk) saveSettings({spheresSetup:true}); });

/* Правка сферы */
let seId = null, seColor = null, seIcon = null;
function paintPickers(){
  $('#seColors').innerHTML = COLORS.map(c => '<button role="radio" aria-checked="' + (c === seColor) + '" aria-label="Цвет ' + c + '" data-c="' + c + '" style="background:' + c + '"></button>').join('');
  $('#seIcons').innerHTML = Object.keys(ICONS).map(k => '<button role="radio" aria-checked="' + (k === seIcon) + '" aria-label="Значок" data-i="' + k + '">' + icSvg(k) + '</button>').join('');
}
$('#seColors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if(b){ seColor = b.dataset.c; paintPickers(); } });
$('#seIcons').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if(b){ seIcon = b.dataset.i; paintPickers(); } });
function openSphereEd(id){
  const sp = id ? data.spheres.get(id) : null;
  seId = id || null; seColor = sp ? sp.color : nextColor(); seIcon = sp ? sp.icon : 'star';
  $('#seTitle').textContent = sp ? 'Сфера' : 'Новая сфера';
  $('#seName').value = sp ? sp.title || '' : ''; $('#seInc').value = sp ? sp.includes || '' : '';
  $('#seDel').hidden = !sp;
  paintPickers(); closeSheets(); openSheet('sphereEd');
  if(!sp) setTimeout(() => $('#seName').focus(), 350);
}
$('#newSphere').addEventListener('click', () => openSphereEd(null));
$('#seSave').addEventListener('click', async () => {
  const title = $('#seName').value.trim();
  if(!title){ toast('Нужно название'); $('#seName').focus(); return; }
  const cur = seId ? data.spheres.get(seId) : null;
  const rec = Object.assign({}, cur || {order:liveSpheres().length + 1, vision:'', archived:false}, {title, includes:$('#seInc').value.trim(), color:seColor, icon:seIcon});
  if(await put('spheres', rec)){ closeSheets(); toast(cur ? 'Сохранено' : 'Сфера добавлена 🌿'); if(!settings || !settings.spheresSetup) saveSettings({spheresSetup:true}); }
});
$('#seDel').addEventListener('click', async () => {
  const sp = seId && data.spheres.get(seId); if(!sp) return;
  if(!await askConfirm('Убрать сферу «' + sp.title + '»?', 'Сфера уйдёт из списка. Дела и проекты останутся, у них просто пропадёт эта сфера. Вернуть можно из бэкапа или файла.', 'Убрать', true)) return;
  if(await put('spheres', Object.assign({}, sp, {deletedAt:new Date().toISOString()}))) toast('Сфера убрана');
});

