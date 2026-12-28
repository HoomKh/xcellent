/* Small helpers for the panel. Everything also works without them. */
addEventListener('submit', e => { const f = e.target, sure = f.dataset?.sure; if (sure && !confirm(sure)) return e.preventDefault(); const b = f.querySelector('button:not([type=button])'); if (b && f.method === 'post') setTimeout(() => { b.disabled = true; b.dataset.was = b.textContent; b.classList.add('busy'); }, 0); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
/* the proof fills itself in while the site is still looking */
const p = document.getElementById('proof'); if (p && p.querySelector('.proof .tag.wait')) { let n = 0; const look = () => new Promise(yes => { const r = new XMLHttpRequest(); r.open('GET', location.pathname); r.responseType = 'document'; r.onloadend = () => yes(r.response?.getElementById('proof')); r.send(); }), t = setInterval(async () => { const d = await look(); if (d) p.replaceChildren(...d.childNodes); if (++n > 8 || !p.querySelector('.proof .tag.wait')) clearInterval(t); }, 700); }
/* times in a form are Dubai time */
for (const i of document.querySelectorAll('input[type=datetime-local]')) if (!i.value) { const t = new Date(Date.now() + 4 * 36e5 + 864e5); t.setUTCHours(10, 0); i.value = t.toISOString().slice(0, 16); }
