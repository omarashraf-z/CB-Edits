// "Hit up the boys": name, phone, message. Send opens Gmail in a new tab with the email written and addressed
// to the inbox below; the site itself stores nothing. (From City Boys 3.)
const EMAIL = 'team@cityyboys.com';

const dialog = document.querySelector('.hit-form');
const form = dialog.querySelector('form');
const other = dialog.querySelector('.hit-alt a');

function email() {
  const { name, phone, message } = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
  const subject = encodeURIComponent(`A gig for the boys: ${name}`);
  const body = encodeURIComponent(`hi cityboys,\n\n${message}\n\n${name}\n${phone}`);
  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}&su=${subject}&body=${body}`,
    app: `mailto:${EMAIL}?subject=${subject}&body=${body}`,
  };
}
document.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('click', e => {
  e.preventDefault();
  dialog.showModal();
  window.lenis?.stop();
}));
dialog.addEventListener('close', () => window.lenis?.start());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.querySelector('.hit-close').addEventListener('click', () => dialog.close());
form.addEventListener('submit', e => { e.preventDefault(); window.open(email().gmail, '_blank', 'noopener'); });
other.addEventListener('click', e => { if (form.reportValidity()) other.href = email().app; else e.preventDefault(); });
document.querySelector('[data-year]').textContent = new Date().getFullYear();
