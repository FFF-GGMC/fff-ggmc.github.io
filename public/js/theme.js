// ===== DASHBOARD THEME: icons, summary cards =====
if (localStorage.theme === 'dark') document.body.classList.add('dark');
$('theme').addEventListener('click', () =>
  localStorage.theme = document.body.classList.contains('dark') ? 'dark' : 'light');

// ----- Icons sa sidebar -----
const ICONS = [['dashboard','🏠'], ['inbox','📬'], ['ministr','🕊'], ['leader','👥'], ['gallery','🖼'], ['faq','❓'],
  ['youth','🧑'], ['event','🎉'], ['logs','📜'], ['activit','🏆'], ['about','ℹ️'],
  ['attend','📅'], ['master','🗺'], ['thanks','🙏'], ['pledge','🤝'], ['additional','💝'],
  ['profile','👤'], ['logout','↩']];
const iconFor = text => (ICONS.find(([word]) => text.toLowerCase().includes(word)) || ['', '•'])[1];

new MutationObserver(() => {
  const buttons = [...$('nav').querySelectorAll('button')];
  buttons.filter(b => !b.dataset.i).forEach(b => {
    b.dataset.i = 1;
    const name = b.textContent === 'Latest Church Topic' ? 'Dashboard' : b.textContent;
    b.textContent = `${iconFor(name)}  ${name}`;
  });
  if (buttons.length && !$('nav').querySelector('.on')) buttons[0].classList.add('on');
}).observe($('nav'), { childList: true });

$('nav').addEventListener('click', e => {
  const clicked = e.target.closest('button');
  if (clicked) $('nav').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === clicked));
});

// ----- Icons ng stat cards, kulay ng buttons, at summary cards -----
const STAT_ICONS = [['Registered','👤'], ['Total attendees','👥'], ['New','⭐'], ['Regular','📅'], ['Upcoming','📆'],
  ['Thanksgiving','💚'], ['CORE','🎁'], ['Officers','🛡'], ['TOTAL','💰'], ['Additional','➕']];
const BUTTONS = [['Add new', '＋', 'primary'], ['Edit', '✎', 'edit'], ['Delete', '🗑', 'danger'],
  ['Export', '⭳', 'soft'], ['Print', '🖶', 'soft']];

function decorate() {
  const main = $('main'), title = main.querySelector(':scope > h2');

  main.querySelectorAll('.stats:not(.sumbar) > div:not([data-i])').forEach(card => {
    card.dataset.i = 1;
    const hit = STAT_ICONS.find(([word]) => card.textContent.includes(word));
    if (hit) card.prepend(el('i', hit[1]));
  });

  main.querySelectorAll('button:not([data-i])').forEach(b => {
    const rule = BUTTONS.find(([text]) => b.textContent.startsWith(text));
    if (!rule) return;
    b.dataset.i = 1;
    b.classList.add(rule[2]);
    b.textContent = `${rule[1]} ${b.textContent}`;
  });

  // Summary cards sa ibang pages: bilang ng records, total amount, at pinakabagong buwan/petsa
  const table = main.querySelector('table');
  if (!title || !table || main.querySelector(':scope > .stats:not(.sumbar)')) return;
  const head = [...table.rows[0].cells].map(c => c.textContent);
  const body = [...table.rows].slice(1);
  const column = pattern => head.findIndex(h => pattern.test(h));
  const cells = i => body.map(r => r.cells[i]?.textContent.trim());
  const cards = [['Total Records', String(body.length)]];
  const money = column(/amount|budget/i);
  if (money >= 0) cards.push(['Total Amount', '₱' + cells(money).reduce((t, v) => t + (parseFloat(v.replace(/[^\d.]/g, '')) || 0), 0)
    .toLocaleString('en-PH', { minimumFractionDigits: 2 })]);
  const when = column(/month|date/i);
  const latest = when >= 0 && cells(when).filter(v => /^\d{4}-\d{2}/.test(v)).sort().pop();
  if (latest) cards.push([`Latest ${/month/i.test(head[when]) ? 'Month' : 'Date'}`, latest]);

  let bar = main.querySelector(':scope > .sumbar');
  if (!bar) { bar = el('div', '', { className: 'stats sumbar' }); title.after(bar); }
  const key = JSON.stringify(cards);
  if (bar.dataset.v === key) return;
  bar.dataset.v = key;
  bar.replaceChildren(...cards.map(([label, value]) => {
    const card = el('div');
    card.append(el('b', value), el('span', label));
    return card;
  }));
}
new MutationObserver(decorate).observe($('main'), { childList: true, subtree: true });