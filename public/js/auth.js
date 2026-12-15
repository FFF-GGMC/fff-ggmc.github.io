const form = document.getElementById('loginForm');
const note = document.getElementById('error');
const showPassword = on => { form.elements.password.type = on ? 'text' : 'password'; };

document.getElementById('show').addEventListener('change', e => showPassword(e.target.checked));
document.getElementById('eye').addEventListener('click', () => {
  const on = form.elements.password.type === 'password';
  showPassword(on);
  document.getElementById('show').checked = on;
});
document.getElementById('help').addEventListener('click', e => {
  e.preventDefault();
  note.className = 'info';
  note.textContent = 'Makipag-ugnayan sa church administrator para matulungan sa account o password.';
});

// ===== FORGOT PASSWORD =====
// Ang form ay ginagawa dito sa JS, kaya hindi na kailangang galawin ang login.html.
const forgotForm = document.createElement('form');
forgotForm.id = 'forgotForm';
forgotForm.className = 'login-form';
forgotForm.hidden = true;
forgotForm.innerHTML = `
  <p class="forgot-intro">Ilagay ang email ng account mo. Padadalhan ka namin ng link para gumawa ng bagong password.</p>
  <label>Email Address
    <span class="field"><input name="email" type="email" placeholder="Enter your email" autocomplete="email" required></span>
  </label>
  <button class="go" type="submit">Send Reset Link</button>
  <p id="forgotMsg" class="form-msg" role="alert" aria-live="polite"></p>
  <p class="note"><a href="#" id="backLogin">← Bumalik sa Login</a></p>`;
form.insertAdjacentElement('afterend', forgotForm);

const forgotMsg = document.getElementById('forgotMsg');
const showForgot = on => {
  form.hidden = on;
  forgotForm.hidden = !on;
  forgotMsg.textContent = '';
  if (on) forgotForm.elements.email.value = form.elements.username.value.trim();
};
document.getElementById('forgot').addEventListener('click', e => { e.preventDefault(); showForgot(true); });
document.getElementById('backLogin').addEventListener('click', e => { e.preventDefault(); showForgot(false); });

forgotForm.addEventListener('submit', async e => {
  e.preventDefault();
  const button = forgotForm.querySelector('.go');
  const email = forgotForm.elements.email.value.trim();
  button.disabled = true;
  forgotMsg.className = 'form-msg';
  forgotMsg.textContent = 'Nagpapadala...';
  try {
    const redirectTo = new URL('reset-password.html', window.location.href).href;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    forgotMsg.className = 'form-msg info';
    forgotMsg.textContent = 'Naipadala na! Tingnan ang inbox (at spam folder) ng email mo para sa reset link.';
  } catch (err) {
    console.error('Reset email failed:', err);
    forgotMsg.className = 'form-msg';
    forgotMsg.textContent = /rate limit/i.test(err.message || '')
      ? 'Masyadong maraming request. Maghintay sandali bago subukan ulit.'
      : (err.message || 'Hindi maipadala ang reset link.');
  } finally {
    button.disabled = false;
  }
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