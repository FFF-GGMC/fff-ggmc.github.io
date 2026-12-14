// ===== ADVANCED ATTENDANCE (hiwalay ang Services at Youth) =====
const GROUP = { attendance: 'service', youth: 'event' };
const STATUS = ['Present', 'Late', 'Absent', 'Excused'];
const picked = {};
const baseShowModule = showModule;
showModule = name => GROUP[name] ? showAttendance(name) : baseShowModule(name);

async function showAttendance(name) {
  const mod = modules[name], key = GROUP[name], services = key === 'service';
  const list = (await api(name))
    .map(r => ({ ...r, name: String(r.name || ''), date: String(r.date || ''), status: r.status || 'Present', [key]: r[key] || (services ? 'Sunday Service' : '') }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const today = new Date().toLocaleDateString('en-CA');
  const p = picked[name] ||= { year: today.slice(0, 4), month: today.slice(5, 7), day: '',
    group: '', date: today, mark: services ? 'Sunday Service' : '' };
  const refresh = () => showAttendance(name);
  const came = r => r.status === 'Present' || r.status === 'Late';
  const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  const row = (...items) => { const d = el('div', '', { className: 'row' }); d.append(...items); return d; };
  const numbers = n => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));
  const select = (prop, label, options) => {
    const s = el('select', '', { onchange: () => { p[prop] = s.value; if (prop !== 'day') p.day = ''; refresh(); } });
    if (label) s.append(el('option', label, { value: '' }));
    s.append(...options.map(o => el('option', o)));
    s.value = p[prop];
    return s;
  };

  // ----- Filters: taon, buwan, araw, service/event -----
  const groups = services ? mod.fields.find(f => f[0] === key)[4]
    : [...new Set(list.map(r => r[key]))].filter(Boolean);
  const years = [...new Set([today.slice(0, 4), ...list.map(r => r.date.slice(0, 4))])].sort();
  const shown = list.filter(r => (!p.year || r.date.slice(0, 4) === p.year) &&
    (!p.month || r.date.slice(5, 7) === p.month) && (!p.day || r.date.slice(8) === p.day) &&
    (!p.group || r[key] === p.group));
  const filters = row(select('year', 'All years', years), select('month', 'All months', numbers(12)),
    select('day', 'All days', numbers(31)), select('group', services ? 'All services' : 'All events', groups));

  // ----- Summary -----
  const cards = el('div', '', { className: 'stats' });
  [['Attended', shown.filter(came).length], ...STATUS.map(s => [s, shown.filter(r => r.status === s).length]),
   ['New attendees', shown.filter(r => came(r) && r.type === 'New Attendee').length]].forEach(([label, n]) => {
    const card = el('div');
    card.append(el('b', n), el('span', label));
    cards.append(card);
  });

  // ----- Calendar (kailangan ng taon at buwan) -----
  const calendar = el('div', '', { className: 'cal' });
  if (p.year && p.month) {
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => calendar.append(el('b', d)));
    for (let i = new Date(p.year, p.month - 1, 1).getDay(); i > 0; i--) calendar.append(el('span'));
    numbers(new Date(p.year, p.month, 0).getDate()).forEach(day => {
      const full = `${p.year}-${p.month}-${day}`;
      const n = list.filter(r => r.date === full && came(r) && (!p.group || r[key] === p.group)).length;
      calendar.append(el('button', n ? `${+day} (${n})` : String(+day), { className: p.day === day ? 'on' : '',
        onclick: () => { p.day = p.day === day ? '' : day; p.date = full; refresh(); } }));
    });
  }

  // ----- Quick Mark -----
  const members = list.filter((r, i) => list.findIndex(x => same(x.name, r.name)) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
  const find = m => list.find(r => same(r.name, m.name) && r.date === p.date && same(r[key], p.mark));
  const save = (m, status) => {
    const old = find(m);
    const body = old ? { ...old, status } : { ...m, date: p.date, [key]: p.mark, status, type: 'Regular Attendee' };
    return api(old ? `${name}/${old.id}` : name, old ? 'PUT' : 'POST', body);
  };
  const ready = () => p.mark && p.date ? true : (toast('Ilagay muna ang event at date'), false);
  const dateBox = el('input', '', { type: 'date', value: p.date, onchange: () => { p.date = dateBox.value; refresh(); } });
  const eventBox = services ? select('mark', '', groups)
    : el('input', '', { placeholder: 'Event name', value: p.mark, onchange: () => { p.mark = eventBox.value.trim(); refresh(); } });
  const people = el('div');
  members.forEach(m => {
    const current = find(m)?.status;
    people.append(row(el('span', m.name), ...STATUS.map(s => el('button', s, {
      className: current === s ? 'on' : '',
      onclick: async () => { if (ready()) { await save(m, s); refresh(); } } }))));
  });
  const markAll = el('button', 'Mark all present', { onclick: async () => {
    if (!ready() || !confirm('I-mark na present ang lahat ng wala pang status?')) return;
    for (const m of members) if (!find(m)) await save(m, 'Present');
    refresh();
  } });

  // ----- Member history at follow-up -----
  const summary = members.filter(m => shown.some(r => same(r.name, m.name))).map(m => {
    const mine = shown.filter(r => same(r.name, m.name));
    const attended = mine.filter(came).length;
    const absent = mine.filter(r => r.status === 'Absent').length;
    const last = list.filter(r => same(r.name, m.name)).slice(0, 3);
    return { name: m.name, attended, absent,
      rate: attended + absent ? Math.round(attended / (attended + absent) * 100) + '%' : '—',
      follow: last.length === 3 && last.every(r => r.status === 'Absent') ? '⚠ Follow up' : '' };
  });

  // ----- Records -----
  const holder = el('div');
  const edit = item => {
    const form = buildForm(mod.fields, item, async data => {
      await api(item.id ? `${name}/${item.id}` : name, item.id ? 'PUT' : 'POST', data);
      refresh();
    });
    form.append(el('button', 'Cancel', { type: 'button', onclick: () => form.remove() }));
    holder.replaceChildren(form);
    form.scrollIntoView();
  };
  const records = buildTable(mod.fields, shown, (cell, item) => cell.append(
    el('button', 'Edit', { onclick: () => edit(item) }),
    el('button', 'Delete', { onclick: async () => {
      if (!confirm('Burahin ang record na ito?')) return;
      await api(`${name}/${item.id}`, 'DELETE');
      refresh();
    } })));

  $('main').replaceChildren(el('h2', mod.title), filters, cards, calendar,
    el('h2', 'Quick Mark'), row(eventBox, dateBox, markAll,
      el('button', 'Add new person', { onclick: () => edit({ date: p.date, [key]: p.mark }) })),
    holder, people,
    el('h2', 'Member History'), buildTable([['name','Name'], ['attended','Attended'],
      ['absent','Absent'], ['rate','Attendance %'], ['follow','Follow-up']], summary),
    el('h2', 'Records'), row(
      el('button', 'Export CSV', { onclick: () => downloadCSV(name, mod.fields, shown) }),
      el('button', 'Print', { onclick: () => print() })), records);
}