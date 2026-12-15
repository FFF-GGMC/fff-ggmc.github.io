// ===== HELPERS =====
const $ = id => document.getElementById(id);
let me, modules;

function el(tag, text = '', props = {}) {
  const node = Object.assign(document.createElement(tag), props);
  node.textContent = text;
  return node;
}
function toast(message) {
  $('toast').textContent = message;
  setTimeout(() => $('toast').textContent = '', 3000);
}
async function api(url, method = 'GET', body) {
  try { return await window.churchApi(url, method, body); }
  catch (err) {
    console.error(`Church API ${method} ${url} failed:`, err);
    toast(err.message || 'May error');
    throw err;
  }
}
function shrink(pic) {
  const scale = Math.min(1, 1000 / Math.max(pic.width, pic.height));
  const canvas = el('canvas', '', { width: pic.width * scale, height: pic.height * scale });
  canvas.getContext('2d').drawImage(pic, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

// ===== ISANG PICTURE =====
function imageField(key, label, value = '') {
  const wrap = el('label', label);
  const data = el('input', '', { type: 'hidden', name: key, value });
  const preview = el('img', '', { src: value ? photoUrl(value) : '', className: 'thumb', hidden: !value });
  const file = el('input', '', { type: 'file', accept: 'image/*' });
  file.onchange = async () => {
    if (!file.files[0]) return;
    data.value = shrink(await createImageBitmap(file.files[0])); preview.src = data.value;
    preview.hidden = false;
  };
  wrap.append(file, data, preview);
  return wrap;
}

// ===== MARAMING PICTURES =====
function imagesField(key, label, value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { parsed = []; }
  }
  let list = Array.isArray(parsed) ? [...parsed] : [];
  const wrap = el('div', label);
  const data = el('input', '', { type: 'hidden', name: key });
  const grid = el('div');
  const file = el('input', '', { type: 'file', accept: 'image/*', multiple: true });
  const draw = () => {
    data.value = JSON.stringify(list);
    grid.replaceChildren(...list.map(id => {
      const box = el('span');
      box.append(el('img', '', { src: photoUrl(id), className: 'thumb' }),
        el('button', 'Remove', { type: 'button', onclick: () => { list = list.filter(i => i !== id); draw(); } }));
      return box;
    }));
  };
  file.onchange = async () => {
    const form = file.closest('form');
    form.inert = true; // bawal muna mag-Save habang nag-a-upload
    toast('Uploading...');
    try {
      for (const picked of file.files) {
        const small = shrink(await createImageBitmap(picked));
        list.push((await api('photo', 'POST', { data: small })).id);
        draw();
      }
    } finally { form.inert = false; file.value = ''; }
  };
  draw();
  wrap.append(file, data, grid);
  return wrap;
}

// ===== PDF LESSON =====
function pdfField(key, label, value = '') {
  const wrap = el('label', label);
  const data = el('input', '', { type: 'hidden', name: key, value });
  const file = el('input', '', { type: 'file', accept: 'application/pdf' });
  file.onchange = () => {
    const picked = file.files[0];
    if (!picked) return;
    if (picked.size > 8000000) { file.value = ''; return toast('Hanggang 8 MB lang'); }
    const reader = new FileReader();
    reader.onload = () => { data.value = reader.result; toast('PDF ready, pindutin ang Save'); };
    reader.readAsDataURL(picked);
  };
  wrap.append(file, data, el('small', value ? 'May naka-upload nang PDF' : ''));
  return wrap;
}

// ===== FORM BUILDER =====
function buildForm(fields, values, onSave) {
  const form = el('form', '', { className: 'panel' });
  for (const [key, label, type, required, opt] of fields) {
    if (type === 'images') { form.append(imagesField(key, label, values[key])); continue; }
    if (type === 'pdf') { form.append(pdfField(key, label, values[key])); continue; }
    if (type === 'image') { form.append(imageField(key, label, values[key])); continue; }
    const wrap = el('label', label);
    const input = document.createElement(['select','textarea'].includes(type) ? type : 'input');
    if (input.tagName === 'INPUT') input.type = type === 'check' ? 'checkbox' : type;
    if (type === 'select') opt.forEach(o => input.append(el('option', o)));
    if (type === 'number') {
      input.step = 'any';
      if (Array.isArray(opt)) { input.min = opt[0]; input.max = opt[1]; }
    }
    if (type === 'check') { input.checked = !!values[key]; wrap.className = 'inline'; }
    else { input.value = values[key] ?? input.value; input.required = !!required; }
    input.name = key;
    wrap.append(' ', input);
    form.append(wrap);
  }
  form.append(el('button', 'Save'));
  form.onsubmit = async e => {
    e.preventDefault();
    const data = {};
    for (const [key, , type] of fields) {
      const value = form.elements[key];
      if (type === 'check') data[key] = value.checked;
      else if (type === 'images') {
        try { data[key] = JSON.parse(value.value || '[]'); }
        catch { data[key] = []; }
      } else if (type === 'number') data[key] = value.value === '' ? '' : Number(value.value);
      else data[key] = type === 'password' ? value.value : value.value.trim();
    }
    const saveButton = form.querySelector('button[type="submit"], button:not([type])');
    if (saveButton) saveButton.disabled = true;
    try {
      await onSave(data);
      toast('Saved');
    } catch (err) {
      toast(err.message || 'Hindi na-save. Pakisubukan ulit.');
    } finally {
      if (saveButton) saveButton.disabled = false;
    }
  };
  return form;
}

// ===== TABLE AT CSV =====
function buildTable(columns, list, actions) {
  const table = el('table');
  const head = table.insertRow();
  columns.forEach(c => head.append(el('th', c[1])));
  if (actions) head.append(el('th', 'Actions'));
  list.forEach(item => {
    const row = table.insertRow();
    columns.forEach(([key]) => {
      const v = item[key];
      const cell = row.insertCell();
      if (Array.isArray(v)) cell.textContent = `${v.length} picture(s)`;
      else if (String(v).startsWith('data:application/pdf') || (columns.find(c=>c[0]===key)?.[2]==='pdf' && v))
        cell.append(el('a', '📄 Open lesson', { href: v.startsWith('data:') || v.startsWith('http') ? v : photoUrl(v), target: '_blank' }));
      else if (String(v).startsWith('data:image/'))
        cell.append(el('img', '', { src: v, className: 'thumb' }));
      else cell.textContent = v === true ? '✔' : v === false ? '—' : v ?? '';
    });
    if (actions) actions(row.insertCell(), item);
  });
  const box = el('div', '', { className: 'scroll' });
  box.append(table);
  return box;
}
function downloadCSV(name, columns, list) {
  const text = columns.filter(c => !['image','images','pdf'].includes(c[2]));
  const safe = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [text.map(c => safe(c[1])), ...list.map(r => text.map(c => safe(r[c[0]])))];
  el('a', '', {
    href: URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')])), download: name + '.csv'
  }).click();
}

// ===== MODULE PAGE =====
async function showModule(name) {
  const mod = modules[name];
  if (!mod) {
    $('main').replaceChildren(el('h2', 'Module not found'));
    return;
  }
  const admin = me.role === 'admin';
  let list;
  try { list = await api(name); }
  catch (err) {
    $('main').replaceChildren(el('h2', mod.title), el('p', `Hindi ma-load ang records: ${err.message}`));
    return;
  }
  const main = $('main');
  main.replaceChildren(el('h2', mod.title));

  if (admin && name === 'sermons') {
    const cards = el('div', '', { className: 'stats' });
    for (const [label, value] of Object.entries(await api('stats'))) {
      const card = el('div');
      card.append(el('b', value), el('span', label));
      cards.append(card);
    }
    main.prepend(cards);
  }

  const edit = (item = {}) => {
    const form = buildForm(mod.fields, item, async data => {
      await api(item.id ? `${name}/${item.id}` : name, item.id ? 'PUT' : 'POST', data);
      showModule(name);
    });
    form.append(el('button', 'Cancel', { type: 'button', onclick: () => form.remove() }));
    main.querySelector('form')?.remove();
    main.querySelector('h2').after(form);
    form.scrollIntoView();
  };

  const search = el('input', '', { placeholder: 'Search name, date, month, status...' });
  const results = el('div');
  const draw = () => {
    const q = search.value.toLowerCase();
    const shown = list.filter(r => Object.values(r)
      .filter(v => !String(v).startsWith('data:')).join(' ').toLowerCase().includes(q));
    results.replaceChildren(buildTable(mod.fields.slice(0, mod.cols || 99), shown, admin && ((cell, item) => {
      cell.append(
        el('button', 'Edit', { onclick: () => edit(item) }),
        el('button', 'Delete', { onclick: async () => {
          if (!confirm('Burahin ang record na ito?')) return;
          await api(`${name}/${item.id}`, 'DELETE');
          showModule(name);
        } }));
    })));
    if (!shown.length) results.append(el('p', 'Wala pang record.'));
  };
  search.oninput = draw;

  if (admin) main.append(
    el('button', 'Add new', { onclick: () => edit() }),
    el('button', 'Export CSV', { onclick: () => downloadCSV(name, mod.fields, list) }),
    el('button', 'Print', { onclick: () => print() }));
  main.append(search, results);
  draw();
}

// ===== PROFILE AT ACCOUNTS =====
function showProfile() {
  $('main').replaceChildren(el('h2', 'Change password'), buildForm(
    [['current','Current Password','password',1], ['next','New Password','password',1]],
    {}, d => api('password', 'POST', d)));
  if (me.role !== 'admin') return;
  $('main').append(el('h2', 'Create account'), el('p', 'Para gumawa ng account: Supabase Dashboard → Authentication → Users → Add user. Pagkatapos, sa SQL Editor, itakda ang role sa profiles table. Huwag maglagay ng service_role key sa website.'));
}

// ===== ACTIVITY LOGS =====
async function showLogs() {
  const columns = [['created','Date/Time'], ['username','User'], ['action','Action'],
                   ['module','Module'], ['record_id','Record ID']];
  $('main').replaceChildren(el('h2', 'Activity Logs'), buildTable(columns, await api('logs')));
}

// ===== LOGOUT =====
async function logout() {
  if (!confirm('Gusto mo bang mag-logout?')) return;
  await api('logout', 'POST', {});
  location.replace('login.html');
}

// ===== START =====
$('theme').onclick = () => document.body.classList.toggle('dark');

(async () => {
  try {
    ({ user: me, modules } = await api('me'));
  } catch (err) {
    // Walang active session: bumalik sa login page nang walang error screen.
    // Nananatili ang authentication check para hindi mabuksan ang dashboard
    // nang walang valid na account/session.
    console.info('Dashboard access requires an active login session.');
    location.replace('login.html');
    return;
  }
  $('who').textContent = `${me.username} (${me.role})`;
  const add = (label, onclick) => $('nav').append(el('button', label, { onclick }));
  Object.entries(modules).forEach(([key, m]) => add(m.title, () => showModule(key)));
  add('User Profile', showProfile);
  if (me.role === 'admin') add('Activity Logs', showLogs);
  add('Logout', logout);
  showModule('sermons');
})();