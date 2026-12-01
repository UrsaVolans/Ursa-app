/* Автоперенос несделанного */
/* ===== Автоперенос: несделанное с прошлых дней → на сегодня; неделя переносов → «когда-нибудь» ===== */
let carriedFor = null;
async function autoCarry(){
  if(!booted || !cloudOk) return;
  const today = todayKey();
  if(carriedFor === today) return;
  carriedFor = today;
  const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const old = [...data.tasks.values()].filter(t => !t.deletedAt && t.status === 'open' && t.date && t.date < today && !inactiveTask(t));
  let toToday = 0, toSome = 0;
  for(const t of old){
    const since = t.firstPlannedDate && t.firstPlannedDate <= t.date ? t.firstPlannedDate : t.date;
    const week = days(since, today) >= 7;
    const rec = Object.assign({}, t, {date:week ? null : today, carriedCount:(t.carriedCount || 0) + 1, firstPlannedDate:since}, t.nowDay ? {nowDay:null, dayPart:'any'} : {});
    if(await put('tasks', rec)) week ? toSome++ : toToday++;
  }
  if(toToday || toSome){
    fillTasks(); fillInbox();
    toast([toToday ? 'Перенесено на сегодня: ' + toToday : '', toSome ? 'неделя переносов → в «когда-нибудь»: ' + toSome : ''].filter(Boolean).join(' · '));
  }
}
/* Вернулась в приложение — тихо перечитываем облако, чтобы не работать со старой копией (29.11) */
let lastLoad = Date.now(), reloading = false;
async function reloadData(){
  if(!booted || !cloudOk || !db || reloading || tdrag || drag || pdrag || Date.now() - lastLoad < 15000) return;
  reloading = true;
  try {
    const snap = await db.doc('settings/main').get();
    const colls = []; for(const c of COLLS) colls.push(await db.collection(c).get());
    if(snap.exists){ settings = Object.assign({}, snap.data()); if(settings.theme){ applyTheme(settings.theme); lsSet('lifeapp.theme', settings.theme); } }
    colls.forEach((qs, i) => { const m = new Map(); qs.docs.forEach(d => { const r = d.data(); if(r) m.set(d.id, Object.assign({}, r, {id:d.id})); }); data[COLLS[i]] = m; });
    lastLoad = Date.now(); renderData();
  } catch(e){ console.error(e); } finally { reloading = false; }
}
document.addEventListener('visibilitychange', async () => { if(!document.hidden){ await reloadData(); autoCarry(); fillTasks(); } });

