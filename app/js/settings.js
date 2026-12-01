/* Настройки: сводка, подтверждение, скачать / загрузить / стереть */
/* ===== Сводка в настройках ===== */
function fmtTime(iso){ if(!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('ru-RU', {day:'numeric', month:'long'}) + ', ' + d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'}); }
function renderData(){
  if(!booted){ $('#dataInfo').textContent = 'Открываю…'; return; }
  const n = liveCount();
  let last = null; for(const h of backupHeads.values()) if(!last || h.at > last.at) last = h;
  const lines = [
    'Записей: ' + n,
    'Последний бэкап: ' + (last ? fmtTime(last.at) + ' (' + last.records + ' зап.)' : 'ещё не было'),
    'Последнее «Скачать всё»: ' + (settings && settings.lastExportAt ? fmtTime(settings.lastExportAt) : 'ещё не было')
  ];
  $('#dataInfo').textContent = lines.join(' · ');
  $('#wipe').disabled = cloudOk && n === 0;
  let inbox = 0;
  for(const t of data.tasks.values()) if(isInbox(t) || isSomeday(t)) inbox++;
  setInbox(inbox);
  fillTasks(); fillInbox(); renderSpheres(); selectYear(projYear == null ? curYear() : projYear); renderProject();
}

/* ===== Подтверждение (вместо системного confirm, который здесь запрещён) ===== */
let cfResolve = null;
function askConfirm(title, text, yes, danger, no){
  return new Promise(res => {
    closeSheets();
    $('#cfTitle').textContent = title; $('#cfText').textContent = text;
    const y = $('#cfYes'); y.textContent = yes || 'Да'; y.className = 'btn' + (danger ? ' redfill' : ''); $('#cfNo').textContent = no || 'Отмена';
    cfResolve = res; openSheet('confirm');
  });
}
function cfDone(v){ const r = cfResolve; cfResolve = null; $('#scrim').classList.remove('on'); $('#confirm').classList.remove('on'); if(r) r(v); }
$('#cfYes').addEventListener('click', () => cfDone(true));
$('#cfNo').addEventListener('click', () => cfDone(false));

/* ===== Скачать всё ===== */
$('#dlAll').addEventListener('click', async () => {
  if(!booted) return;
  if(!downloads){ toast('Здесь скачивание недоступно — открой приложение в браузере'); return; }
  const name = 'ursa-app-' + ymd(new Date()) + '.json';
  try {
    await downloads.save({filename:name, data:JSON.stringify(snapshot(), null, 1)});
    toast('Файл сохранён: ' + name);
    if(cloudOk) saveSettings({lastExportAt:new Date().toISOString()});
  } catch(e){
    if(e && e.code === 'declined') return;
    if(e && e.code === 'host_unavailable') toast('Это приложение не умеет сохранять файлы — открой Ursa App в браузере');
    else if(e && e.code === 'rate_limited') toast('Подожди немного и попробуй ещё раз');
    else { toast('Не получилось скачать'); console.error(e); }
  }
});

/* ===== Загрузить из файла: сначала показать, что будет, потом слить ===== */
$('#upBtn').addEventListener('click', () => { if(canWrite()) $('#upFile').click(); });
$('#upFile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if(!f) return;
  let obj;
  try { obj = JSON.parse(await f.text()); } catch(err){ toast('Это не файл Ursa App: не читается'); return; }
  if(!obj || typeof obj !== 'object' || !obj.data || typeof obj.data !== 'object'){ toast('Это не файл Ursa App'); return; }
  if(obj.schemaVersion > SCHEMA){ toast('Файл из более новой версии приложения'); return; }
  const plan = []; let add = 0, upd = 0, same = 0, bad = 0;
  for(const c of COLLS){
    const arr = Array.isArray(obj.data[c]) ? obj.data[c] : [];
    for(const r of arr){
      if(!r || typeof r !== 'object' || !okId(r.id)){ bad++; continue; }
      const cur = data[c].get(r.id);
      if(!cur){ add++; plan.push([c, r]); }
      else if(String(r.updatedAt || '') > String(cur.updatedAt || '')){ upd++; plan.push([c, r]); }
      else same++;
    }
  }
  const total = add + upd + same + bad;
  if(!plan.length){ toast(total ? 'Всё из файла уже есть — менять нечего' : 'В файле нет записей'); return; }
  const ok = await askConfirm('Загрузить из файла?',
    'В файле записей: ' + total + '. Добавится: ' + add + ', обновится: ' + upd + ', без изменений: ' + same + (bad ? ', не прочиталось: ' + bad : '') + '. Ничего из того, что уже есть, не сотрётся.',
    'Загрузить');
  if(!ok) return;
  let done = 0;
  for(const [c, r] of plan){ if(await put(c, r, true)) done++; if(done % 10 === 0) toast('Загружаю… ' + done + ' из ' + plan.length); }
  toast('Готово: загружено ' + done + ' из ' + plan.length);
});

/* ===== Стереть всё: два подтверждения; бэкапы и настройки остаются ===== */
$('#wipe').addEventListener('click', async () => {
  if(!canWrite()) return;
  const n = liveCount();
  if(!await askConfirm('Стереть все записи?', 'Сотрётся записей: ' + n + '. Бэкапы и настройки останутся — из них и из скачанного файла всё можно вернуть.', 'Дальше', true)) return;
  if(!await askConfirm('Точно стереть?', 'В самом приложении это не отменить. Вернуть можно только загрузкой файла или из бэкапа.', 'Да, стереть всё', true)) return;
  clearTimeout(backupTimer);
  let fail = 0;
  for(const c of COLLS) for(const id of [...data[c].keys()]){
    try { await enqueue(c + '/' + id, () => db.doc(c + '/' + id).delete()); data[c].delete(id); } catch(e){ fail++; console.error(e); }
  }
  renderData();
  toast(fail ? 'Стёрто не всё: ' + fail + ' записей осталось' : 'Стёрто. Бэкапы на месте');
});



