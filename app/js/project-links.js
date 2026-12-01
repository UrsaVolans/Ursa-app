/* Ссылки в настройках проекта (#59): имя из домена или заметки Obsidian, без сетевых запросов */
const PE_SITE_NAMES = {'github.com':'GitHub', 'gitlab.com':'GitLab'};
function peLinkParse(raw){
  let value = String(raw || '').trim();
  if(!value) return null;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
  let url;
  try { url = new URL(value); } catch(e){ return null; }
  if(!['http:', 'https:', 'obsidian:'].includes(url.protocol)) return null;
  if(url.protocol !== 'obsidian:' && !url.hostname) return null;
  return url;
}
function peLinkAutoTitle(url){
  if(url.protocol === 'obsidian:'){
    let note = ['file', 'filepath', 'path'].map(k => url.searchParams.get(k)).find(Boolean) || '';
    if(!note && !['open', 'new', 'advanced-uri'].includes(url.hostname)) note = url.hostname;
    if(!note) note = url.pathname;
    try { note = decodeURIComponent(note); } catch(e){}
    note = note.split(/[\\/]/).filter(Boolean).pop() || '';
    return note.replace(/\.md$/i, '').trim() || 'Obsidian';
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if(PE_SITE_NAMES[host]) return PE_SITE_NAMES[host];
  const words = (host.split('.')[0] || host).replace(/[-_]+/g, ' ').trim();
  return words.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || host;
}
function peLinksCopy(p){
  if(!p || !Array.isArray(p.links)) return [];
  return p.links.map(link => {
    const url = peLinkParse(link && link.url);
    if(!url) return null;
    return {url:url.href, title:String(link.title || '').trim() || peLinkAutoTitle(url)};
  }).filter(Boolean);
}
function peLinkIcon(url){
  const inner = url.startsWith('obsidian:')
    ? '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M8 4.5V20M11 9h5M11 13h5"/>'
    : '<circle cx="12" cy="12" r="8.5"/><path d="M3.8 9h16.4M3.8 15h16.4M12 3.5c2.2 2.3 3.3 5.1 3.3 8.5S14.2 18.2 12 20.5C9.8 18.2 8.7 15.4 8.7 12S9.8 5.8 12 3.5z"/>';
  return svgOf(inner, 18, 1.8);
}
let peLinkMenuEl = null, peLinkMenuBtn = null;
function closePeLinkMenu(){
  if(peLinkMenuEl) peLinkMenuEl.remove();
  if(peLinkMenuBtn) peLinkMenuBtn.setAttribute('aria-expanded', 'false');
  peLinkMenuEl = null; peLinkMenuBtn = null;
}
document.addEventListener('pointerdown', e => {
  if(peLinkMenuEl && !e.target.closest('.plink-pop,.plink-row .msmore')) closePeLinkMenu();
});
function peLinkMenu(index, row, more){
  if(peLinkMenuBtn === more){ closePeLinkMenu(); return; }
  closePeLinkMenu();
  const pop = document.createElement('div'); pop.className = 'mspop plink-pop'; pop.setAttribute('role', 'menu');
  const rename = document.createElement('button'); rename.className = 'mrow'; rename.textContent = 'Переименовать'; rename.setAttribute('role', 'menuitem');
  rename.addEventListener('click', () => {
    closePeLinkMenu();
    if(pe && pe.links[index]) peLinkEditor(pe.links[index], index, row);
  });
  const del = document.createElement('button'); del.className = 'mrow red'; del.textContent = 'Удалить'; del.setAttribute('role', 'menuitem');
  del.addEventListener('click', () => {
    closePeLinkMenu();
    if(pe && pe.links[index]){ pe.links.splice(index, 1); paintPeLinks(); }
  });
  pop.append(rename, del); row.append(pop);
  peLinkMenuEl = pop; peLinkMenuBtn = more; more.setAttribute('aria-expanded', 'true');
}
function peLinkRow(link, index){
  const row = document.createElement('div'); row.className = 'chips plink-row'; row.dataset.index = index;
  const a = document.createElement('a'); a.className = 'chip plink-chip'; a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.setAttribute('aria-label', 'Открыть ссылку «' + link.title + '»');
  a.innerHTML = peLinkIcon(link.url);
  const title = document.createElement('span'); title.textContent = link.title; a.append(title);
  const more = document.createElement('button'); more.className = 'msmore'; more.innerHTML = svgOf('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', 20, 2);
  more.setAttribute('aria-label', 'Действия со ссылкой «' + link.title + '»'); more.setAttribute('aria-expanded', 'false');
  more.addEventListener('click', () => peLinkMenu(index, row, more));
  row.append(a, more);
  return row;
}
function paintPeLinks(){
  closePeLinkMenu();
  const box = $('#peLinks'); box.textContent = '';
  if(pe) pe.links.forEach((link, index) => box.append(peLinkRow(link, index)));
}
/* Адрес и новое имя редактируются на месте: Enter или потеря фокуса сохраняет, Escape отменяет */
function peLinkEditor(link, index, replaceRow){
  if(!pe) return;
  closePeLinkMenu();
  const row = document.createElement('div'); row.className = 'msrow plink-edit';
  const inp = document.createElement('input'); inp.className = 'msinput'; inp.value = link ? link.title : '';
  inp.placeholder = link ? 'Имя ссылки' : 'Адрес ссылки'; inp.setAttribute('aria-label', inp.placeholder);
  inp.maxLength = link ? 120 : 2048; inp.autocomplete = 'off';
  if(!link){ inp.type = 'url'; inp.inputMode = 'url'; }
  row.append(inp);
  const box = $('#peLinks');
  if(replaceRow) box.replaceChild(row, replaceRow); else box.append(row);
  inp.focus();
  let done = false;
  const save = () => {
    if(done) return;
    const value = inp.value.trim();
    if(link){
      done = true;
      if(value && pe.links[index]) pe.links[index] = Object.assign({}, pe.links[index], {title:value});
      paintPeLinks();
      return;
    }
    if(!value){ done = true; paintPeLinks(); return; }
    const url = peLinkParse(value);
    if(!url){ toast('Нужна ссылка http(s) или obsidian://'); inp.focus(); return; }
    done = true;
    pe.links.push({url:url.href, title:peLinkAutoTitle(url)});
    paintPeLinks();
  };
  inp.addEventListener('keydown', e => {
    if(e.key === 'Enter'){ e.preventDefault(); inp.blur(); }
    if(e.key === 'Escape'){ e.preventDefault(); done = true; paintPeLinks(); }
  });
  inp.addEventListener('blur', save);
}
$('#peLinkNew').addEventListener('click', () => peLinkEditor());
