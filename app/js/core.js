/* Константы, localStorage, тема, даты, начало дня */
const SCHEMA = 1;
const THEMES = [
  {id:'A', name:'A', bg:'#FBFBFC', card:'#EEF0F3'},
  {id:'B', name:'B', bg:'#F6F7F8', card:'#FFFFFF'},
  {id:'C', name:'C', bg:'radial-gradient(circle at 0% 0%,rgba(196,170,255,.45),transparent 80%),radial-gradient(circle at 100% 100%,rgba(150,220,255,.45),transparent 80%),#FAFBFD', card:'#FCFDFE'}
];
const PARTS = ['Утро','День','Вечер','Любое время'];
const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const WD = ['пн','вт','ср','чт','пт','сб','вс'];
const $ = s => document.querySelector(s);
/* Пример для показа: фото дней (28.11). В репозитории пусто — личные фото есть только в артефакте. Потом — фото из дневника приложения. */
const SAMPLE_PHOTOS = {};
let photoDemo = true;
const root = document.documentElement;

let db = null, booted = false, cloudOk = false, settings = null, selDay = null, loadError = '';

function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function lsSet(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
function ssGet(k){ try { return sessionStorage.getItem(k); } catch(e){ return null; } }
function ssSet(k,v){ try { sessionStorage.setItem(k,v); } catch(e){} }

function applyTheme(id){
  if(!THEMES.some(t => t.id === id)) id = 'B';
  root.dataset.skin = id;
  document.querySelectorAll('#themes .theme').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === id)));
}
applyTheme(lsGet('lifeapp.theme') || 'B');

function ymd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
/* Новый день начинается в 4 утра (решение 29.11): до 4:00 — ещё вчера */
const DAY_START_H = 4;
function nowDay(){ const d = new Date(Date.now() - DAY_START_H * 3600e3); d.setHours(0,0,0,0); return d; }
const todayKey = () => ymd(nowDay());

/* Короткое имя ссылки (#59, #82): сайт — из домена, Obsidian — имя заметки. Без сетевых запросов.
   Одно место для обоих задач: в #59 ту же функцию не дублировать. */
const LINK_SITE_NAMES = {'github.com':'GitHub', 'gitlab.com':'GitLab'};
const LINK_IN_TEXT = /https?:\/\/[^\s<>"']+|obsidian:\/\/[^\s<>"']+/gi;
function linkParse(raw){
  let value = String(raw || '').trim();
  if(!value) return null;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
  let url;
  try { url = new URL(value); } catch(e){ return null; }
  if(!['http:', 'https:', 'obsidian:'].includes(url.protocol)) return null;
  if(url.protocol !== 'obsidian:' && !url.hostname) return null;
  return url;
}
function linkAutoTitle(url){
  if(url.protocol === 'obsidian:'){
    let note = ['file', 'filepath', 'path'].map(k => url.searchParams.get(k)).find(Boolean) || '';
    if(!note && !['open', 'new', 'advanced-uri'].includes(url.hostname)) note = url.hostname;
    if(!note) note = url.pathname;
    try { note = decodeURIComponent(note); } catch(e){}
    note = note.split(/[\\/]/).filter(Boolean).pop() || '';
    return note.replace(/\.md$/i, '').trim() || 'Obsidian';
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if(LINK_SITE_NAMES[host]) return LINK_SITE_NAMES[host];
  const words = (host.split('.')[0] || host).replace(/[-_]+/g, ' ').trim();
  return words.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || host;
}
function linkTrimMatch(raw){
  let s = raw;
  while(/[.,;:!?]$/.test(s)) s = s.slice(0, -1);
  if(s.indexOf('(') === -1) s = s.replace(/\)+$/, '');
  return s;
}
function linkWalk(text, eachUrl, eachText){
  const src = String(text || '');
  const re = new RegExp(LINK_IN_TEXT.source, 'gi');
  let last = 0, m;
  while((m = re.exec(src))){
    const raw = linkTrimMatch(m[0]);
    const url = raw ? linkParse(raw) : null;
    if(!url) continue;
    if(m.index > last) eachText(src.slice(last, m.index));
    eachUrl(url, raw);
    last = m.index + raw.length;
    re.lastIndex = last;
  }
  if(last < src.length) eachText(src.slice(last));
}
function linkifyNote(el, text){
  el.textContent = '';
  linkWalk(text, url => {
    const a = document.createElement('a');
    a.href = url.href;
    a.textContent = linkAutoTitle(url);
    a.title = url.href;
    if(url.protocol === 'obsidian:') a.rel = 'noopener';
    else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    a.addEventListener('click', e => e.stopPropagation());
    el.append(a);
  }, str => { el.append(document.createTextNode(str)); });
}
function linksInText(text){
  const out = [], seen = new Set();
  linkWalk(text, url => {
    if(seen.has(url.href)) return;
    seen.add(url.href);
    out.push(url);
  }, () => {});
  return out;
}

