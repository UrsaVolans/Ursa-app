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
  $('#hbKind').hidden = !!h; $('#hbArch').hidden = !h; $('#hbDel').hidden = !h;
  paintHb(); closeSheets(); openSheet('habitEd');
  if(!h) setTimeout(() => $('#hbName').focus(), 350);
}
function paintHb(){
  const dir = $('#hbDir'); dir.textContent = '';
  Object.entries(HABIT_DIRS).forEach(([k, t]) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.textContent = t; b.setAttribute('aria-pressed', String(hb.dir === k)); b.setAttribute('aria-checked', String(hb.dir === k)); b.addEventListener('click', () => { hb.dir = k; paintHb(); }); dir.append(b); });
  const kinds = $('#hbKinds'); kinds.textContent = '';
  Object.entries(HABIT_KINDS).forEach(([k, t]) => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('role', 'radio'); b.textContent = t; b.setAttribute('aria-pressed', String(hb.kind === k)); b.setAttribute('aria-checked', String(hb.kind === k));
    b.addEventListener('click', () => { if(hb.kind === k) return; const was = hb.kind; hb.kind = k; const g = $('#hbGoal'); if(g.value === '' || Number(g.value) === HABIT_GOALS[was]) g.value = HABIT_GOALS[k]; paintHb(); }); kinds.append(b); });
  $('#hbGoalRow').hidden = hb.kind === 'yesno';
  $('#hbGoalLabel').textContent = hb.dir === 'quit' ? 'Не больше в день' : 'Цель на день';
  $('#hbUnitFix').textContent = hb.kind === 'time' ? 'мин' : hb.kind === 'count' ? 'раз' : '';
  $('#hbUnit').hidden = hb.kind !== 'amount';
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
  const cur = hb.id ? data.habits.get(hb.id) : null;
  const rec = Object.assign({}, cur || {order:1 + Math.max(0, ...liveHabits().map(h => h.order || 0))}, {
    title, kind:hb.kind, dir:hb.dir, goal, unit:hb.kind === 'amount' ? $('#hbUnit').value.trim() : hb.kind === 'time' ? 'мин' : '',
    weekdays:[...hb.weekdays].sort((a, b) => a - b), dayPart:hb.part, color:hb.color, sphereIds:[...hb.spheres], projectId:hb.projectId || null, archived:hb.archived});
  if(await put('habits', rec)){ closeSheets(); hb = null; toast(cur ? 'Сохранено' : 'Привычка добавлена 🌱'); }
});
$('#hbDel').addEventListener('click', async () => {
  const h = hb && hb.id && data.habits.get(hb.id); if(!h) return;
  if(!await askConfirm('Удалить «' + (h.title || '') + '»?', 'Привычка уйдёт из списка. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
  hb = null;
  if(await put('habits', Object.assign({}, h, {deletedAt:new Date().toISOString()}))) toast('Привычка удалена');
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
