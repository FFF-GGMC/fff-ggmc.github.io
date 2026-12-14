// ===== ABOUT US PAGE =====
const put = (parent, ...kids) => { parent.append(...kids.filter(Boolean)); return parent; };
const tag = (name, cls, text = '') => make(name, text, { className: cls });
const photo = (src, alt) => make('img', '', { src, alt, loading: 'lazy' });

// ----- Morning o Youth section -----
function service(a, p, label) {
  const g = k => a[p + k] || '';
  const title = g('title') || label;
  const part = tag('section', 'service ' + (p === 'y' ? 'youth' : 'morning'));
  put(part, make('h2', title));
  if (g('image')) put(part, put(make('figure'), photo(g('image'), g('caption') || title),
    g('caption') && make('figcaption', g('caption'))));
  put(part, g('desc') && tag('p', 'lead', g('desc')));
  const facts = tag('div', 'facts');
  [['📍', 'address'], ['📅', 'schedule'], ['🕘', 'time'], ['ℹ️', 'info']].forEach(([icon, k]) =>
    g(k) && put(facts, make('p', `${icon} ${g(k)}`)));
  put(part, facts.children.length && facts);
  if (g('verse')) put(part, put(make('blockquote'), make('p', `“${g('verse').replace(/^[\s"“”‘’']+|[\s"“”]+$/g, '')}”`),
    g('ref') && make('cite', g('ref')), g('message') && make('p', g('message'))));
  const cards = tag('div', 'three');
  [['Mission', 'mission'], ['Vision', 'vision'], ['Core Values', 'values']].forEach(([name, k]) => {
    if (!g(k)) return;
    const card = put(make('article'), make('h3', name));
    if (k === 'values') {
      const list = make('ul');
      g(k).split('\n').filter(Boolean).forEach(line => list.append(make('li', line)));
      card.append(list);
    } else card.append(make('p', g(k)));
    cards.append(card);
  });
  return put(part, cards.children.length && cards);
}

// ----- Cards na may heading (stats, ministries, leaders) -----
function tiles(title, items, build, cls = '') {
  if (!items.length) return null;
  return put(tag('section', 'extra'), make('h2', title), put(tag('div', 'tiles ' + cls), ...items.map(build)));
}

// ----- Gallery na may filter at viewer -----
function gallery(items) {
  const photos = items.flatMap(g => (g.images || []).map(id => ({ id, category: g.category, text: g.caption })));
  if (!photos.length) return null;
  const grid = tag('div', 'tiles');
  const pick = make('select');
  pick.append(make('option', 'All'), ...[...new Set(photos.map(p => p.category))].map(c => make('option', c)));
  const draw = () => {
    const list = photos.filter(p => pick.value === 'All' || p.category === pick.value);
    grid.replaceChildren(...list.map((p, i) => {
      const button = tag('button', 'photo');
      button.append(photo(p.id, p.text));
      button.onclick = () => { album = list.map(x => x.id); caption = p.text; showPhoto(i); $('box').showModal(); };
      return button;
    }));
  };
  pick.onchange = draw;
  draw();
  return put(tag('section', 'extra'), make('h2', 'Gallery'), pick, grid);
}

// ----- Buong About page -----
function drawAbout() {
  const a = data.about || {};
  const stats = [1, 2, 3, 4].filter(n => a['sl' + n]);
  $('aboutBox').replaceChildren(...[
    make('h1', 'About Us'),
    tag('p', 'lead', a.intro || 'Welcome to Grace Garden Mission Church.'),
    service(a, 'm', 'Morning Services'),
    tag('hr', 'divider'),
    service(a, 'y', 'Youth Services'),
    tiles('Our Church', stats, n => put(make('article'), make('b', a['sv' + n] || ''), make('span', a['sl' + n])), 'stats'),
    tiles('Ministries', data.ministries || [], m => put(make('article'),
      m.image && photo(m.image, m.name), make('h3', m.name), make('p', m.description),
      m.activities && make('p', `Activities: ${m.activities}`), m.schedule && make('small', `📅 ${m.schedule}`))),
    tiles('Leadership', data.leaders || [], l => put(make('article'),
      l.image && photo(l.image, l.name), make('h3', l.name), make('small', l.position), make('p', l.bio)), 'leaders'),
    gallery(data.gallery || []),
    (data.faq || []).length && put(tag('section', 'extra'), make('h2', 'Frequently Asked Questions'),
      ...data.faq.map(f => put(make('details'), make('summary', f.question), make('p', f.answer))))
  ].filter(Boolean));
}
