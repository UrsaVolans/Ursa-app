/* Связь с сервером Ursa и загрузка приложения — подключается последним */
/* ===== Сервер Ursa (ursa.sansart.me): тот же «разъём», что у облака артефакта ===== */
function serverHost(){ return !window.claude && /^https?:$/.test(location.protocol) && location.hostname !== 'localhost' || /[?&]server\b/.test(location.search); }
function serverDb(){
  async function call(method, url, body){
    let r;
    try {
      r = await fetch(url, {method, credentials:'same-origin', cache:'no-store',
        headers: body !== undefined ? {'Content-Type':'application/json', 'X-Ursa':'1'} : (method === 'GET' ? {} : {'X-Ursa':'1'}),
        body: body !== undefined ? JSON.stringify(body) : undefined});
    } catch(e){ throw {code:'network'}; }
    if(r.status === 401){ location.reload(); throw {code:'unauthenticated'}; }
    let j = null; try { j = await r.json(); } catch(e){}
    if(!r.ok) throw {code:(j && j.code) || ('http_' + r.status)};
    return j;
  }
  const enc = encodeURIComponent;
  return {
    doc: p => ({
      get: async () => { const j = await call('GET', '/api/doc?path=' + enc(p)); return {exists:!!j.exists, data:() => j.data}; },
      set: async obj => { await call('PUT', '/api/doc?path=' + enc(p), obj); },
      delete: async () => { await call('DELETE', '/api/doc?path=' + enc(p)); }
    }),
    collection: c => ({
      get: async () => { const j = await call('GET', '/api/collection?name=' + enc(c)); return {docs:(j.docs || []).map(d => ({id:d.id, data:() => d.data}))}; }
    })
  };
}
function serverDownloads(){
  return { save: async ({filename, data}) => {
    const file = new File([data], filename, {type:'application/json'});
    if(navigator.canShare && navigator.canShare({files:[file]})){
      try { await navigator.share({files:[file], title:filename}); return; }
      catch(e){ if(e && e.name === 'AbortError') throw {code:'declined'}; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } };
}

/* Загрузка: ждём облако по-настоящему, до 10 секунд; пока ждём — «Открываю…», ничего не пишем. */
(async () => {
  const timer = new Promise(r => setTimeout(() => r('timeout'), 10000));
  try {
    db = await Promise.race([window.claude ? claude.use('db') : (serverHost() ? serverDb() : null), timer]);
    if(db && db !== 'timeout'){
      const got = await Promise.race([(async () => {
        const step = async (what, fn) => { try { return await fn(); } catch(e){ throw {what, code:(e && e.code) || String(e)}; } };
        const snap = await step('настройки', () => db.doc('settings/main').get());
        const idx = await step('бэкапы', () => db.doc('backups/index').get());
        const colls = [];
        for(const c of COLLS) colls.push(await step(c, () => db.collection(c).get()));
        return {snap, idx, colls};
      })(), timer]);
      if(got === 'timeout') loadError = 'облако не ответило за 10 секунд';
      else if(got){
        const {snap, idx, colls} = got;
        if(snap.exists){
          settings = Object.assign({}, snap.data());
          if(settings.theme){ applyTheme(settings.theme); lsSet('lifeapp.theme', settings.theme); }
        }
        const heads = idx.exists ? (idx.data().heads || {}) : {};
        Object.values(heads).forEach(h => { if(h && h.slot){ backupHeads.set(h.slot, Object.assign({}, h)); if(Date.parse(h.at) > lastBackupAt) lastBackupAt = Date.parse(h.at); } });
        colls.forEach((qs, i) => qs.docs.forEach(d => { const r = d.data(); if(r) data[COLLS[i]].set(d.id, Object.assign({}, r, {id:d.id})); }));
        cloudOk = true;
      }
      downloads = window.claude ? await Promise.race([claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]).catch(() => null) : serverDownloads();
    }
  } catch(e){ console.error(e); cloudOk = false; loadError = e && e.what ? 'не прочиталось «' + e.what + '» (код: ' + e.code + ')' : 'ошибка: ' + ((e && (e.code || e.message)) || e); }
  if(db === 'timeout') db = null;
  booted = true;
  setStatus(); restoreScreen(); renderData(); screenReady = true;
  scrollSelDay(false);
  if(cloudOk && liveCount() > 0){
    const h = backupHeads.get('h' + String(new Date().getHours()).padStart(2,'0'));
    if(!h || Date.now() - Date.parse(h.at) > 50 * 60000) scheduleBackup(8000);
  }
  if(cloudOk) autoCarry();
  if(cloudOk && !liveSpheres().length && !(settings && settings.spheresSetup)) setTimeout(openOnboard, 600);
  if(!cloudOk) banner('Облако не ответило (' + (loadError || (db ? 'причина неизвестна' : 'нет доступа к облаку')) + '). Смотреть можно, но изменения сейчас не сохраняются — перезагрузи страницу чуть позже.');
  $('#boot').classList.add('gone');
})();

/* Тап по дню или году ставит его в центр полосы (#51).
   Общая прокрутка здесь: boot.js подключается последним, поведение одно у обеих полос.
   При prefers-reduced-motion прокрутка мгновенная. */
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
function scrollSelDay(smooth){
  const box = $('#days'), sel = box.querySelector('.day.sel');
  if(sel) scrollSelIntoCenter(box, sel, smooth);
}
function scrollSelYear(smooth){
  const yb = $('#yrs'), sel = yb.querySelector('[aria-pressed=true]');
  if(sel) scrollSelIntoCenter(yb, sel, smooth);
}
/* Повторный тап по уже выбранному году тоже центрирует (#51) */
$('#yrs').addEventListener('click', e => {
  const b = e.target.closest('button[data-y]');
  if(!b) return;
  const y = +b.dataset.y;
  if(y && y === projYear) selectYear(y, {pop:true});
}, true);

/* На карточке проекта сфера выше названия, название внизу (#68) */
projCard = (function(orig){
  return function(p, grid){
    const c = orig(p, grid);
    const left = c.querySelector('.pleft');
    const title = left && left.querySelector('.ptitle');
    const sph = left && left.querySelector('.psph');
    if(title && sph) left.insertBefore(sph, title);
    return c;
  };
})(projCard);
