/**
 * "Hit up the boys": name, phone, message. Send delivers it straight to the inbox and says so.
 *
 * The site has no server, so Web3Forms (web3forms.com) turns the form into an email. KEY says whose inbox: it is made on
 * their site for one address and is meant to be public. Without a key, Send opens Gmail with the message written, as before.
 */
const KEY = '';
const EMAIL = 'team@cityyboys.com'; // for Gmail and the visitor's own email app
const SERVICE = 'https://api.web3forms.com/submit';
const PATIENCE = 15000; // ms to wait for an answer

const dialog = document.querySelector('.hit-form'), $ = s => dialog.querySelector(s);
const form = $('form'), sent = $('.hit-sent'), send = $('.hit-send'), oops = $('.hit-oops'), note = $('.hit-alt');

const values = () => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
function links() {
  const { name, phone, message } = values();
  const subject = encodeURIComponent(`A gig for the boys: ${name}`), body = encodeURIComponent(`hi cityboys,\n\n${message}\n\n${name}\n${phone}`);
  return { gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}&su=${subject}&body=${body}`, app: `mailto:${EMAIL}?subject=${subject}&body=${body}` };
}

/** Only true when the service says the message went out. */
async function deliver() {
  const { name, phone, message } = values(), stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const answer = await fetch(SERVICE, {
      method: 'POST', signal: stop.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: KEY, subject: `A gig for the boys: ${name}`, from_name: 'City Boys website', name, phone, message, botcheck: form.elements.botcheck.checked }),
    });
    return answer.ok && (await answer.json()).success === true;
  } catch { return false; } finally { clearTimeout(timer); }
}

let busy = false;
function wait(on) {
  busy = on;
  send.textContent = on ? 'Sending…' : 'Send';
  send.setAttribute('aria-disabled', on);
  form.setAttribute('aria-busy', on);
}
/** Back to an empty form, or on to the message that it is sent. */
function show(done) {
  form.hidden = done; sent.hidden = !done; oops.hidden = true;
  dialog.setAttribute('aria-labelledby', done ? 'hit-done' : 'hit-title');
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  if (!KEY) { window.open(links().gmail, '_blank', 'noopener'); return; }
  oops.hidden = true;
  wait(true);
  const ok = await deliver();
  wait(false);
  if (!ok) { oops.hidden = false; oops.scrollIntoView({ block: 'nearest' }); return; } // what they wrote stays in the form
  $('.hit-who').textContent = values().name.split(/\s+/)[0];
  form.reset();
  show(true);
  if (dialog.open) $('#hit-done').focus();
});

document.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('click', e => {
  e.preventDefault();
  if (!busy) show(false);
  dialog.showModal();
  window.lenis?.stop();
}));
dialog.addEventListener('close', () => window.lenis?.start());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.querySelectorAll('.hit-close,.hit-done-btn').forEach(b => b.addEventListener('click', () => dialog.close()));
// the two other ways, with the message already written
dialog.querySelectorAll('[data-by]').forEach(a => a.addEventListener('click', e => { if (form.reportValidity()) a.href = links()[a.dataset.by]; else e.preventDefault(); }));
if (KEY) note.firstChild.textContent = `Goes straight to ${EMAIL}. `;
document.querySelector('[data-year]').textContent = new Date().getFullYear();
