/* Pages other than home. Where a section has a data-k, the live city shows through it, at that stage of the tower.
   The city is built only once such a section is near, and it stops drawing as soon as it is covered or still. */
{
const { $, $$, D } = X, root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const world = $('.world'), canvas = $('#city'), head = $('.head'), rooms = $$('[data-k]'), zones = $$('[data-zone], [data-k]'), M = typeof MOODS === 'undefined' ? null : MOODS.gold, set = (k, v, e = root) => e.style.setProperty(k, v);
const css = c => `rgb(${c.map(x => Math.round(x * 255)).join(' ')})`, bright = c => c[0] * .3 + c[1] * .59 + c[2] * .11 > .5, narrow = () => innerWidth <= 760 || innerWidth / innerHeight < .9;
let G = null, live = false, s = null, side = root.dir === 'rtl' ? -1 : 1, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, before = 0, pass = 0, slow = 0, scale = 1, sharp = 1, room = null, picked = null, arrived = false, jump = null, lit = null;

/* ---- colours: the header follows whatever is under it, the words follow the light behind them ---- */
const tint = (e, at) => { if (!M || !e) return; const c = calmAt(M, at), day = bright(c); if (e.c === css(c)) return; e.c = css(c); set('--k', e.c, e); e.classList.toggle('day', day); e.classList.toggle('eve', !day); return day; };
rooms.forEach(e => tint(e, +e.dataset.k)); if (M && rooms[0]) set('--calm', css(calmAt(M, +rooms[0].dataset.k)));
const top = () => { const y = 44, z = zones.find(e => { const b = e.getBoundingClientRect(); return b.top <= y && b.bottom > y; }), kind = !z ? 'paper' : z.dataset.zone || 'room', w = kind === 'room' && $('.copy', z).getBoundingClientRect(), under = kind !== 'room' || w.top < 64 && w.bottom > 36, day = kind === 'paper' || kind === 'room' && z.classList.contains('day'), k = kind + day + under + (z?.c || ''); if (k === lit) return; lit = k;
  set('--ui', day ? 'var(--dark)' : 'var(--white)'); set('--zone', kind === 'paper' ? 'var(--paper)' : kind === 'night' ? 'var(--night)' : z.c || 'var(--calm)'); head.classList.toggle('solid', under); head.classList.toggle('bright', day); for (const [n, d, v] of [['--btn', 'dark', 'gold'], ['--on', 'white', 'dark'], ['--hot', 'gold', 'white']]) set(n, `var(--${day ? d : v})`, head); $('meta[name=theme-color]').content = kind === 'paper' ? '#fbf6ec' : '#080b17'; };

/* ---- steps: one more floor is lit with every step that is reached ---- */
const ladder = $('.ladder'), steps = ladder ? $$('li', ladder) : [], floors = ladder ? $$('.rise i', ladder) : []; if (ladder) ladder.classList.add('run');
const climb = () => { if (!ladder) return; const line = innerHeight * .62; let n = 0; steps.forEach((e, i) => { if (e.getBoundingClientRect().top < line) n = i + 1; }); if (climb.n === n) return; climb.n = n; steps.forEach((e, i) => { e.classList.toggle('past', i < n); e.classList.toggle('now', i === n - 1); }); floors.forEach((e, i) => e.classList.toggle('on', i < n)); };

/* ---- which place is showing, and where its camera stands ---- */
const showing = () => { const H = innerHeight; let best = null, most = 40; for (const e of rooms) { const b = e.getBoundingClientRect(), v = Math.min(b.bottom, H) - Math.max(b.top, 0); if (v > most) { most = v; best = e; } } return best; };
const goal = e => { const b = e.getBoundingClientRect(), p = clamp(-b.top / Math.max(1, b.height)); return picked ?? (+e.dataset.k < 0 && narrow() ? 5 : +e.dataset.k) + (e === rooms[0] ? .1 : 0) * p; };
const cut = e => { const c = $('.copy', e), b = e.getBoundingClientRect(); return clamp((c.getBoundingClientRect().top - b.top - 6) / innerHeight, .3, .66); };
const size = k => { const W = Math.round(world.clientWidth * k), H = Math.round(world.clientHeight * k); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } };
const fit = () => { sharp = Math.min(devicePixelRatio || 1, narrow() ? 3 : 2, Math.sqrt(6.5e6 / (world.clientWidth * world.clientHeight))); scale = Math.min(sharp, 1.6); };
const many = () => slow > 24 ? 5 : 12, wake = () => { pass = 0; if (!raf) raf = requestAnimationFrame(tick); };
function tick(now) {
  raf = 0; top(); climb(); if (!world) return; const dt = clamp(now - before, 1, 50), gap = now - before; before = now; const at = showing(); if (!at) { world.style.visibility = 'hidden'; return; } world.style.visibility = '';
  if (at !== room) { room = at; if (s !== null && arrived) s = +at.dataset.k - (still.matches ? 0 : .22); if (picked !== null && at !== rooms[0]) picked = null; }
  if (!live) return; const want = goal(at), dir = root.dir === 'rtl' ? -1 : 1, near = (a, b, k, e) => Math.abs(b - a) < e ? b : a + (b - a) * (1 - Math.exp(-dt / k));
  if (s === null) s = still.matches ? want : want - (+at.dataset.k < 0 ? 0 : .3); if (still.matches) { s = want; side = dir; mx = my = 0; } else { if (jump) { if (now - jump.t > 260) { s = want + Math.sign(s - want) * .3; jump = null; world.classList.remove('veil'); } } else s = near(s, want, arrived ? 300 : 620, 4e-4); side = near(side, dir, 210, 2e-3); mx = near(mx, tx, 260, 3e-3); my = near(my, ty, 260, 3e-3); }
  if (Math.abs(s - want) < .01) arrived = true; if (at.classList.contains('hero') && root.classList.contains('index')) { if (tint(at, s) !== undefined) lit = null; }
  const rest = s === want && side === dir && mx === tx && my === ty && !jump; if (!rest) pass = 0; if (!rest && gap < 80) { slow = slow * .9 + gap * .1; if (slow > 27 && scale > .55) { scale *= .8; slow = 16; } }
  if (!rest || pass < many()) { size(rest ? sharp : scale); G.frame(s, { side, px: mx, py: my, cut: cut(at), ...(rest ? { hold: pass } : {}) }); }
  if (!rest || ++pass < many()) raf = requestAnimationFrame(tick);
}
const begin = async () => { try { await Promise.all([X.load(D.a.plan), X.load(D.a.city)]); G = await createCity(canvas); if (!G) return; canvas.addEventListener('webglcontextlost', () => { live = false; world.classList.remove('on'); root.classList.add('flat'); }); G.paint(M); if (!await G.ready) return; const inside = +rooms[0].dataset.k; // two places are inside the tower: wait for the room before lifting the picture
  const furnish = () => Promise.all([X.load(D.a.room), X.load(D.a.light)]).then(() => G.furnish(makeRoom, LIGHT)); if (inside === 3 || inside === 6) await furnish(); fit(); live = true; size(scale); s = null; wake(); requestAnimationFrame(() => live && world.classList.add('on')); if (inside !== 3 && inside !== 6 && (rooms.some(e => ['3', '6'].includes(e.dataset.k)) || $('[data-at="3"], [data-at="6"]'))) await furnish().catch(() => 0); wake(); } catch (e) { console.error(e); live = false; root.classList.add('flat'); } };

/* ---- the list of services: the camera goes to the one you point at ---- */
const list = $$('[data-at]'); let last = null; const pick = a => { if (a === last) return; last = a; list.forEach(x => x.classList.toggle('now', x === a)); const to = a ? +a.dataset.at : null, from = s ?? 0; if (to !== null && Math.abs(to - from) > 1.6 && !still.matches && live) { jump = { t: performance.now() }; world.classList.add('veil'); set('--zone', css(calmAt(M, to))); lit = null; } picked = to; arrived = true; wake(); };
list.forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(a); }); a.addEventListener('focus', () => pick(a)); });

/* ---- start ---- */
const measure = () => rooms.forEach(e => e.classList.toggle('long', $('.stage', e).scrollHeight > innerHeight + 4)); measure(); top(); climb();
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { measure(); if (world) fit(); lit = null; climb.n = -1; wake(); }); X.on('lang', () => { measure(); lit = null; climb.n = -1; wake(); }); document.fonts.ready.then(() => { measure(); wake(); });
if (world && matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', e => { if (still.matches) return; tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; wake(); }, { passive: true });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const to = document.getElementById(a.hash.slice(1)); if (!to) return; e.preventDefault(); history.pushState(null, '', a.hash); to.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); const h = $('h1, h2', to); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } });
const opened = () => { const d = location.hash.startsWith('#q-') && document.getElementById(location.hash.slice(1)); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } }; addEventListener('hashchange', opened); opened();
if (world) requestAnimationFrame(() => setTimeout(begin)); wake();
window.look = { get s() { return s; }, get live() { return live; }, get resting() { return !raf; }, get slow() { return slow; }, get room() { return !!G && G.room; }, pick: k => pick(list.find(a => +a.dataset.at === k) || null) };
}
