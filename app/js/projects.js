/* Проекты: список, годы, настройки проекта */
/* ===== Проекты: список, годы, настройки (задача 9.1, 29.11) ===== */
const PSTAT = {active:{t:'В процессе', ic:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/>'},
  frozen:{t:'Заморожен', ic:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'},
  done:{t:'Завершён', ic:'<path d="m5 12 5 5 9-10"/>'},
  cancelled:{t:'Отменён', ic:'<circle cx="12" cy="12" r="8.5"/><path d="m6 18 12-12"/>'}};
const PIC_GROUPS = [['Здоровье',['leaf','heart','bed','apple','dumbbell','moon']],['Люди',['people','smile','chat','gift','phone','paw']],['Работа',['case','laptop','chart','target','pen','star']],['Дом',['home','sprout','key','cup']],['Творчество',['brush','music','camera','video']],['Учёба',['book','cap','bulb','globe']],['Деньги',['coin','wallet','card']],['Отдых',['sun','plane','mountain','game']]];
const icInner = k => ICONS[k] || PIC[k] || ICONS.star;
let projView = lsGet('lifeapp.projView') === 'grid' ? 'grid' : 'big';
let projYear = null, pdrag = null, pe = null;
const openSecs = new Set();
const curYear = () => nowDay().getFullYear();
const liveProjects = () => [...data.projects.values()].filter(p => !p.deletedAt);
/* приглушить насыщенность: подмешать серый той же яркости */
function mute(hex, k){ const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255, y = .2126 * r + .7152 * g + .0722 * b; const f = c => Math.round(c + (y - c) * k); return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join(''); }
function darken(hex, k){ const n = parseInt(hex.slice(1), 16); const f = c => Math.round(c * (1 - k)); return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
function plural(n, f){ n = Math.abs(n) % 100; const d = n % 10; return n > 10 && n < 20 ? f[2] : d === 1 ? f[0] : d >= 2 && d <= 4 ? f[1] : f[2]; }
function daysLeft(deadline){
  const n = Math.round((new Date(deadline + 'T12:00') - new Date(todayKey() + 'T12:00')) / 864e5);
  if(n === 0) return 'дедлайн сегодня';
  return n > 0 ? 'ещё ' + n + ' ' + plural(n, ['день','дня','дней']) : 'просрочен на ' + (-n) + ' ' + plural(-n, ['день','дня','дней']);
}
function projStats(id){
  let min = 0, done = 0; const ids = new Set();
  for(const t of data.tasks.values()) if(!t.deletedAt && t.projectId === id){ ids.add(t.id); if(t.status === 'done') done++; }
  for(const m of data.timeLogs.values()) for(const day of Object.values(m.days || {})) for(const [tid, v] of Object.entries(day)) if(ids.has(tid)) min += v;
  return {min, done};
}
/* обложка: сжатое фото с телефона (data:) или картинка, лежащая рядом со страницей (covers/…) */
const okCover = c => typeof c === 'string' && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(c) || /^covers\/[a-z0-9-]+\.jpg$/.test(c));
/* Светлая или тёмная обложка: меряем яркость картинки и выбираем тёмный или белый текст (29.11) */
const toneCache = new Map();
function coverTone(src, cb){
  const key = src.length + ':' + src.slice(-48);
  if(toneCache.has(key)){ cb(toneCache.get(key)); return; }
  const img = new Image();
  img.onload = () => {
    try {
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data; let sum = 0, n = 0;
      for(let y = 0; y < 24; y++) for(let x = 0; x < 24; x++){ if(y > 5 && y < 14) continue; const i = (y * 24 + x) * 4; sum += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; n++; }
      const light = sum / n / 255 > .62; toneCache.set(key, light); cb(light);
    } catch(e){ cb(false); }
  };
  img.onerror = () => cb(false);
  img.src = src;
}
/* Градиент сферы — и когда обложки нет, и когда картинка не загрузилась (битая ссылка, нет файла, сеть) */
function projBg(el, p){
  const sp = (p.sphereIds || []).map(sphereOf).filter(Boolean)[0], c = (sp && sp.color) || '#8B6CF0';
  const m = mute(c, .2), gradient = 'radial-gradient(circle at 78% 22%,' + lighten(m, .82) + ',' + lighten(m, .66) + ' 55%,' + lighten(m, .5) + ' 115%)';
  const noCover = () => { el.style.backgroundImage = gradient; el.classList.add('nocover', 'light'); el.classList.remove('lightcover'); };
  if(!okCover(p.cover)){ noCover(); return sp; }
  const src = p.cover;
  el._coverSrc = src;
  el.style.backgroundImage = 'url("' + src + '")';
  const img = new Image();
  img.onerror = () => { if(el._coverSrc === src) noCover(); };
  img.src = src;
  return sp;
}
/* Кольцо дедлайна: внутри — сколько дней осталось, заполнение — сколько прошло от создания проекта до дедлайна */
function dlRing(p){
  const today = todayKey(), dl = new Date(p.deadline + 'T12:00');
  const n = Math.round((dl - new Date(today + 'T12:00')) / 864e5);
  const start = String(p.createdAt || '').slice(0, 10) || today;
  const total = Math.max(1, Math.round((dl - new Date(start + 'T12:00')) / 864e5));
  const frac = Math.min(1, Math.max(0, 1 - n / total)), C = 2 * Math.PI * 22.5;
  const w = document.createElement('span'); w.className = 'pring' + (n < 0 ? ' late' : '');
  w.innerHTML = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22.5" class="tr"/><circle cx="26" cy="26" r="22.5" class="pg" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 26 26)"/></svg><b></b><small></small>';
  w.querySelector('b').textContent = Math.abs(n);
  w.querySelector('small').textContent = n < 0 ? 'просроч.' : plural(n, ['день','дня','дней']);
  w.setAttribute('role', 'img'); w.setAttribute('aria-label', daysLeft(p.deadline));
  return w;
}
function projCard(p, grid){
  const st = PSTAT[p.status] || PSTAT.active, s = projStats(p.id);
  const c = document.createElement('button'); c.className = 'pcard' + (grid ? ' small' : '') + (p.status && p.status !== 'active' ? ' faded' : ''); c.dataset.id = p.id;
  const sp = projBg(c, p);
  if(!okCover(p.cover)) c.classList.add('nocover', 'light');
  else coverTone(p.cover, light => c.classList.toggle('lightcover', light));
  const top = document.createElement('div'); top.className = 'ptop';
  let side = null;
  const meta = document.createElement('span'); meta.className = 'pstat';
  if(st.ic) meta.insertAdjacentHTML('beforeend', svgOf(st.ic, 14, 2.2));
  if(grid){ if(st.ic) top.append(meta); }
  else {
    meta.append(document.createTextNode(st.t));
    top.append(meta);
    side = document.createElement('div'); side.className = 'pside';
    const pill = document.createElement('span'); pill.className = 'ppill'; pill.innerHTML = svgOf(icInner(p.icon), 20); side.append(pill);
    if(p.deadline && p.status !== 'done' && p.status !== 'cancelled') side.append(dlRing(p));
  }
  const bot = document.createElement('div'); bot.className = 'pbot';
  const left = document.createElement('div'); left.className = 'pleft';
  const tt = document.createElement('b'); tt.className = 'ptitle'; tt.textContent = p.title || 'Без названия'; left.append(tt);
  if(sp){ const ss = document.createElement('span'); ss.className = 'psph'; const d = document.createElement('i'); d.style.background = sp.color; ss.append(d, document.createTextNode(sp.title)); left.append(ss); }
  const nums = document.createElement('span'); nums.className = 'pnums';
  nums.innerHTML = svgOf('<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2 1.5M10 3h4"/>', 15) + '<em></em>' + svgOf('<path d="m3 13 4 4 8-9M11 16l1 1 8-9"/>', 15) + '<em></em>' + svgOf('<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>', 15) + '<em></em>';
  const em = nums.querySelectorAll('em'); em[0].textContent = s.min ? fmtMin(s.min) : '--'; em[1].textContent = s.done || '--'; em[2].textContent = '--';
  bot.append(left, nums);
  const shade = document.createElement('i'); shade.className = 'pshade'; shade.setAttribute('aria-hidden', 'true');
  c.append(shade, top, bot); if(side) c.append(side);
  c.setAttribute('aria-label', (p.title || 'Проект') + ', ' + st.t.toLowerCase());
  c.addEventListener('click', () => openProject(p.id));
  return c;
}
/* Штрих под выбранным годом плавает, как под днём в «Сегодня» */
function placeYearBar(animate){
  const yb = $('#yrs'), bar = yb.querySelector('.daybar'), sel = yb.querySelector('[aria-pressed=true]');
  if(!bar || !sel || !sel.offsetWidth) return;
  if(!animate) bar.style.transition = 'none';
  bar.style.transform = 'translateX(' + (sel.offsetLeft + sel.offsetWidth / 2) + 'px)';
  if(!animate){ bar.offsetWidth; bar.style.transition = ''; }
}
window.addEventListener('resize', () => placeYearBar(false));
/* Прокрутка — только когда выбранный год не виден целиком (#33) */
function scrollSelYear(smooth){
  const yb = $('#yrs'), sel = yb.querySelector('[aria-pressed=true]');
  if(!sel || calendarFullyVisible(yb, sel)) return;
  yb.scrollTo({left:sel.offsetLeft - (yb.clientWidth - sel.offsetWidth) / 2, behavior:smooth ? 'smooth' : 'auto'});
}
/* Полоса годов тоже листается: у края добавляется ещё год (задача #14) */
let yrsFrom = null, yrsTo = null, yrMotionUntil = 0, yrExtendTimer = 0, yrExtendDir = 0;
function queueYearExtend(dir){
  yrExtendDir = dir; clearTimeout(yrExtendTimer);
  yrExtendTimer = setTimeout(() => {
    if(Date.now() < yrMotionUntil){ queueYearExtend(yrExtendDir); return; }
    const next = yrExtendDir; yrExtendDir = 0;
    if(next) extendYears(next);
  }, Math.max(120, yrMotionUntil - Date.now()));
}
function selectYear(y, {pop = false} = {}){
  y = +y; if(!y) return;
  projYear = y;
  const cy = curYear(), all = liveProjects();
  $('#backYear').hidden = y === cy;
  if(pop) yrMotionUntil = Date.now() + 450;
  let lo = Math.min(cy - 5, y - 3), hi = Math.max(cy + 5, y + 3);   // запас лет заранее: тап по видимому году не пересоздаёт кнопки, и год встаёт по центру (#105)
  all.forEach(p => { const py = +p.year || cy; lo = Math.min(lo, py); hi = Math.max(hi, py); });
  if(yrsFrom == null){ yrsFrom = lo; yrsTo = hi; }
  else { yrsFrom = Math.min(yrsFrom, lo); yrsTo = Math.max(yrsTo, hi); }
  const yb = $('#yrs'), ykey = yrsFrom + ':' + yrsTo;
  const paint = () => {
    yb.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.y === y)));
    placeYearBar(pop);
    scrollSelYear(pop);
    pulseCalendar(yb.querySelector('[aria-pressed=true]'), pop);
  };
  renderProjects();
  if(yb.dataset.key !== ykey){ yb.dataset.key = ykey; renderYears(null, paint); }
  else paint();
}
function renderYears(preserve, ready){
  const yb = $('#yrs'), prevLeft = preserve ? yb.scrollLeft : 0, prevWidth = preserve ? yb.scrollWidth : 0;
  yb.textContent = '';
  for(let y = yrsFrom; y <= yrsTo; y++){
    const b = document.createElement('button'); b.textContent = y; b.dataset.y = y;
    if(y === curYear()) b.setAttribute('aria-current', 'date');
    b.addEventListener('animationend', () => b.classList.remove('dpulse'));
    b.addEventListener('click', () => { if(projYear !== y) selectYear(y, {pop:true}); });
    yb.append(b);
  }
  const bar = document.createElement('i'); bar.className = 'daybar'; bar.setAttribute('aria-hidden', 'true'); yb.append(bar);
  yb.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.y === projYear)));
  requestAnimationFrame(() => {
    if(preserve) yb.scrollLeft = prevLeft + (preserve.adjust ? yb.scrollWidth - prevWidth : 0);
    if(ready) ready(); else placeYearBar(false);
  });
}
function extendYears(dir){
  if(Date.now() < yrMotionUntil){ queueYearExtend(dir); return; }
  if(dir < 0) yrsFrom--; else yrsTo++;
  const yb = $('#yrs'); yb.dataset.key = yrsFrom + ':' + yrsTo;
  renderYears({left:yb.scrollLeft, width:yb.scrollWidth, adjust:dir < 0});
}
let yrScrollRaf = 0;
$('#yrs').addEventListener('scroll', () => {
  if(yrScrollRaf) return;
  yrScrollRaf = requestAnimationFrame(() => {
    yrScrollRaf = 0;
    const yb = $('#yrs');
    if(yrsFrom == null || !yb.querySelector('button')) return;
    if(yb.scrollLeft < 24) queueYearExtend(-1);
    else if(yb.scrollLeft + yb.clientWidth > yb.scrollWidth - 24) queueYearExtend(1);
    else if(yrExtendDir){ yrExtendDir = 0; clearTimeout(yrExtendTimer); }
  });
});
function renderProjects(){
  if(typeof data === 'undefined' || pdrag) return;
  const cy = curYear();
  document.querySelectorAll('[data-pv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pv === projView)));
  const all = liveProjects();
  /* Прогресс года — мягкая заливка под месяцами (вариант Г, 29.11) */
  const today = nowDay(), y0 = new Date(cy, 0, 1), dayIdx = Math.round((today - y0) / 864e5), yLen = Math.round((new Date(cy + 1, 0, 1) - y0) / 864e5);
  const frac = projYear < cy ? 1 : projYear > cy ? 0 : (dayIdx + 1) / yLen, curM = projYear === cy ? today.getMonth() : -1;
  const mb = $('#months'); mb.innerHTML = '<i class="mfill"></i>' + MONTHS.map((m, i) => '<span class="' + (i === curM ? 'cur' : projYear > cy || (projYear === cy && i > curM) ? 'fut' : '') + '">' + m.slice(0, 3).toLowerCase() + '</span>').join('');
  mb.firstChild.style.width = (frac * 100).toFixed(2) + '%';
  mb.setAttribute('aria-label', 'Прошло ' + Math.round(frac * 100) + ' % года'); mb.removeAttribute('aria-hidden'); mb.setAttribute('role', 'img');
  const inYear = all.filter(p => (+p.year || cy) === projYear).sort((a, b) => (a.order || 0) - (b.order || 0));
  const list = $('#projList'); list.textContent = ''; list.className = projView === 'grid' ? 'pgrid' : 'plist';
  const act = inYear.filter(p => !p.status || p.status === 'active');
  act.forEach(p => { const c = projCard(p, projView === 'grid'); if(projView === 'big') bindLongPress(c, {start:y => startProjDrag(y, c), move:moveProjDrag, end:endProjDrag}); list.append(c); });
  if(!act.length){ const e = document.createElement('p'); e.className = 'nowhint'; e.textContent = 'В ' + projYear + ' году активных проектов нет'; list.append(e); }
  const secs = $('#projSections'); secs.textContent = '';
  [['frozen','Заморожены'],['done','Завершены'],['cancelled','Отменены']].forEach(([k, name]) => {
    const items = inYear.filter(p => p.status === k); if(!items.length) return;
    const open = openSecs.has(k);
    const sec = document.createElement('div'); sec.className = 'psec';
    const h = document.createElement('button'); h.className = 'parthead'; h.setAttribute('aria-expanded', String(open));
    h.innerHTML = '<span class="round" aria-hidden="true">' + svgOf(open ? GIC.chevron : '<path d="m6 9 6 6 6-6"/>', 16, 2.2) + '</span><h2></h2>';
    const h2 = h.querySelector('h2'); h2.textContent = name.toUpperCase();
    const cn = document.createElement('span'); cn.className = 'count'; cn.textContent = items.length; h2.append(cn);
    h.addEventListener('click', () => { if(open) openSecs.delete(k); else openSecs.add(k); renderProjects(); });
    sec.append(h);
    if(open){ const l = document.createElement('div'); l.className = projView === 'grid' ? 'pgrid' : 'plist'; items.forEach(p => l.append(projCard(p, projView === 'grid'))); sec.append(l); }
    secs.append(sec);
  });
}
/* Порядок проектов — долгим тапом, как у сфер (в виде крупных карточек) */
function startProjDrag(y, card){
  if(!booted || !cloudOk){ canWrite(); return false; }
  const cards = [...$('#projList').querySelectorAll('.pcard')], idx = cards.indexOf(card), step = card.offsetHeight + 12;
  pdrag = {card, cards, idx, to:idx, step, y0:y, dy:0, raf:0};
  card.classList.add('drag'); cards.forEach(c => { if(c !== card) c.classList.add('shifting'); }); return true;
}
function paintProjDrag(){
  if(!pdrag) return; pdrag.raf = 0; const {dy, idx, step, cards, card} = pdrag;
  card.style.transform = 'translate3d(0,' + dy + 'px,0) scale(1.02)';
  const to = Math.max(0, Math.min(cards.length - 1, idx + Math.round(dy / step))); pdrag.to = to;
  cards.forEach((c, i) => { if(c === card) return; let s = 0; if(to > idx && i > idx && i <= to) s = -step; if(to < idx && i < idx && i >= to) s = step; c.style.transform = s ? 'translate3d(0,' + s + 'px,0)' : ''; });
}
function moveProjDrag(y){ if(!pdrag) return; pdrag.dy = y - pdrag.y0; if(!pdrag.raf) pdrag.raf = requestAnimationFrame(paintProjDrag); }
async function endProjDrag(){
  if(!pdrag) return; const {idx, to, cards, raf} = pdrag; pdrag = null; if(raf) cancelAnimationFrame(raf);
  const ids = cards.map(c => c.dataset.id); const [m] = ids.splice(idx, 1); ids.splice(to, 0, m);
  cards.forEach(c => { c.classList.remove('drag', 'shifting'); c.style.transform = ''; });
  if(idx === to) return;
  ids.forEach((id, i) => { const p = data.projects.get(id); if(p) data.projects.set(id, Object.assign({}, p, {order:i + 1})); });
  renderProjects();
  for(const id of ids){ const p = data.projects.get(id); if(p) await put('projects', p); }
}
/* Шторка настроек проекта */
function openProjEd(id){
  const p = id ? data.projects.get(id) : null, cy = curYear();
  pe = {id:id || null, icon:p ? p.icon || 'star' : 'star', cover:p ? p.cover || null : null, spheres:new Set(p ? (p.sphereIds || []).filter(x => sphereOf(x)) : []), links:peLinksCopy(p),
        year:p ? (+p.year || cy) : (projYear || cy), deadline:p ? p.deadline || null : null, status:p ? p.status || 'active' : 'active'};
  $('#peTitle').textContent = p ? 'Проект' : 'Новый проект';
  $('#peName').value = p ? p.title || '' : ''; $('#peVision').value = p ? p.vision || '' : ''; $('#peNote').value = p ? p.obsidianNote || '' : '';
  paintPeNote();
  $('#peDel').hidden = !p;
  paintPe(); closeSheets(); openSheet('projEd');
  if(!p) setTimeout(() => $('#peName').focus(), 350);
}
function paintPe(){
  paintPeLinks();
  $('#peIcon').innerHTML = svgOf(icInner(pe.icon), 26) + '<span class="badge">' + svgOf('<path d="M4 20l4-1L19 8l-3-3L5 16z"/>', 12, 2) + '</span>';
  const cv = $('#peCover'); cv.style.backgroundImage = okCover(pe.cover) ? 'url("' + pe.cover + '")' : ''; cv.classList.toggle('has', !!pe.cover); $('#peCoverDel').hidden = !pe.cover;
  const sb = $('#peSpheres'); sb.textContent = '';
  liveSpheres().forEach(sp => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(pe.spheres.has(sp.id)));
    const d = document.createElement('i'); d.style.background = sp.color; b.append(d, document.createTextNode(sp.title));
    b.addEventListener('click', () => { if(pe.spheres.has(sp.id)) pe.spheres.delete(sp.id); else pe.spheres.add(sp.id); paintPe(); }); sb.append(b); });
  const cy = curYear(), ysel = $('#peYearSel'), yrs = [...new Set([cy - 2, cy - 1, cy, cy + 1, cy + 2, pe.year])].sort((a, b) => a - b);
  ysel.innerHTML = yrs.map(y => '<option value="' + y + '"' + (y === pe.year ? ' selected' : '') + '>' + y + '</option>').join('');
  $('#peYearText').textContent = pe.year;
  $('#peDl').setAttribute('aria-checked', String(!!pe.deadline)); $('#peDlBox').classList.toggle('on', !!pe.deadline); $('#peDlWrap').hidden = !pe.deadline;
  if(pe.deadline){ $('#peDlDate').value = pe.deadline; const dd = new Date(pe.deadline + 'T12:00'); $('#peDlText').textContent = dd.getDate() + ' ' + MONTHS[dd.getMonth()].slice(0, 3).toLowerCase() + ' ' + dd.getFullYear(); }
  const stb = $('#peStatus'); stb.textContent = '';
  Object.entries(PSTAT).forEach(([k, v]) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.innerHTML = svgOf(v.ic, 17, 2); b.append(document.createTextNode(v.t)); b.setAttribute('aria-pressed', String(pe.status === k)); b.setAttribute('aria-checked', String(pe.status === k)); b.addEventListener('click', () => { pe.status = k; paintPe(); }); stb.append(b); });
  /* вехи редактируются в шторке настроек проекта (#3) */
  const msSec = $('#peMsSec'); msSec.hidden = !pe.id;
  if(pe.id){ const box = $('#peMsList'); box.textContent = ''; liveMs(pe.id).forEach(m => box.append(msRow(m))); }
}
$('#peMsAdd').addEventListener('click', () => { if(pe && pe.id && canWrite()) msEditor(null, pe.id, $('#peMsList')); });
$('#peDl').addEventListener('click', () => { if(!pe) return; pe.deadline = pe.deadline ? null : plusDays(todayKey(), 30); paintPe(); });
$('#peDlDate').addEventListener('change', e => { if(pe){ pe.deadline = e.target.value || null; paintPe(); } });
$('#peYearSel').addEventListener('change', e => { if(pe){ pe.year = +e.target.value || curYear(); paintPe(); } });
$('#peCoverDel').addEventListener('click', () => { if(pe){ pe.cover = null; paintPe(); } });
function shrink(file){
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      let w = 900, q = .78, out = '';
      for(let i = 0; i < 6; i++){
        const k = Math.min(1, w / img.naturalWidth), cv = document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        out = cv.toDataURL('image/jpeg', q);
        if(out.length < 160000) break;
        w = Math.round(w * .8); q = Math.max(.55, q - .06);
      }
      URL.revokeObjectURL(url); res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    img.src = url;
  });
}
$('#peFile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if(!f || !pe) return;
  try { pe.cover = await shrink(f); paintPe(); } catch(err){ console.error(err); toast('Не получилось прочитать картинку'); }
});
$('#peSave').addEventListener('click', async () => {
  if(!pe) return;
  const title = $('#peName').value.trim(); if(!title){ toast('Нужно название'); $('#peName').focus(); return; }
  const cur = pe.id ? data.projects.get(pe.id) : null;
  const rec = Object.assign({}, cur || {order:1 + Math.max(0, ...liveProjects().map(p => p.order || 0)), nextTaskId:null}, {
    title, vision:$('#peVision').value.trim(), icon:pe.icon, cover:pe.cover || null, sphereIds:[...pe.spheres], year:pe.year,
    deadline:pe.deadline || null, status:pe.status, links:pe.links.map(l => ({url:l.url, title:l.title})), obsidianNote:$('#peNote').value.trim()});
  if(!cur || cur.status !== rec.status) rec.closedAt = rec.status === 'done' || rec.status === 'cancelled' ? new Date().toISOString() : null;
  if(await put('projects', rec)){ closeSheets(); pe = null; selectYear(rec.year); toast(cur ? 'Сохранено' : 'Проект добавлен ✨'); }
});
$('#peDel').addEventListener('click', async () => {
  const p = pe && pe.id && data.projects.get(pe.id); if(!p) return;
  if(!await askConfirm('Удалить «' + (p.title || '') + '»?', 'Проект уйдёт из списка. Дела останутся, у них просто пропадёт проект. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
  pe = null;
  if(await put('projects', Object.assign({}, p, {deletedAt:new Date().toISOString()}))) toast('Проект удалён');
});
function openIconPick(){
  const box = $('#ipList'); box.textContent = '';
  PIC_GROUPS.forEach(([name, keys]) => {
    const h = document.createElement('p'); h.className = 'label'; h.textContent = name; box.append(h);
    const g = document.createElement('div'); g.className = 'icgrid';
    keys.forEach(k => { const b = document.createElement('button'); b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', String(!!pe && pe.icon === k)); b.innerHTML = svgOf(icInner(k), 24);
      b.addEventListener('click', () => { if(pe){ pe.icon = k; paintPe(); } $('#iconPick').classList.remove('on'); }); g.append(b); });
    box.append(g);
  });
  $('#iconPick').classList.add('on');
}
$('#peIcon').addEventListener('click', openIconPick);
$('#ipClose').addEventListener('click', () => $('#iconPick').classList.remove('on'));
$('#newProj').addEventListener('click', () => { if(canWrite()) openProjEd(null); });

