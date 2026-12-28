/* The home page: scroll moves the camera, a question flies you to its answer. */
{
const { $, $$ } = X;
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const world = $('.world'), canvas = $('#city'), hero = $('.hero'), scenes = $$('.scene'), light = $('.light'), foot = $('footer'), head = $('.head'), nav = $('.seven'), steps = scenes.map((_, k) => $(`.seven a[data-k="${k}"]`)), there = scenes.map((e, i) => i).filter(i => !scenes[i].classList.contains('off')), last = scenes.length - 1;
const topOf = e => e.getBoundingClientRect().top + scrollY, small = () => innerWidth <= 760 || innerWidth / innerHeight < .9;
let mood = MOODS[new URLSearchParams(location.search).get('mood')] ? new URLSearchParams(location.search).get('mood') : 'gold';

/* ---- colour: each place takes its text colour from how light the city is behind it ---- */
const set = (k, v, e = root) => e.style.setProperty(k, v), css = c => `rgb(${c.map(x => Math.round(x * 255)).join(' ')})`, rooms = [hero, ...scenes]; let D = null;
let zones = rooms.map((e, i) => ({ day: i === 7, c: '' })), shown = null;
const paint = name => { const m = MOODS[name]; set('--gold', m.gold); set('--lit', m.lit || m.gold); set('--paper', m.paper); set('--dark', m.ink); world.classList.toggle('plain', name !== 'gold');
  zones = rooms.map((e, i) => { const c = calmAt(m, i - 1), day = c[0] * .3 + c[1] * .59 + c[2] * .11 > .5; e.classList.toggle('day', day); e.classList.toggle('eve', !day); set('--k', css(c), e); return { day, c: css(c) }; });
  set('--calm', zones[0].c); set('--ink', zones[0].day ? 'var(--dark)' : 'var(--white)', foot); shown = null; };
paint(mood);

/* ---- where the page is, on a line from -1 (the finished tower) through 0..6 (the services) to 7 (out in the light) ---- */
/* the clock: one evening, one night, one morning. A mood that stays in daylight has its own hours */
const HOURS = [1122, 1270, 1470, 1625, 1808, 1830, 1856, 1990, 2010], two = n => String(n).padStart(2, '0'), num = X.num, t = k => X.t('ui.' + k);
const phase = m => m < 330 ? 'night' : m < 362 ? 'first' : m < 430 ? 'sunrise' : m < 690 ? 'morning' : m < 840 ? 'midday' : m < 1080 ? 'afternoon' : m < 1165 ? 'sunset' : 'night';
const level = $('.level'), hour = $('.hour'), mark = $('.mark'); let told = '';
const tell2 = (peak, s, end) => { const at = end || !D.room ? 0 : Math.abs(s - 3) < .16 ? 'found' : Math.abs(s - 6) < .16 ? 'ready' : 0; mark.classList.toggle('on', !!at); if (at && mark.f !== at + root.lang) { mark.f = at + root.lang; $('b', mark).textContent = t('floor').replace('{n}', num(60)); $('span', mark).textContent = t(at); }
  const A = MOODS[mood].hours || HOURS, x = clamp(s + 1, 0, 8), i = Math.min(7, Math.floor(x)), m = Math.round(end ? A[0] + 45 : A[i] + (A[i + 1] - A[i]) * (x - i)) % 1440, now = root.lang + m;
  if (now !== told) { told = now; $('b', hour).textContent = num(two(m / 60 | 0) + ':' + two(m % 60)); $('span', hour).textContent = t(phase(m)); }
  const on = peak && peak.floor > 0 && peak.y > .03 && peak.y < .86 && s < 6.35 && !end; level.classList.toggle('on', !!on); if (!on) return;
  const w = world.clientWidth, h = world.clientHeight, d = side < 0 ? -1 : 1, y = clamp(peak.y * h, 92, h - 150); if (level.f !== peak.floor + root.lang) { level.f = peak.floor + root.lang; $('b', level).textContent = num(peak.floor * 4) + (root.lang === 'en' ? ' m' : root.lang === 'fa' ? ' متر' : ' م'); $('span', level).textContent = t('floor').replace('{n}', num(peak.floor)); }
  level.style.transform = `translate(${(peak.x * w + d * Math.max(peak.r * w, 14)).toFixed(1)}px, ${y.toFixed(1)}px)`; level.classList.toggle('left', d < 0); };
let stops = [], L = 0, F = 0, H = innerHeight;
const measure = () => { H = innerHeight; shown = null; [hero, ...scenes].forEach(e => { e.classList.remove('flow'); if (e.firstElementChild.scrollHeight > H + 2) e.classList.add('flow'); }); [hero, ...scenes].forEach(e => { const c = $('.copy', e).getBoundingClientRect(); e.from = c.top + scrollY; e.to = c.bottom + scrollY; e.cut = e.classList.contains('flow') ? .5 : clamp(($('.copy', e).offsetTop - 6) / H, .3, .66); });
  const hb = hero.classList.contains('flow') ? Math.max(1, hero.offsetHeight - H) : 1; stops = [[0, -1], [hb, hb > 1 ? -.95 : -1]]; scenes.forEach((e, i) => { const a = topOf(e), b = Math.max(a + 1, a + e.offsetHeight - H); stops.push([a, i - .07], [b, i + .07]); });
  foot.cut = clamp(($('.brand', foot).offsetTop - 14) / H, .3, .7); L = topOf(light); F = topOf(foot); stops.push([Math.max(L - H * .7, stops.at(-1)[0] + 1), last + 1]); };
const where = y => { for (let k = 1; k < stops.length; k++) if (y < stops[k][0]) { const [a, p] = stops[k - 1], [b, q] = stops[k]; return p + (q - p) * clamp((y - a) / (b - a)); } return last + 1; };
const range = i => [stops[2 + i * 2][0], stops[3 + i * 2][0]], place = i => { if (i < 0) return 0; const [a, b] = range(i); return scenes[i].classList.contains('flow') ? a + 1 : a + (b - a) * .4; };

/* ---- the loop: runs only while something changes ---- */
let s = -1, raf = 0, before = 0, pass = 0, side = 1, mx = 0, my = 0, tx = 0, ty = 0, blend = null, rise = 1, slow = 0, scale = 1, sharp = 1, ending = false, snap = false;
/* on a phone the picture stands above the words, wherever they begin */
const cut = s => { const x = clamp(s + 1, 0, last + 1), i = Math.min(last, Math.floor(x)), t = x - i; return rooms[i].cut + (rooms[i + 1].cut - rooms[i].cut) * t * t * (3 - 2 * t); };
const size = k => { const W = Math.round(world.clientWidth * k), h = Math.round(world.clientHeight * k); if (canvas.width !== W || canvas.height !== h) { canvas.width = W; canvas.height = h; } };
const fit = () => { const area = world.clientWidth * world.clientHeight; sharp = Math.min(devicePixelRatio || 1, small() ? 3 : 2, Math.sqrt(6.5e6 / area)); scale = Math.min(sharp, 1.6); }; let live = false;
const many = () => slow > 24 ? 5 : 12, wake = () => { pass = 0; if (!raf) raf = requestAnimationFrame(tick); };
function tick(now) {
  raf = 0; const dt = clamp(now - before, 1, 50), gap = now - before; before = now;
  const want = where(scrollY), dir = root.dir === 'rtl' ? -1 : 1, ease = k => 1 - Math.exp(-dt / k), near = (a, b, k, e) => Math.abs(b - a) < e ? b : a + (b - a) * ease(k);
  if (still.matches || snap) { s = still.matches ? Math.round(want) : want; side = dir; mx = my = 0; snap = false; } else { s = near(s, want, 115, 4e-4); side = near(side, dir, 210, 2e-3); mx = near(mx, tx, 260, 3e-3); my = near(my, ty, 260, 3e-3); }
  if (blend) { blend.t = still.matches ? 1 : clamp(blend.t + dt / 900); const e = blend.t; D && D.paint(MOODS[blend.from], MOODS[mood], e * e * (3 - 2 * e)); if (e >= 1) { blend = null; D && D.paint(MOODS[mood]); } }
  if (rise < 1) { rise = clamp(rise + dt / 2300); D.wave = 1 - (1 - rise) ** 2; }
  const rest = s === (still.matches ? Math.round(want) : want) && side === dir && !blend && rise >= 1 && mx === tx && my === ty; if (!rest) pass = 0;
  look(want);
  if (live) { const end = scrollY + H > F, hidden = scrollY > L && !end;
    if (end !== ending) { ending = end; pass = 0; }
    if (!rest && gap < 80) { slow = slow * .9 + gap * .1; if (slow > 27 && scale > .55) { scale *= .8; slow = 16; } }
    // at rest the same picture is drawn a few more times, each a hair apart, and added up: smooth edges, soft shadows. Then the drawing stops
    if (!hidden && (!rest || pass < many())) { const o = { side, px: mx, py: my, cut: end ? foot.cut : cut(s), ...(end ? { day: .2 } : {}), ...(rest ? { hold: pass } : {}) }; size(rest ? sharp : scale); tell2(D.frame(end ? -1 : s, o), end ? -1 : s, end); } else if (rest) pass = 99; }
  if (!rest || live && ++pass < many()) raf = requestAnimationFrame(tick);
}
/* words, bar and header follow the same number */
function look(want) {
  // words leave from the top down as the room moves off, and return only when the next place has come to rest
  const v = d => d < 0 ? clamp(1 + (d + .07) / .13) : clamp(1 - (d - .07) / .27);
  const at = still.matches ? want : s; [hero, ...scenes].forEach((e, k) => { const d = at - (k - 1), x = k ? v(d) : clamp(1 - (d - .05) / .2); if (e.v === x) return; e.v = x; set('--v', x.toFixed(3), e); set('--way', d > 0 ? -1 : 1, e); });
  const y = scrollY, room = scenes[clamp(Math.round(s), 0, last)], here = s < -.5 ? hero : room, long = here.classList.contains('flow'); let i = s < -.5 ? -1 : clamp(Math.round(s), 0, last); steps.forEach((a, k) => { if (!a) return; const p = clamp(s - k + .5); if (a.p !== p) { a.p = p; set('--p', p.toFixed(3), a); } if ((k === i) !== a.hasAttribute('aria-current')) k === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); });
  nav.classList.toggle('away', y > L - H + 30 || s < -.74 && small());
  const paper = y + 40 > L && y + 40 <= F, end = y + 40 > F, k = clamp(Math.round(s) + 1, 0, last + 1), bright = s > last + .45, words = long && !paper && !end;
  head.classList.toggle('solid', paper || words && y + 88 > here.from && y + 40 < here.to); nav.classList.toggle('solid', words && y + H - 84 < here.to);
  const zone = end ? 'end' : paper || bright ? 'paper' : k; if (zone === shown) return; shown = zone;
  const z = zone === 'paper' ? { day: true, c: 'var(--paper)' } : zones[zone === 'end' ? 0 : zone]; set('--ui', z.day ? 'var(--dark)' : 'var(--white)'); set('--zone', z.c); set('--bar-on', z.day ? 'var(--dark)' : 'var(--gold)');
  for (const [n, d, v] of [['--btn', 'dark', 'gold'], ['--on', 'white', 'dark'], ['--hot', 'gold', 'white']]) set(n, `var(--${z.day ? d : v})`, head);
  $('meta[name=theme-color]').content = zone === 'paper' ? MOODS[mood].paper : z.c || '#080b17';
}

/* ---- flights ---- */
let flight = 0; const land = () => { cancelAnimationFrame(flight); flight = 0; root.classList.remove('flying'); world.classList.remove('veil'); };
const fly = (y, done) => { land(); y = clamp(y, 0, root.scrollHeight - H); const y0 = scrollY, d = y - y0; if (still.matches || Math.abs(d) < 4) { scrollTo(0, y); return done && done(); }
  const t0 = performance.now(); root.classList.add('flying');
  // far away: set off, cut behind a veil of the calm colour, arrive. Nobody has to sit through the whole film to reach the form
  if (Math.abs(where(y) - where(y0)) > 1.6) { const g = Math.sign(d) * H; let cut = false; world.classList.add('veil');
    const step = t => { const k = t - t0; if (k < 300) scrollTo(0, y0 + g * .3 * (k / 300) ** 2); else { if (!cut) { cut = snap = true; } const q = clamp((k - 300) / 950); scrollTo(0, y - g * .75 * (1 - q) ** 3); if (k > 360) world.classList.remove('veil'); if (q >= 1) { land(); return done && done(); } } flight = requestAnimationFrame(step); }; flight = requestAnimationFrame(step); return; }
  const T = clamp(650 + Math.abs(d) / H * 720, 750, 3400);
  const step = t => { const k = clamp((t - t0) / T), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; scrollTo(0, y0 + d * e); if (k < 1) flight = requestAnimationFrame(step); else { land(); done && done(); } }; flight = requestAnimationFrame(step); };
const focus = e => e && e.focus({ preventScroll: true }), goTo = (e, then) => { const i = scenes.indexOf(e); fly(i < 0 ? e === hero ? 0 : topOf(e) : place(i), () => { focus(then || $('h2, h1', e)); }); };
/* a scroll that stops between two rooms carries on, the way it was going, to the next one. Any touch of the wheel, screen or keys takes over again.
   Off with reduced motion, and never after a scroll bar, a search in the page or a link */
let idle = 0, until = 0, lastY = scrollY, way = 1, held = false;
const glide = to => { land(); const y0 = scrollY, d = to - y0, T = clamp(420 + Math.abs(d) / H * 980, 450, 3200), t0 = performance.now();
  const step = t => { const k = clamp((t - t0) / T); scrollTo(0, y0 + d * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); flight = k < 1 ? requestAnimationFrame(step) : 0; }; flight = requestAnimationFrame(step); };
const settle = () => { if (flight || held || still.matches || performance.now() > until) return; const y = scrollY;
  for (const i of [-1, ...there]) { const n = there.find(k => k > i), back = range(i), on = n !== undefined ? range(n) : [L, L + 1]; if (y > back[1] + 1 && y < on[0] - 1) return glide(way > 0 ? on[0] + Math.min(30, (on[1] - on[0]) * .2) : i < 0 ? 0 : Math.max(back[0], back[1] - 30)); } };
const rested = () => { clearTimeout(idle); if (!flight) idle = setTimeout(settle, 170); };
for (const t of ['wheel', 'touchstart', 'touchmove', 'keydown']) addEventListener(t, e => { until = performance.now() + (t[0] === 't' ? 4000 : 1200); if (t === 'touchstart') held = true; if (flight && !(t === 'wheel' && Math.abs(e.deltaY) < 3)) land(); }, { passive: true });
for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => { until = performance.now() + 4000; held = e.touches.length > 0; rested(); }, { passive: true });
addEventListener('scroll', () => { const y = scrollY; if (y !== lastY) { way = y > lastY ? 1 : -1; lastY = y; } rested(); }, { passive: true });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const to = document.getElementById(a.hash.slice(1)); if (!to) return; e.preventDefault(); history.pushState(null, '', a.hash); goTo(to); });
// a control reached with the keyboard brings its room to rest first
document.addEventListener('focusin', e => { const r = e.target.closest('.scene, .hero'); if (!r || flight || !e.target.matches(':focus-visible')) return; const i = scenes.indexOf(r), [a, b] = range(i), flow = r.classList.contains('flow'), box = e.target.getBoundingClientRect(); if (flow ? scrollY < a || scrollY > b || box.top < 80 || box.bottom > H - 80 : Math.abs(where(scrollY) - i) > .06) scrollTo(0, flow ? clamp(box.top + scrollY - H / 2, a, b) : place(i)); });

/* ---- a question in the first room: the guide answers, and the city flies to the place it names ---- */
const say = $('#say'), q = $('#q'), ask = $('#ask'), you = document.createElement('p'); you.className = 'you'; let turn = 0;
const row = (text, choices, link) => { { const p = document.createElement('p'), r = document.createElement('div'); p.textContent = text; r.className = 'row'; say.replaceChildren(p, r); } if (link) { const a = document.createElement('a'); a.href = link[1]; a.className = 'link'; a.textContent = link[0]; $('.row', say).append(a); } for (const [w, f] of choices) { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.onclick = f; $('.row', say).append(b); } };
const person = () => [t('gPerson'), () => goTo(light)];
const landOn = (r, text) => { const e = scenes[r.k], c = r.cites.find(x => x.id.endsWith('.lead')) || r.cites[0]; say.textContent = ''; you.replaceChildren(); const a = document.createElement('span'), b = document.createElement('button'), z = document.createElement('small'); a.textContent = X.t('ui.asked', { q: text }); b.type = 'button'; b.className = 'link'; b.textContent = t('askElse'); z.lang = 'en'; z.dir = 'ltr'; z.textContent = `Approved text, revision ${c.rev}, reviewed ${new Date(c.reviewed).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`; you.append(a, ' ', b, z); $('.copy', e).prepend(you); const part = r.act.slice(2); if (part) { const p = $(`.pick [value="${part}"]`, e); if (p && c.id.endsWith('.part')) p.checked = true; } measure(); X.topic(r.act.slice(0, 2), part); goTo(e); };
const put = async (body, text) => { const n = ++turn; row(t('gThinking') + '…', []); const g = await X.getGuide().catch(() => null), r = g && await g.ask(body, { quiet: true, text }); if (n !== turn) return; if (!r) return row(t('gOff'), [person()]);
  await X.more([...(r.line ? [r.line.id] : []), ...r.cites.flatMap(c => c.segs.map(s => s.id))]); if (r.k !== null && r.cites.length && scenes[r.k] && !scenes[r.k].classList.contains('off')) return landOn(r, text);
  const c = r.cites[0], words = [r.line && (X.t(r.line.id) || r.line.text), c && c.segs.map(s => X.t(s.id) || s.text).join(' ')].filter(Boolean).join(' ') || (r.outcome === 'language' ? t('gLang') : t('gOff')); row(words, [...r.choices.slice(0, 4).map(x => [x.label, () => put(x.say ? { text: x.say } : { choice: x.choice }, x.label)]), ...(r.person || r.manual || !r.choices.length ? [person()] : [])], c && [t('gOpen'), c.url]); };
ask.addEventListener('submit', e => { e.preventDefault(); const x = q.value.trim() || q.placeholder; put({ text: x }, x); });
$('.tries').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) put({ choice: b.dataset.i }, b.textContent); });
you.addEventListener('click', e => { if (e.target.closest('button')) fly(0, () => { q.focus({ preventScroll: true }); q.select(); }); });
scenes.forEach((e, i) => e.addEventListener('change', x => X.topic('S' + (i + 1), x.target.value)));
X.on('lang', () => { you.remove(); say.textContent = ''; measure(); wake(); });
X.film = { goTo: k => { if (scenes[k] && !scenes[k].classList.contains('off')) fly(place(k)); }, toForm: () => goTo(light) };

/* ---- start ---- */
measure(); fit(); s = where(scrollY); look();
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { measure(); fit(); wake(); }); still.addEventListener('change', wake);
if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', e => { if (still.matches) return; tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; wake(); }, { passive: true });
document.fonts.ready.then(() => { measure(); wake(); }); new ResizeObserver(() => { measure(); wake(); }).observe($('main'));
const flat = () => { live = false; world.classList.remove('on'); root.classList.add('flat'); measure(); wake(); };
/* the words are on screen first; then the city is built, and the room inside the tower follows on its own */
const begin = async () => { await Promise.all([X.load(X.D.a.plan), X.load(X.D.a.city)]); D = await createCity(canvas); if (!D) return flat(); canvas.addEventListener('webglcontextlost', flat); D.paint(MOODS[mood]); if (!await D.ready) return flat();
  live = true; if (!still.matches && s < -.9 && !document.hidden) { rise = 0; D.wave = 0; } size(scale); D.frame(s, { side, cut: cut(s) }); world.classList.add('on'); wake();
  await Promise.all([X.load(X.D.a.room), X.load(X.D.a.light)]).then(() => D.furnish(makeRoom, LIGHT)).catch(() => 0); wake(); };
requestAnimationFrame(() => setTimeout(() => begin().catch(e => { console.error(e); flat(); })));
window.look = { get s() { return s; }, get resting() { return !raf; }, get live() { return live; }, get slow() { return slow; }, place, goTo: i => goTo(scenes[i]), speak: X.speak, mood: m => { if (m === mood) return; blend = { from: mood, t: 0 }; mood = m; paint(m); wake(); }, get room() { return !!D && D.room; }, get scale() { return scale; } };
}
