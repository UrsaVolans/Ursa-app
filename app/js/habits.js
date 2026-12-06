/* Привычки: данные и шторка создания / правки (11.1, #80). На «Сегодня» привычки пока не показываются — это 11.2 */
/* ===== Данные =====
   habits/<номер>: title, kind (yesno · time · count · amount), dir (build — создать, quit — бросить),
     goal (число: минуты / разы / количество; для да/нет — 1), unit (для «по количеству»), weekdays (0 = пн … 6 = вс),
     dayPart (как у дела), color, sphereIds, projectId, archived, order.
   habitMarks/<привычка>_<день>: habitId, day, value (минуты, разы, количество; для да/нет — 1), slip (срыв, для «бросить»).
   Номер отметки собирается из привычки и дня, поэтому на привычку в день она всегда одна: повторная отметка правит её. */
const HABIT_KINDS = {yesno:'Да / нет', time:'По времени', count:'По разам', amount:'По количеству'};
const HABIT_DIRS = {build:'Создать', quit:'Бросить'};
const HABIT_GOALS = {yesno:1, time:15, count:3, amount:10};
/* Шаг тапа: сколько добавляет один тап по значению. У «по количеству» без шага тап открывает ввод */
const HABIT_STEPS = {time:15, count:1};
const habitStep = h => +h.step > 0 ? +h.step : HABIT_STEPS[h.kind] || 0;
const addStep = (v, d) => Math.max(0, Math.round((v + d) * 1000) / 1000);
const liveHabits = () => [...data.habits.values()].filter(h => !h.deletedAt)
  .sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.createdAt).localeCompare(String(b.createdAt)));
const habitOf = id => { const h = id && data.habits.get(id); return h && !h.deletedAt ? h : null; };
const habitMarkId = (habitId, day) => habitId + '_' + day;
const habitMarkOf = (habitId, day) => { const m = data.habitMarks.get(habitMarkId(habitId, day)); return m && !m.deletedAt ? m : null; };
/* Записать отметку: создаёт или правит ту же запись. patch — {value, slip} */
async function setHabitMark(habitId, day, patch){
  if(!habitOf(habitId) || !/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return false;
  const cur = data.habitMarks.get(habitMarkId(habitId, day));
  const rec = Object.assign({}, cur || {id:habitMarkId(habitId, day), habitId, day, value:0, slip:false}, patch || {}, {deletedAt:null});
  return put('habitMarks', rec);
}

/* ===== На «Сегодня» (11.2): карточки, прогресс и отметки ===== */
const HABIT_IC = '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>';
const habitWeekday = day => (new Date(day + 'T12:00').getDay() + 6) % 7;
/* Срок привычки (05.12): видна с дня назначения (startDate) по день, когда её закончили (endDate, «в архиве»), включительно.
   У старых записей полей нет: начало — день создания или самая ранняя отметка, конец — день последней правки архивной. */
const habitDayOf = iso => { const t = Date.parse(iso || ''); return isNaN(t) ? '' : ymd(new Date(t - DAY_START_H * 3600e3)); };
function habitStart(h){
  if(h.startDate) return h.startDate;
  let s = habitDayOf(h.createdAt);
  if(s) for(const m of data.habitMarks.values()) if(m.habitId === h.id && !m.deletedAt && m.day < s) s = m.day;
  return s;
}
const habitEnd = h => h.archived ? h.endDate || habitDayOf(h.updatedAt) : '';
function habitOnDay(h, day){
  const start = habitStart(h), end = habitEnd(h);
  if(start && day < start) return false;
  if(h.archived && (!end || day > end)) return false;
  return !h.weekdays || !h.weekdays.length || h.weekdays.includes(habitWeekday(day));
}
const habitValue = (id, day) => { const m = habitMarkOf(id, day); return m ? +m.value || 0 : 0; };
const habitSlip = (id, day) => { const m = habitMarkOf(id, day); return !!(m && m.slip); };
/* «Бросить» со счётом (по разам, времени, количеству): цель — «не больше в день», срыв только сверх неё (05.12) */
const habitCounted = h => h.kind !== 'yesno';
const markPatch = (h, value) => ({value, slip:h.dir === 'quit' && value > (h.goal || 0)});
const habitDone = (h, day) => h.dir === 'quit' ? !habitSlip(h.id, day) : habitValue(h.id, day) >= (h.goal || 1);
const fmtNum = v => (+v || 0).toLocaleString('ru-RU');
function habitCount(h, day){
  const v = habitValue(h.id, day);
  if(h.dir === 'quit' && !habitCounted(h)) return habitSlip(h.id, day) ? 'срыв' : 'чисто';
  if(h.kind === 'yesno') return habitDone(h, day) ? 'сделано' : 'не сделано';
  if(h.kind === 'time') return fmtMin(v) + ' из ' + fmtMin(h.goal || 0);
  return fmtNum(v) + ' из ' + fmtNum(h.goal || 0) + (h.kind === 'amount' && h.unit ? ' ' + h.unit : '');
}
function habitWeek(day){
  const d = new Date(day + 'T12:00'), mon = addDays(d, -((d.getDay() + 6) % 7));
  return Array.from({length:7}, (_, i) => ymd(addDays(mon, i)));
}
/* Прогресс дня для полоски недели: null — день не по расписанию */
function habitDayPercent(h, d){
  if(!habitOnDay(h, d)) return null;
  const today = todayKey();
  if(h.dir === 'quit'){ if(habitSlip(h.id, d)) return 100; return d < today ? 100 : 0; }
  if(d > today) return 0;
  return Math.min(100, Math.round(habitValue(h.id, d) / (h.goal || 1) * 100));
}
function habitCard(h, day, opt){
  opt = opt || {};
  const done = h.dir !== 'quit' && habitDone(h, day), slip = h.dir === 'quit' && habitSlip(h.id, day);
  const c = document.createElement('div');
  c.className = 'card task habit' + (done ? ' done' : '') + (slip ? ' slip' : '');
  c.dataset.id = h.id; c.style.borderColor = h.color; c.style.setProperty('--hc', h.color);
  const icon = document.createElement('span'); icon.className = 'hic'; icon.innerHTML = svgOf(HABIT_IC, 13, 2.4);
  const body = document.createElement('button'); body.className = 'tbody';
  const tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = h.title || 'Без названия'; body.append(tt);
  const project = projectOf(h.projectId);
  if(project){   // сферу на карточке не пишем — так она ниже (05.12)
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = project.title || 'Без названия'; body.append(meta);
  }
  const bar = document.createElement('span'); bar.className = 'hweek'; bar.setAttribute('aria-label', 'Прогресс по дням недели');
  habitWeek(day).forEach(d => {
    const p = habitDayPercent(h, d), cell = document.createElement('span');
    cell.className = 'hday' + (p === null ? ' off' : '') + (d === day ? ' sel' : '') + (d === todayKey() ? ' today' : '');
    cell.dataset.d = d;
    const fill = document.createElement('i');
    fill.style.width = (p || 0) + '%';
    fill.style.background = h.dir === 'quit' && habitSlip(h.id, d) ? 'var(--late)' : h.color;
    cell.append(fill); bar.append(cell);
  });
  bar.addEventListener('click', () => openHabitEd(h.id));
  body.addEventListener('click', () => openHabitEd(h.id));
  const right = document.createElement('span'); right.className = 'hright';
  /* «−» (#121): убрать лишнее одним тапом. Для «по количеству» шага нет — итог правится вводом */
  const step = habitStep(h);
  if(habitCounted(h) && step && habitValue(h.id, day) > 0){
    const minus = document.createElement('button'); minus.className = 'hminus';
    minus.setAttribute('aria-label', h.kind === 'count' && step === 1 ? 'Убрать один раз' : 'Убрать ' + fmtNum(step) + ' ' + (h.kind === 'time' ? 'мин' : h.unit || ''));
    const dot = document.createElement('i'); dot.innerHTML = svgOf('<path d="M6 12h12"/>', 14, 2.2); minus.append(dot);
    minus.addEventListener('click', e => { e.stopPropagation(); habitMinus(h, day, step); });
    right.append(minus);
  }
  /* значение — оно же отметка; долгий тап открывает ручной ввод */
  const val = document.createElement('button'); val.className = 'hval';
  const count = document.createElement('span'); count.className = 'hcount'; count.textContent = habitCount(h, day); val.append(count);
  val.setAttribute('aria-label', (h.dir === 'quit' && !habitCounted(h) ? (slip ? 'Снять срыв' : 'Отметить срыв') : (done && h.kind === 'yesno' ? 'Снять отметку' : 'Отметить')) + ': ' + count.textContent);
  val.setAttribute('aria-pressed', String(done || slip));
  const manual = habitCounted(h);
  onTapOrHold(val, () => habitTap(h, day), manual ? () => openHabitMark(h, day) : null);
  right.append(val);
  c.append(icon, body, right, bar);
  const wrap = document.createElement('div'); wrap.className = 'twrap' + (done ? ' done' : ''); wrap.dataset.id = h.id; wrap.append(c);
  if(!opt.noDrag) bindLongPress(wrap, {start:y => startTaskDrag(y, wrap), move:moveTaskDrag, end:endTaskDrag});
  return wrap;
}
const HOLD_MS = 500;
function onTapOrHold(el, tap, hold){
  let timer = 0, held = false, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  el.addEventListener('pointerdown', e => {
    stop(); held = false; x = e.clientX; y = e.clientY;
    if(hold && !e.button) timer = setTimeout(() => { held = true; hold(); }, HOLD_MS);
  });
  el.addEventListener('pointermove', e => { if(Math.hypot(e.clientX - x, e.clientY - y) > 8) stop(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, stop));
  el.addEventListener('touchend', e => { if(held && e.cancelable) e.preventDefault(); });   // отпускание после долгого тапа — не тап
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', e => { e.stopPropagation(); if(held){ held = false; return; } tap(); });
}
async function habitMinus(h, day, step){
  if(!canWrite()) return;
  if(await setHabitMark(h.id, day, markPatch(h, addStep(habitValue(h.id, day), -step)))) fillTasks();
}
async function habitTap(h, day){
  if(!canWrite()) return;
  if(h.dir === 'quit' && !habitCounted(h)){
    const slip = habitSlip(h.id, day);
    if(await setHabitMark(h.id, day, {value:slip ? 0 : 1, slip:!slip})) fillTasks();
    return;
  }
  if(h.kind === 'yesno'){
    const v = habitValue(h.id, day);
    if(await setHabitMark(h.id, day, {value:v ? 0 : (h.goal || 1), slip:false})) fillTasks();
    return;
  }
  const step = habitStep(h);
  if(!step){ openHabitMark(h, day); return; }
  if(await setHabitMark(h.id, day, markPatch(h, addStep(habitValue(h.id, day), step)))) fillTasks();
}
let hm = null;
function openHabitMark(h, day){ hm = {h, day}; paintHabitMark(); closeSheets(); openSheet('habitMark'); }
function paintHabitMark(){
  if(!hm) return;
  const h = hm.h, day = hm.day, v = habitValue(h.id, day);
  $('#hmTitle').textContent = h.title || 'Привычка';
  $('#hmNow').textContent = 'Сейчас: ' + habitCount(h, day);
  $('#hmUnit').textContent = h.kind === 'time' ? 'мин' : h.kind === 'amount' ? (h.unit || '') : 'раз';
  const q = $('#hmQuick'); q.textContent = '';
  const step = habitStep(h) || 1, unit = h.kind === 'time' ? 'м' : '';
  [['−' + fmtNum(step) + unit, -step], ['+' + fmtNum(step) + unit, step], ['Снять', null]].forEach(([label, d]) => {
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = label;
    b.addEventListener('click', async () => {
      if(!canWrite()) return;
      const next = d === null ? 0 : addStep(habitValue(h.id, day), d);
      if(await setHabitMark(h.id, day, markPatch(h, next))){ paintHabitMark(); fillTasks(); }
    });
    q.append(b);
  });
  $('#hmValue').value = '';
}
function markInput(){ return Number(String($('#hmValue').value).replace(',', '.')); }
async function saveHabitMark(add){
  if(!hm || !canWrite()) return;
  const n = markInput();
  if(!isFinite(n) || n < 0 || (!add && !n && String($('#hmValue').value).trim() === '')){ toast('Введи число'); $('#hmValue').focus(); return; }
  const next = add ? habitValue(hm.h.id, hm.day) + n : n;
  if(await setHabitMark(hm.h.id, hm.day, markPatch(hm.h, next))){ paintHabitMark(); fillTasks(); }
}

/* ===== Шторка ===== */
let hb = null;
function nextHabitColor(){ const used = new Set(liveHabits().map(h => h.color)); return COLORS.find(c => !used.has(c)) || COLORS[liveHabits().length % COLORS.length]; }
function openHabitEd(id, preset){
  const h = id ? data.habits.get(id) : null, pr = preset || {};
  hb = {id:id || null, kind:h ? h.kind || 'yesno' : 'yesno', dir:h ? h.dir || 'build' : 'build',
        weekdays:new Set(h ? (h.weekdays || []) : [0, 1, 2, 3, 4, 5, 6]), part:h ? h.dayPart || 'any' : (PART_KEYS.includes(pr.dayPart) ? pr.dayPart : 'any'),
        color:h ? h.color : nextHabitColor(), spheres:new Set(h ? (h.sphereIds || []).filter(x => sphereOf(x)) : (pr.sphereIds || []).filter(x => sphereOf(x))),
        projectId:h ? h.projectId || null : (projectOf(pr.projectId) ? pr.projectId : null), archived:h ? !!h.archived : false};
  $('#hbTitle').textContent = h ? 'Привычка' : 'Новая привычка';
  $('#hbName').value = h ? h.title || '' : pr.title || '';
  $('#hbGoal').value = h && h.kind !== 'yesno' ? h.goal : HABIT_GOALS[hb.kind];
  $('#hbUnit').value = h && h.kind === 'amount' ? h.unit || '' : '';
  $('#hbStep').value = (h ? habitStep(h) : HABIT_STEPS[hb.kind]) || '';
  $('#hbKind').hidden = !!h; $('#hbArch').hidden = !h; $('#hbDel').hidden = !h;
  paintHb(); closeSheets(); openSheet('habitEd');
  if(!h) setTimeout(() => $('#hbName').focus(), 350);
}
function paintHb(){
  const dir = $('#hbDir'); dir.textContent = '';
  Object.entries(HABIT_DIRS).forEach(([k, t]) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.textContent = t; b.setAttribute('aria-pressed', String(hb.dir === k)); b.setAttribute('aria-checked', String(hb.dir === k)); b.addEventListener('click', () => { hb.dir = k; paintHb(); }); dir.append(b); });
  const kinds = $('#hbKinds'); kinds.textContent = '';
  Object.entries(HABIT_KINDS).forEach(([k, t]) => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('role', 'radio'); b.textContent = t; b.setAttribute('aria-pressed', String(hb.kind === k)); b.setAttribute('aria-checked', String(hb.kind === k));
    b.addEventListener('click', () => { if(hb.kind === k) return; const was = hb.kind; hb.kind = k; const g = $('#hbGoal'); if(g.value === '' || Number(g.value) === HABIT_GOALS[was]) g.value = HABIT_GOALS[k];
      const s = $('#hbStep'); if(s.value === '' || Number(s.value) === HABIT_STEPS[was]) s.value = HABIT_STEPS[k] || ''; paintHb(); }); kinds.append(b); });
  $('#hbGoalRow').hidden = hb.kind === 'yesno';
  $('#hbGoalLabel').textContent = hb.dir === 'quit' ? 'Не больше в день' : 'Цель на день';
  $('#hbUnitFix').textContent = hb.kind === 'time' ? 'мин' : hb.kind === 'count' ? 'раз' : '';
  $('#hbUnit').hidden = hb.kind !== 'amount';
  $('#hbStepRow').hidden = hb.kind === 'yesno';
  $('#hbStepHint').hidden = hb.kind !== 'amount';
  $('#hbStepUnit').textContent = hb.kind === 'time' ? 'мин' : hb.kind === 'count' ? 'раз' : $('#hbUnit').value.trim();
  const days = $('#hbDays'); days.textContent = '';
  WD.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', String(hb.weekdays.has(i)));
    b.addEventListener('click', () => { if(hb.weekdays.has(i)) hb.weekdays.delete(i); else hb.weekdays.add(i); paintHb(); }); days.append(b); });
  const pb = $('#hbPart'); pb.textContent = '';
  PART_KEYS.forEach(k => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = PART_NAMES[k]; b.setAttribute('aria-pressed', String(hb.part === k)); b.addEventListener('click', () => { hb.part = k; paintHb(); }); pb.append(b); });
  $('#hbColors').innerHTML = COLORS.map(c => '<button role="radio" aria-checked="' + (c === hb.color) + '" aria-label="Цвет ' + c + '" data-c="' + c + '" style="background:' + c + '"></button>').join('');
  const sb = $('#hbSpheres'); sb.textContent = '';
  liveSpheres().forEach(sp => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(hb.spheres.has(sp.id)));
    const d = document.createElement('i'); d.style.background = sp.color; b.append(d, document.createTextNode(sp.title));
    b.addEventListener('click', () => { if(hb.spheres.has(sp.id)) hb.spheres.delete(sp.id); else hb.spheres.add(sp.id); paintHb(); }); sb.append(b); });
  const projs = liveProjects().sort((a, b) => (+b.year || 0) - (+a.year || 0) || (a.order || 0) - (b.order || 0)), sel = $('#hbProjSel');
  sel.textContent = '';
  [{id:'', title:'Без проекта'}, ...projs].forEach(p => { const o = document.createElement('option'); o.value = p.id; o.textContent = p.title || 'Без названия'; o.selected = (p.id || null) === hb.projectId; sel.append(o); });
  $('#hbProjText').textContent = (projectOf(hb.projectId) || {}).title || 'Без проекта';
  $('#hbProjWrap').setAttribute('aria-pressed', String(!!hb.projectId));
  $('#hbArch').setAttribute('aria-checked', String(hb.archived));
}
$('#hbUnit').addEventListener('input', () => { if(hb && hb.kind === 'amount') $('#hbStepUnit').textContent = $('#hbUnit').value.trim(); });
$('#hbColors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if(b && hb){ hb.color = b.dataset.c; paintHb(); } });
$('#hbProjSel').addEventListener('change', e => { if(hb){ hb.projectId = e.target.value || null; paintHb(); } });
$('#hbArch').addEventListener('click', () => { if(hb){ hb.archived = !hb.archived; paintHb(); } });
$('#hbSave').addEventListener('click', async () => {
  if(!hb) return;
  const title = $('#hbName').value.trim(); if(!title){ toast('Нужно название'); $('#hbName').focus(); return; }
  if(!hb.weekdays.size){ toast('Выбери хотя бы один день недели'); return; }
  let goal = 1;
  if(hb.kind !== 'yesno'){
    goal = Number(String($('#hbGoal').value).replace(',', '.'));
    if(!(goal > 0) || !isFinite(goal)){ toast('Цель — число больше нуля'); $('#hbGoal').focus(); return; }
  }
  const stepRaw = String($('#hbStep').value).replace(',', '.').trim(), step = Number(stepRaw);
  const stepUsed = hb.kind !== 'yesno' && stepRaw !== '';
  if(stepUsed && (!(step >= 0) || !isFinite(step))){ toast('Шаг тапа — число'); $('#hbStep').focus(); return; }
  const cur = hb.id ? data.habits.get(hb.id) : null;
  const rec = Object.assign({}, cur || {order:1 + Math.max(0, ...liveHabits().map(h => h.order || 0))}, {
    title, kind:hb.kind, dir:hb.dir, goal, step:stepUsed && step > 0 ? step : null, unit:hb.kind === 'amount' ? $('#hbUnit').value.trim() : hb.kind === 'time' ? 'мин' : '',
    weekdays:[...hb.weekdays].sort((a, b) => a - b), dayPart:hb.part, color:hb.color, sphereIds:[...hb.spheres], projectId:hb.projectId || null, archived:hb.archived});
  if(!cur) rec.startDate = $('#v-today').classList.contains('on') && selDay ? ymd(selDay) : todayKey();   // с какого дня назначена
  const lastDay = [todayKey(), rec.startDate || ''].sort()[1];
  rec.endDate = !rec.archived ? null : cur && cur.archived ? habitEnd(cur) || lastDay : lastDay;
  if(await put('habits', rec)){ closeSheets(); hb = null; fillTasks(); toast(cur ? 'Сохранено' : 'Привычка добавлена 🌱'); }
});
$('#hbDel').addEventListener('click', async () => {
  const h = hb && hb.id && data.habits.get(hb.id); if(!h) return;
  if(!await askConfirm('Удалить «' + (h.title || '') + '»?', 'Привычка уйдёт из списка. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
  hb = null;
  if(await put('habits', Object.assign({}, h, {deletedAt:new Date().toISOString()}))){ fillTasks(); toast('Привычка удалена'); }
});

/* ===== Переключатель «Дело / Привычка» в «+» на «Сегодня» ===== */
$('#tKind').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if(!b || b.dataset.k !== 'habit' || !ed || !canWrite()) return;
  openHabitEd(null, {title:$('#tTitle').value.trim(), dayPart:ed.part, sphereIds:[...ed.spheres], projectId:ed.projectId});
});
$('#hbKind').addEventListener('click', e => {
  const b = e.target.closest('[data-k]'); if(!b || b.dataset.k !== 'task' || !hb || !canWrite()) return;
  const title = $('#hbName').value.trim(), part = hb.part, spheres = [...hb.spheres], projectId = hb.projectId;
  openTaskEd(null, part, null, {sphereIds:spheres, projectId});
  $('#tTitle').value = title;
});

/* ===== Отметка с ручным вводом (11.2): долгий тап по значению ===== */
$('#hmAdd').addEventListener('click', () => saveHabitMark(true));
$('#hmSet').addEventListener('click', () => saveHabitMark(false));
$('#hmValue').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); saveHabitMark(true); } });
