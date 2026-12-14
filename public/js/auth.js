const form = document.getElementById('loginForm');
const note = document.getElementById('error');
const showPassword = on => { form.elements.password.type = on ? 'text' : 'password'; };

document.getElementById('show').addEventListener('change', e => showPassword(e.target.checked));
document.getElementById('eye').addEventListener('click', () => {
  const on = form.elements.password.type === 'password';
  showPassword(on);
  document.getElementById('show').checked = on;
});
['forgot', 'help'].forEach(id => {
  document.getElementById(id).addEventListener('click', e => {
    e.preventDefault();
    note.className = 'info';
    note.textContent = 'Makipag-ugnayan sa church administrator para matulungan sa account o password.';
  });
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  const button = form.querySelector('.go');
  button.disabled = true;
  note.className = '';
  note.textContent = 'Signing in...';

  try {
    const email = form.elements.username.value.trim();
    const password = form.elements.password.value;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session || !data.user) throw new Error('Hindi na-save ang login session. Pakisubukan ulit.');

    // Siguraduhing naka-persist na ang session bago lumipat ng page.
    const { data: sessionCheck, error: sessionError } = await sb.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionCheck.session) throw new Error('Walang active session pagkatapos mag-login.');

    window.location.assign(new URL('dashboard.html', window.location.href).href);
  } catch (err) {
    console.error('Login failed:', err);
    note.className = '';
    note.textContent = err.message === 'Invalid login credentials'
      ? 'Mali ang email o password.'
      : (err.message || 'Hindi makapag-login.');
    button.disabled = false;
  }
});

// Kung naka-login na, diretso sa dashboard.
sb.auth.getSession().then(({ data }) => {
  if (data?.session) window.location.replace('dashboard.html');
});
