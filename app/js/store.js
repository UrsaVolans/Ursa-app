/* Хранилище (ящик/номер) и бэкапы */
/* ===== Хранилище: каждая запись — отдельный документ «ящик/номер» ===== */
const COLLS = ['spheres','projects','milestones','tasks','notes','projectNotes','photos','habits','habitLogs','habitMarks','timeLogs','outbox'];
const data = Object.fromEntries(COLLS.map(c => [c, new Map()]));
let downloads = null, backupHeads = new Map(), lastBackupAt = 0;
const PART = 50000;   // символов в одной части бэкапа: даже в худшем случае < 200 КБ при пределе записи 256 КБ

const liveCount = () => { let n = 0; for(const c of COLLS) for(const r of data[c].values()) if(!r.deletedAt) n++; return n; };
const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const okId = id => typeof id === 'string' && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) && id !== '.' && id !== '..';
const queues = new Map();
function enqueue(path, fn){ const next = (queues.get(path) || Promise.resolve()).catch(() => {}).then(fn); queues.set(path, next); return next; }
function canWrite(){ if(!booted){ toast('Ещё открываю — секунду'); return false; } if(!cloudOk){ toast('Облако не на связи' + (loadError ? ' (' + loadError + ')' : '') + ' — ничего не сохраняю'); return false; } return true; }
function dbFail(e, what){
  console.error(e);
  toast(e && e.code === 'quota_exceeded' ? 'Облако заполнено: ' + what + ' не сохранилось' : 'Не получилось сохранить: ' + what + ' (код: ' + ((e && (e.code || e.message)) || e) + ')');
}

/* Записать одну запись. Остальные записи не трогаются — «записать пустоту поверх всего» нечем. */
const writeJobs = new Set();
async function put(coll, rec, keepTime){
  const job = putWrite(coll, rec, keepTime); writeJobs.add(job);
  try { return await job; } finally { writeJobs.delete(job); }
}
async function putWrite(coll, rec, keepTime){
  if(!canWrite()) return false;
  const now = new Date().toISOString();
  const r = JSON.parse(JSON.stringify(rec));
  if(!okId(r.id)) r.id = newId();
  /* Сверка перед записью: если запись уже поменяли на другом устройстве — не затираем свежую (29.11) */
  if(!keepTime){
    try {
      const snap = await db.doc(coll + '/' + r.id).get(), known = data[coll].get(r.id), remote = snap.exists ? snap.data() : null;
      if(remote && String(remote.updatedAt || '') > String((known && known.updatedAt) || '')){
        data[coll].set(r.id, Object.assign({}, remote, {id:r.id})); renderData();
        toast('Эту запись уже поменяли на другом устройстве — показываю свежую, повтори правку');
        return false;
      }
    } catch(e){ console.error(e); }
  }
  if(!r.createdAt) r.createdAt = now;
  if(!keepTime || !r.updatedAt) r.updatedAt = now;
  try { await enqueue(coll + '/' + r.id, () => db.doc(coll + '/' + r.id).set(r)); }
  catch(e){ dbFail(e, 'запись'); return false; }
  data[coll].set(r.id, r);
  scheduleBackup(); renderData();
  return true;
}

/* ===== Бэкапы: часовые h00–h23 и дневные d00–d29, каждый — шапка + части ===== */
function snapshot(){
  const out = {app:'Ursa App', schemaVersion:SCHEMA, exportedAt:new Date().toISOString(), settings:settings || null, data:{}};
  for(const c of COLLS) out.data[c] = [...data[c].values()];
  return out;
}
let backupTimer = null, backingUp = false;
function scheduleBackup(delay){ clearTimeout(backupTimer); backupTimer = setTimeout(runBackups, delay || 4000); }
async function writeSlot(slot, text, now){
  const gen = now.getTime().toString(36), parts = [];
  for(let i = 0; i < text.length; i += PART) parts.push(text.slice(i, i + PART));
  for(let i = 0; i < parts.length; i++) await db.doc('backups/' + slot + '-' + gen + '-p' + i).set({kind:'part', slot, gen, i, text:parts[i]});
  const old = backupHeads.get(slot);
  const head = {kind:'head', slot, gen, parts:parts.length, at:now.toISOString(), day:ymd(now), schemaVersion:SCHEMA, records:liveCount()};
  await db.doc('backups/' + slot).set(head);           // шапка — только когда все части уже записаны
  backupHeads.set(slot, head);
  await db.doc('backups/index').set({heads:Object.fromEntries(backupHeads)});
  if(old && old.gen !== gen) for(let i = 0; i < old.parts; i++) await db.doc('backups/' + slot + '-' + old.gen + '-p' + i).delete().catch(() => {});
}
async function runBackups(){
  if(!booted || !cloudOk || backingUp) return;
  if(liveCount() === 0) return;                         // пустоту не бэкапим никогда
  const wait = 120000 - (Date.now() - lastBackupAt);
  if(wait > 0){ scheduleBackup(wait + 500); return; }   // не чаще раза в 2 минуты
  backingUp = true;
  try {
    const now = new Date(), text = JSON.stringify(snapshot());
    const hSlot = 'h' + String(now.getHours()).padStart(2,'0');
    const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    const dSlot = 'd' + String(doy % 30).padStart(2,'0');
    await writeSlot(hSlot, text, now);
    const dh = backupHeads.get(dSlot);
    if(!dh || dh.day !== ymd(now)) await writeSlot(dSlot, text, now);
    lastBackupAt = Date.now();
  } catch(e){ console.error(e); }
  finally { backingUp = false; renderData(); }
}

