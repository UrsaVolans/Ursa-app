/* Форма «Идея или баг»: шторка, состояния и отправка на сервер (#11) */
let feedbackKind = 'bug';
let feedbackSending = false;

function paintFeedbackKind(){
  document.querySelectorAll('[data-fb-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fbKind === feedbackKind)));
}

$('#openFeedback').addEventListener('click', () => openSheet('feedback'));
document.querySelectorAll('[data-fb-kind]').forEach(b => b.addEventListener('click', () => {
  if(feedbackSending) return;
  feedbackKind = b.dataset.fbKind;
  paintFeedbackKind();
}));

$('#feedback').addEventListener('submit', async e => {
  e.preventDefault();
  if(feedbackSending) return;
  const title = $('#fbTitle').value.trim();
  if(!title){ $('#fbTitle').focus(); return; }
  const payload = {
    kind: feedbackKind,
    title,
    text: $('#fbText').value.trim(),
    screen: ($('.view.on') && $('.view.on').getAttribute('aria-label')) || ''
  };
  const button = $('#fbSend');
  feedbackSending = true;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = 'Отправляю…';
  try {
    let response;
    try {
      response = await fetch('/api/feedback', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: {'Content-Type': 'application/json', 'X-Ursa': '1'},
        body: JSON.stringify(payload)
      });
    } catch(err){ throw {code:'network'}; }
    if(response.status === 401){ location.reload(); throw {code:'unauthenticated'}; }
    let result = null;
    try { result = await response.json(); } catch(err){}
    if(!response.ok) throw {code:(result && result.code) || ('http_' + response.status), status:result && result.status, message:result && result.message};
    closeSheets();
    $('#fbTitle').value = '';
    $('#fbText').value = '';
    feedbackKind = 'bug';
    paintFeedbackKind();
    toast('Отправлено в GitHub');
  } catch(err){
    /* В тосте — код причины, so there is something to report to the maintainer (01.12) */
    const why = err && err.code ? ' (' + err.code + (err.status ? ' ' + err.status : '') + ')' : '';
    toast(err && err.code === 'not_configured' ? 'Отправка ещё не настроена' : 'Не получилось, текст не потерян' + why);
    if(!err || err.code !== 'not_configured') console.error(err);
  } finally {
    feedbackSending = false;
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.textContent = 'Отправить';
  }
});
