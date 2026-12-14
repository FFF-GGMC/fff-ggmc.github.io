# Grace Garden Mission Church — GitHub Pages + Supabase

This package combines the supplied Render-style homepage design with the supplied Supabase-backed login/admin project. It is prepared for static GitHub Pages hosting. The website's public content, inbox forms, login, admin records, and media use Supabase; GitHub Pages does not run the Node/Express backend.

## 1) Configure Supabase

1. Open `public/js/config.js`.
2. Set `url` to your Supabase Project URL.
3. Set `publishableKey` to the Supabase Publishable Key (or legacy anon key).
4. Never put a Supabase Secret/service_role key in browser JavaScript or this public repository.
5. In Supabase SQL Editor, review `supabase/schema.sql` against your existing project before running it. It creates/updates the tables and RLS policies expected by this website. Back up existing data first; do not blindly overwrite policies in a production project.
6. Create the admin user in Supabase Authentication. Then, in Table Editor → `profiles`, set only the intended account's `role` to `admin`.

## 2) Run local checks

Requires Node.js 20+:

```bash
npm run check
npm run dev
```

The local preview server is for static preview only. Supabase still needs valid credentials and the SQL schema/policies.

## 3) Deploy to GitHub Pages

1. Push the contents of this project folder to the repository's `main` branch.
2. In GitHub repository Settings → Pages, set Source to **GitHub Actions**.
3. Open Actions and wait for `Deploy Grace Garden Mission Church to GitHub Pages` to finish successfully.
4. Project URL: `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPOSITORY-NAME/`.

The workflow publishes only `public/`. Backend source, local database files, and development scripts are not deployed.

## Important limitations

- A static GitHub Pages site cannot run Express routes, SQLite, server sessions, or private server secrets. This build uses the Supabase browser client and RLS instead.
- The public homepage can load only records permitted by the `church_records` RLS policies and marked published where applicable.
- The browser-side Supabase Publishable Key is expected to be public. Security must be enforced by RLS policies.
- The package can pass local syntax/file checks, but a live Supabase connection cannot be verified until you enter your own project URL/key and apply/verify the schema in your Supabase project.
