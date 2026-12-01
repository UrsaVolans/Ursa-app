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
