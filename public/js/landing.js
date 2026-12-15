// ===== HELPERS =====
const $ = id => document.getElementById(id);
const make = (tag, text = '', props = {}) =>
  Object.assign(document.createElement(tag), { textContent: text, ...props });
const fill = (parent, items) => parent.replaceChildren(...items);
const lines = text => String(text || '').split('\n').map(x => x.trim()).filter(Boolean);
const values = form => Object.fromEntries(new FormData(form));
const nice = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-US',
  { month: 'long', day: 'numeric', year: 'numeric' }) : '';
let data = { sermons: [], activities: [], events: [], gallery: [], about: {}, info: {} };
let limit = 9, listY = 0, current = '', album = [], at = 0, caption = '', topic = 'All', faves = [];
try { faves = JSON.parse(localStorage.faves || '[]'); } catch {}
history.scrollRestoration = 'manual';

function toast(text) {
  $('toast').textContent = text;
  setTimeout(() => $('toast').textContent = '', 3000);
}

// ===== DARK MODE =====
const root = document.documentElement;
if (localStorage.theme ? localStorage.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)
  root.classList.add('dark');
const paintTheme = () => {
  const dark = root.classList.contains('dark');
  $('theme').textContent = dark ? '☀' : '☾';
  $('theme').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  $('theme').title = dark ? 'Light mode' : 'Dark mode';
};
$('theme').onclick = () => {
  root.classList.toggle('dark');
  try { localStorage.theme = root.classList.contains('dark') ? 'dark' : 'light'; } catch {}
  paintTheme();
};
paintTheme();

// ===== SHORTCUTS: Ctrl K at scroll buttons =====
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('search').focus(); }
});
document.addEventListener('click', e => {
  const id = e.target.closest('[data-scroll]')?.dataset.scroll;
  if (!id) return;
  const go = () => $(id).scrollIntoView({ behavior: 'smooth' });
  if (current === 'home') go(); else { location.hash = '#/'; setTimeout(go, 150); }
});

// ===== ROUTER =====
function route() {
  if (history.state?.depth === undefined)
    history.replaceState({ depth: current ? Number(sessionStorage.depth || 0) + 1 : 0 }, '');
  sessionStorage.depth = history.state.depth;
  if (current && !$('sermons').hidden) listY = scrollY;
  const [page = '', id] = location.hash.replace('#/', '').split('/');
  current = page || 'home';
  const sermon = id ? data.sermons.find(s => Number(s.id) === Number(id)) : data.sermons[0];
  const single = current === 'sermons' && !!id;
  const home = current === 'home';
  const known = home || ['activities', 'about'].includes(current) ||
    (current === 'sermons' && (!id || sermon));

  $('hero').hidden = !(home || (single && sermon));
  $('home').hidden = !home;
  $('heroVerse').hidden = !(home && data.about.mverse);
  $('notes').hidden = !single;
  $('sermons').hidden = !(current === 'sermons' && !id);
  $('activities').hidden = current !== 'activities';
  $('about').hidden = current !== 'about';
  $('missing').hidden = !!known;
  $('goBack').hidden = home;
  $('goBack').textContent = single ? '← Back to Sermons' : '← Back';
  document.querySelectorAll('#menu a, .tabs a').forEach(a =>
    a.classList.toggle('on', a.getAttribute('href') === '#/' + (home ? '' : current)));

  if (!$('hero').hidden) showSermon(sermon);
  loadLesson($('hero').hidden || home ? null : sermon);
  if (!$('sermons').hidden) drawList();
  scrollTo(0, $('sermons').hidden ? 0 : listY);
}
$('goBack').onclick = () => {
  if (history.state.depth > 0) history.back();
  else location.hash = location.hash.startsWith('#/sermons/') ? '#/sermons' : '#/';
};

// ===== HERO =====
function showSermon(s) {
  const home = current === 'home';
  $('hero').style.backgroundImage = s?.image
    ? `linear-gradient(90deg,#0d1b3ee6,#0d1b3e99), url("${s.image}")` : '';
  $('eyebrow').textContent = home ? 'LATEST SERMON' : 'SERMON';
  $('title').textContent = s?.title || 'Welcome home';
  $('speaker').textContent = s?.speaker || 'Grace Garden Mission Church';
  $('detail').textContent = s ? `${s.verse} · ${nice(s.date)}` : 'Watch for our latest sermon';
  $('avatar').textContent = (s?.speaker || 'Grace Garden')
    .replace(/^(br|sis|ptr|pastor|rev)\.?\s+/i, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  $('watch').hidden = !s?.video;
  if (s?.video) $('watch').href = s.video;
  $('readNotes').hidden = !home || !s;
  $('notes').textContent = s?.description || '';
}

// ===== SERMONS PAGE =====
function drawList() {
  const q = $('search').value.toLowerCase();
  const found = data.sermons.filter(s =>
    `${s.title} ${s.speaker} ${s.verse}`.toLowerCase().includes(q) &&
    (!$('who').value || s.speaker === $('who').value) &&
    String(s.date || '').startsWith($('when').value));
  if ($('sort').value === 'old') found.reverse();
  fill($('list'), found.slice(0, limit).map(s => {
    const card = make('a', '', { href: `#/sermons/${s.id}`, className: 'card' });
    if (s.image) card.append(make('img', '', { src: s.image, alt: s.title }));
    card.append(make('h3', s.title), make('p', `${s.speaker} | ${s.verse} | ${s.date}`));
    return card;
  }));
  if (!found.length) $('list').textContent = 'Walang nahanap na sermon.';
  $('load').hidden = found.length <= limit;
}
$('search').oninput = () => {
  if (location.hash !== '#/sermons') location.hash = '#/sermons';
  else drawList();
};
$('who').onchange = $('when').onchange = $('sort').onchange = drawList;
$('load').onclick = () => { limit += 9; drawList(); };

// ===== HOME: LESSON CARD =====
function drawLesson() {
  const s = data.sermons[0];
  $('lessonCard').hidden = !s;
  if (!s) return;
  $('lnum').textContent = (s.verse.match(/\d+:\d+(?:-\d+)?$/) || [''])[0];
  $('lref').textContent = s.verse;
  $('ltitle').textContent = s.title;
  $('ltext').textContent = s.description;
  $('lnotes').textContent = s.announcement || 'Wala pang karagdagang notes.';
  fill($('ltake'), lines(s.takeaways).map(t => make('li', t)));
  fill($('lask'), lines(s.questions).map(t => make('li', t)));
  $('lextra').hidden = !s.takeaways && !s.questions;
  $('ldl').hidden = !s.hasLesson;
  $('lview').hidden = !s.hasLesson;
  if (s.hasLesson) $('ldl').href = s.lesson || '#';
  $('lview').href = `#/sermons/${s.id}`;
}
$('ltabs').onclick = e => {
  const tab = e.target.closest('button');
  if (!tab) return;
  document.querySelectorAll('#ltabs button').forEach(b => b.classList.toggle('on', b === tab));
  $('tab-sum').hidden = tab.dataset.tab !== 'sum';
  $('tab-notes').hidden = tab.dataset.tab !== 'notes';
};

// ===== HOME: LATEST MESSAGES =====
const ARTS = ['linear-gradient(135deg,#1e3d7a,#3a5fa6)', 'linear-gradient(135deg,#8c6b1f,#c9a24a)',
  'linear-gradient(135deg,#0f1d40,#4f6296)'];
function drawMessages() {
  const topics = ['All', ...new Set(data.sermons.map(s => s.topic).filter(Boolean))];
  fill($('topics'), topics.map(t => make('button', t,
    { className: t === topic ? 'on' : '', onclick: () => { topic = t; drawMessages(); } })));
  const list = data.sermons.filter(s => topic === 'All' || s.topic === topic).slice(0, 3);
  fill($('msgs'), list.map((s, i) => {
    const card = make('a', '', { href: `#/sermons/${s.id}`, className: 'msg' });
    const art = make('div', '', { className: 'art' });
    art.style.background = s.image ? `url("${s.image}") center/cover` : ARTS[i % 3];
    const heart = make('button', faves.includes(s.id) ? '♥' : '♡', { className: 'heart', title: 'Save',
      onclick: e => {
        e.preventDefault();
        faves = faves.includes(s.id) ? faves.filter(x => x !== s.id) : [...faves, s.id];
        localStorage.faves = JSON.stringify(faves);
        drawMessages();
      } });
    art.append(make('span', '▶', { className: 'play' }), heart);
    const body = make('div', '', { className: 'mbody' });
    body.append(make('h3', s.title), make('p', `${s.speaker} · ${s.verse}`), make('small', nice(s.date)));
    card.append(art, body);
    return card;
  }));
  if (!list.length) $('msgs').textContent = 'Wala pang sermon.';
}

// ===== HOME: LIFE VERSE AT EVENTS =====
function drawDaily() {
  const a = data.about;
  $('votd').hidden = !a.mverse;
  $('vtext').textContent = a.mverse || '';
  $('vref').textContent = a.mref || '';
  $('hv').textContent = a.mverse || '';
  $('hr').textContent = a.mref || '';
  const text = `“${a.mverse}” ${a.mref || ''}`.trim();
  $('vshare').onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Life Verse', text, url: location.href });
      else { await navigator.clipboard.writeText(text); toast('Nakopya ang verse'); }
    } catch {}
  };
  $('vcopy').onclick = () => navigator.clipboard.writeText(location.href).then(() => toast('Nakopya ang link'));

  fill($('events'), data.events.slice(0, 4).map(ev => {
    const d = new Date(ev.date + 'T00:00');
    const when = make('div', '', { className: 'when' });
    when.append(make('b', String(d.getDate())), make('small', d.toLocaleString('en-US', { month: 'short' }).toUpperCase()));
    const info = make('div');
    info.append(make('b', ev.title), make('small', [ev.time, ev.place].filter(Boolean).join(' · ')));
    const row = make('div', '', { className: 'event' });
    row.append(when, info, make('button', 'RSVP', { className: 'ghost2', onclick: () => openRsvp(ev) }));
    return row;
  }));
  if (!data.events.length) $('events').textContent = 'Wala pang nakatakdang event.';
}

// ===== HOME: MOMENTS =====
function drawMoments() {
  const sources = [...data.gallery.map(g => ({ ids: g.images, label: g.category, text: g.caption })),
    ...data.activities.map(a => ({ ids: a.images, label: a.category, text: a.title }))];
  const pics = sources.flatMap(g => (g.ids || []).map(id => ({ id, label: g.label, text: g.text }))).slice(0, 5);
  $('moments').hidden = !pics.length;
  fill($('mosaic'), pics.map((p, i) => {
    const tile = make('button', '', { className: 'tile t' + i, onclick: () => {
      album = pics.map(x => x.id); caption = p.text; showPhoto(i); $('box').showModal();
    } });
    tile.append(make('img', '', { src: p.id, alt: p.text, loading: 'lazy' }), make('span', p.label));
    return tile;
  }));
}

// ===== HOME: SCHEDULE =====
function drawVisit() {
  const a = data.about;
  const items = [['m', 'Sunday Worship'], ['y', 'Youth Services']]
    .map(([p, fallback]) => [a[p + 'title'] || fallback, [a[p + 'schedule'], a[p + 'time']].filter(Boolean).join(' · ')])
    .filter(r => r[1]);
  fill($('sched'), items.map(([name, time]) => {
    const row = make('div', '', { className: 'srow' });
    row.append(make('b', name), make('span', time));
    return row;
  }));
  if (!items.length) $('sched').textContent = 'Iaanunsyo ang schedule.';
  $('place').textContent = '📍 ' + data.info.address;
  $('directions').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(data.info.address);
  $('fAddress').textContent = data.info.address;
}

// ===== FORMS: RSVP, PRAYER, SUBSCRIBE =====
async function sendInbox(body) {
  try { await window.churchApi('inbox', 'POST', body); return true; }
  catch (error) { toast(error.message || 'May error sa pagpapadala.'); return false; }
}
let rsvpFor = null;
function openRsvp(ev) {
  rsvpFor = ev;
  $('rsvpTitle').textContent = `RSVP: ${ev.title}`;
  $('rsvp').showModal();
}
$('rsvpClose').onclick = () => $('rsvp').close();
$('rsvpForm').onsubmit = async e => {
  e.preventDefault();
  if (await sendInbox({ kind: 'rsvp', ...values(e.target), event: rsvpFor.title, date: rsvpFor.date })) {
    $('rsvp').close(); e.target.reset(); toast('Salamat! Natanggap na ang RSVP mo.');
  }
};
$('prayer').onsubmit = async e => {
  e.preventDefault();
  if (await sendInbox({ kind: 'prayer', ...values(e.target) })) {
    e.target.reset(); toast('Natanggap namin ang prayer request mo. Ipagdarasal ka namin.');
  }
};
$('subscribe').onsubmit = async e => {
  e.preventDefault();
  if (await sendInbox({ kind: 'subscribe', ...values(e.target) })) { e.target.reset(); toast('Salamat sa pag-subscribe!'); }
};

// ===== ACTIVITIES AT ACHIEVEMENTS (hiwalay) =====
function drawActivities() {
  const kindOf = a => a.category === 'Achievements' ? 'Achievements' : 'Activities';
  const items = [];
  ['Activities', 'Achievements'].forEach(kind => {
    if (!['All', kind].includes($('kind').value)) return;
    const list = data.activities.filter(a => kindOf(a) === kind && String(a.date || '').startsWith($('month').value));
    const heading = make('h2', kind);
    heading.style.gridColumn = '1 / -1';
    items.push(heading);
    if (!list.length) items.push(make('p', 'Wala pang laman.'));
    list.forEach(a => {
      const card = make('article', '', { className: 'card' });
      const text = [a.title, a.date, a.description, a.achievement].filter(Boolean).join(' | ');
      (a.images || []).forEach((id, i) => {
        const button = make('button', '', { className: i ? 'small-photo' : 'cover' });
        button.append(make('img', '', { src: id, alt: a.title, loading: 'lazy' }));
        button.onclick = () => { album = a.images; caption = text; showPhoto(i); $('box').showModal(); };
        card.append(button);
      });
      card.append(make('h3', a.title), make('small', a.date), make('p', a.description), make('p', a.achievement));
      items.push(card);
    });
  });
  fill($('cards'), items);
}
function showPhoto(i) {
  at = (i + album.length) % album.length;
  $('big').src = album[at];
  $('caption').textContent = caption;
}
$('older').onclick = () => showPhoto(at - 1);
$('newer').onclick = () => showPhoto(at + 1);
$('close').onclick = () => $('box').close();
$('kind').onchange = $('month').onchange = drawActivities;

// ===== LESSON VIEWER (single sermon page) =====
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
let pdf, lessonId, slide = 1, job = 0;

async function loadLesson(s) {
  const id = s?.hasLesson ? s.id : null;
  $('lesson').hidden = !id;
  if (id === lessonId) return;
  lessonId = id; pdf = null; job++;
  $('page').replaceChildren();
  $('count').textContent = 'Loading...';
  if (!id) return;
  try {
    const lib = await import(PDFJS + 'pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    const sermon = data.sermons.find(item => item.id === id);
    if (!sermon?.lesson) throw new Error('Walang PDF lesson URL.');
    const doc = await lib.getDocument(sermon.lesson).promise;
    if (id !== lessonId) return;
    pdf = doc; slide = 1; showSlide();
  } catch { $('count').textContent = 'Hindi ma-load ang lesson'; }
}
async function showSlide() {
  const mine = ++job;
  const page = await pdf.getPage(slide);
  const viewport = page.getViewport({ scale: 1920 / page.getViewport({ scale: 1 }).width });
  const canvas = make('canvas', '', { width: viewport.width, height: viewport.height });
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  if (mine !== job) return;
  $('page').replaceChildren(canvas);
  $('count').textContent = `${slide} / ${pdf.numPages}`;
}
function turn(step) {
  if (!pdf) return;
  slide = Math.min(pdf.numPages, Math.max(1, slide + step));
  showSlide();
}
$('back').onclick = () => turn(-1);
$('forward').onclick = () => turn(1);
$('full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if ($('viewer').requestFullscreen) $('viewer').requestFullscreen();
  else { const sermon = data.sermons.find(item => item.id === lessonId); if (sermon?.lesson) window.open(sermon.lesson, '_blank', 'noopener'); }
};

// ===== START =====
$('year').textContent = new Date().getFullYear();
window.churchApi('home').then(result => {
  data = result;
  fill($('who'), [make('option', 'All speakers', { value: '' }),
    ...[...new Set(data.sermons.map(s => s.speaker))].map(n => make('option', n))]);
  drawAbout();
  drawActivities();
  drawLesson();
  drawMessages();
  drawDaily();
  drawMoments();
  drawVisit();
  route();
  addEventListener('hashchange', route);
}).catch(error => {
  console.error('Supabase homepage load failed:', error);
  toast('Hindi ma-load ang church content. I-check ang Supabase setup at RLS policies.');
  $('title').textContent = 'Welcome home';
  $('speaker').textContent = 'Grace Garden Mission Church';
  $('detail').textContent = 'Welcome to our church website';
  $('year').textContent = new Date().getFullYear();
});