/* Colour moods. Each one is a day in four moments: night, first light, sunrise, morning. The page reads the same numbers.
   zen, hor, fog: sky   sun   calm: the quiet side behind the words   night: how many lights are on */
const MOODS = {
  gold: { fa: 'غروب طلایی', gold: '#ffbe5c', steel: '#c9d4e2', lamp: '#ffc27a', stone: '#3a3f4a', sand: '#dcb886', paper: '#fbf6ec', ink: '#141726', chip: ['#4a2f5c', '#e08a55', '#ffbe5c'],
    day: [
      { zen: '#213f86', hor: '#5b5f93', fog: '#33406e', sun: '#ff9a4a', calm: '#070b16', sunK: .55, skyK: .78, sunY: .02, night: 1, mist: .0011, exp: 1.16, rays: .1 },
      { zen: '#14244f', hor: '#e08a55', fog: '#80586a', sun: '#ff9248', calm: '#080b17', sunK: 2.2, skyK: .62, sunY: .035, night: .85, mist: .0019, exp: 1.05, rays: .32 },
      { zen: '#27508f', hor: '#ffb574', fog: '#c78f78', sun: '#ffac5e', calm: '#0b1020', sunK: 2.6, skyK: .7, sunY: .10, night: .5, mist: .0015, exp: .98, rays: .22 },
      { zen: '#2f7fd0', hor: '#cfe0e6', fog: '#dccdb4', sun: '#ffd49a', calm: '#f7ecda', sunK: 3.1, skyK: .85, sunY: .36, night: 0, mist: .0006, exp: .84, rays: .04 }] },
  emerald: { fa: 'زمرد', gold: '#ffcb82', steel: '#bfe3d6', lamp: '#ffd092', stone: '#2c423f', sand: '#d8c090', paper: '#f5f4e6', ink: '#04211d', chip: ['#04302b', '#1f7a6d', '#ffcb82'],
    day: [
      { zen: '#03201f', hor: '#0e4d47', fog: '#0a332f', sun: '#f2c879', calm: '#02110f', sunK: .25, skyK: .6, sunY: .015, night: 1, mist: .0013, exp: 1.18, rays: .1 },
      { zen: '#053f3d', hor: '#4f9a80', fog: '#256355', sun: '#ffc873', calm: '#031512', sunK: 2.0, skyK: .62, sunY: .035, night: .85, mist: .0018, exp: 1.05, rays: .3 },
      { zen: '#0a5f5c', hor: '#8cc3a0', fog: '#5c947d', sun: '#ffd68c', calm: '#052019', sunK: 2.4, skyK: .7, sunY: .10, night: .5, mist: .0014, exp: .98, rays: .2 },
      { zen: '#128a8a', hor: '#c4ead9', fog: '#cfdcbf', sun: '#ffe3b0', calm: '#f0f0dd', sunK: 3.0, skyK: .85, sunY: .36, night: 0, mist: .0006, exp: .84, rays: .04 }] },
  marble: { fa: 'مرمر روشن', gold: '#f4ad3e', steel: '#e6edf4', lamp: '#ffce8f', stone: '#8d97a3', sand: '#ead2aa', paper: '#fffdf8', ink: '#0f2036', chip: ['#5aa6de', '#f4ead8', '#f4ad3e'], hours: [500, 560, 610, 660, 720, 780, 840, 930, 940],
    day: [
      { zen: '#3d8fd8', hor: '#f3e3cd', fog: '#ecdcc6', sun: '#ffe2b4', calm: '#fbf6ee', sunK: 2.4, skyK: .8, sunY: .62, night: .12, mist: .0007, exp: .8, rays: .02, beam: 2.4 },
      { zen: '#3a8ad6', hor: '#e4e8e6', fog: '#e6dccb', sun: '#ffe9c6', calm: '#fbf7f0', sunK: 2.6, skyK: .85, sunY: .66, night: .05, mist: .0006, exp: .8, rays: .02, beam: 2.4 },
      { zen: '#2f82d4', hor: '#d6e6ec', fog: '#e2dccf', sun: '#fff0d4', calm: '#faf7f1', sunK: 2.8, skyK: .88, sunY: .70, night: 0, mist: .0006, exp: .8, rays: .02, beam: 2.4 },
      { zen: '#2a7ccf', hor: '#cfe2ea', fog: '#dfdacd', sun: '#fff0d4', calm: '#fbf8f2', sunK: 2.8, skyK: .88, sunY: .74, night: 0, mist: .0006, exp: .8, rays: .02, beam: 2.4 }] },
  platinum: { fa: 'پلاتین شب', gold: '#e3e8f2', lit: '#8fb0ff', steel: '#8fb0ff', lamp: '#ffe3bd', stone: '#343a46', sand: '#b9bcc6', paper: '#f3f4f8', ink: '#0b1020', chip: ['#05070f', '#2b3a66', '#e3e8f2'], hours: [1270, 1350, 1470, 1590, 1690, 1745, 1788, 1990, 2010],
    day: [
      { zen: '#050915', hor: '#1a2545', fog: '#0e1630', sun: '#9ab4ff', calm: '#04060d', sunK: .3, skyK: .6, sunY: .02, night: 1, mist: .0012, exp: 1.2, rays: .08 },
      { zen: '#080f26', hor: '#33466f', fog: '#1d2a4c', sun: '#a9bfff', calm: '#04060d', sunK: .8, skyK: .62, sunY: .05, night: 1, mist: .0014, exp: 1.15, rays: .12 },
      { zen: '#0f1c42', hor: '#6d7fb0', fog: '#3f4e7a', sun: '#c3d1ff', calm: '#060914', sunK: 1.3, skyK: .66, sunY: .10, night: .8, mist: .0013, exp: 1.08, rays: .14 },
      { zen: '#5f86c4', hor: '#dfe6f0', fog: '#cfd5e2', sun: '#fff1e2', calm: '#eef0f6', sunK: 2.4, skyK: .85, sunY: .34, night: .1, mist: .0007, exp: .86, rays: .04 }] }
};
/* what time it is at each place on the page: -1 the finished tower, 0..6 the services, 7 out in the light. Numbers run from night (0) to morning (1) */
const DAY = [.50, 0, .05, .15, .34, .47, .64, .93, 1];
/* the calm colour behind the words at place s, 0..1 per channel */
const calmAt = (m, s) => { const x = Math.min(8, Math.max(0, s + 1)), i = Math.min(7, Math.floor(x)), t = x - i, d = (DAY[i] + (DAY[i + 1] - DAY[i]) * t * t * (3 - 2 * t)) * (m.day.length - 1), k = Math.min(m.day.length - 2, Math.floor(d)), lin = h => [1, 3, 5].map(j => (parseInt(h.slice(j, j + 2), 16) / 255) ** 2.2), a = lin(m.day[k].calm), b = lin(m.day[k + 1].calm); return a.map((v, j) => (v + (b[j] - v) * (d - k)) ** (1 / 2.2)); };
