// Local sanity checks for the static GitHub Pages build.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
let errors = 0;
function fail(message) { errors++; console.error('ERROR:', message); }
for (const file of fs.readdirSync(path.join(pub, 'js')).filter(x => x.endsWith('.js'))) {
  try { execFileSync(process.execPath, ['--check', path.join(pub, 'js', file)], { stdio: 'pipe' }); }
  catch (e) { fail(`JavaScript syntax: ${file}\n${e.stderr || e.message}`); }
}
for (const file of fs.readdirSync(pub).filter(x => x.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(pub, file), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="((?!https?:|#|mailto:|tel:|data:)[^"]+)"/g)) {
    const ref = match[1].split(/[?#]/)[0];
    if (!ref || ref.startsWith('//')) continue;
    const target = path.join(pub, ref);
    if (!fs.existsSync(target)) fail(`${file} references missing file: ${ref}`);
  }
}
for (const required of ['index.html','login.html','dashboard.html','js/config.js','js/supabase.js','js/landing.js','css/home.css','css/landing.css']) {
  if (!fs.existsSync(path.join(pub, required))) fail(`Missing required file: public/${required}`);
}
const config = fs.readFileSync(path.join(pub, 'js/config.js'), 'utf8');
if (/YOUR-PROJECT-REF|YOUR_SUPABASE_PUBLISHABLE_KEY/.test(config)) console.warn('SETUP REQUIRED: add your Supabase URL and Publishable Key in public/js/config.js.');
console.log(errors ? `${errors} error(s) found.` : 'Static project checks passed. Supabase credentials still need to be configured by the owner.');
process.exit(errors ? 1 : 0);
