# Logistics CRM

[![CI](https://github.com/Navneetsingh-26/Logistics-CRM/actions/workflows/ci.yml/badge.svg)](https://github.com/Navneetsingh-26/Logistics-CRM/actions/workflows/ci.yml)

**[Open the live app](https://logistics-crm-two.vercel.app)** · [Live test report](docs/live-test-report.md) · [Test runs](https://github.com/Navneetsingh-26/Logistics-CRM/actions)

A web app for a small transport company. It follows the whole job: lead, quote, shipment, delivery, invoice.
It costs nothing to run on free plans, and it is built to be read and tested.

**Built with:** Next.js, TypeScript, Tailwind, Supabase (Postgres, login, file storage), Playwright, GitHub Actions, Vercel.

The live app needs a login, which is not shared here. To try it with demo users, [run it on your computer](#1-run-it-on-your-computer).

## Test results

| What | Result |
|---|---|
| Automatic tests (Playwright) | 138 passed: 106 API, 30 browser, 2 for setup and cleanup. They run on every push |
| Checks on the live site, 16 December 2026 | 76 passed, as visitor, admin, staff and driver. See the [report](docs/live-test-report.md) |
| Found and fixed | No warning for an early pickup, an unclear duplicate message, and a login page that blamed the password when the server setup was wrong |

## What it does

| Area | Features |
|---|---|
| Sales | Leads with follow-up dates, pipeline board, quotes, one click from accepted quote to shipment |
| Shipments | Tracking numbers, status steps with history, driver and vehicle, documents, expenses and profit |
| Money | GST invoices (CGST + SGST or IGST) with PDF, paid, unpaid and overdue, rate calculator |
| Public | Tracking page without login. It shows no customer, price, driver or notes |
| Drivers | Phone page with their own trips, status buttons and proof of delivery upload |
| Office | Dashboard, reports, reminders for licence, insurance, permit and PUC, CSV and Excel import and export |
| Login | Forgot password: a reset link by email, then a new password. Other devices are logged out |
| App | Works on phones and can be installed (PWA) |

### Who can do what

| Role | Access |
|---|---|
| Admin | Everything, also delete, users, rates and company settings |
| Staff | See, add and edit everything in the office. Cannot delete records (only documents they uploaded) |
| Driver | Only their own trips, without prices |
| Pending | Nothing. Every new login starts here until an admin gives it a role |

## 1. Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer, and about 2 GB of free disk space. The Supabase command line tool is installed by `npm install`.

You do **not** need Docker on a Mac with Apple silicon or on Linux. If Docker is running, Supabase uses it. If not, it uses its own "native" mode, which Supabase still calls experimental. On Windows or an Intel Mac, install [Docker Desktop](https://www.docker.com/products/docker-desktop/) first.

Run these one by one inside this folder:

```bash
npm install
```
```bash
npm run db:start
```
```bash
npm run db:reset
```
```bash
npm run env:local
```
```bash
npm run dev
```

Open http://localhost:3000 and log in with a demo user. The password for all three is `Demo@12345`.

| Email | Role |
|---|---|
| admin@example.com | Admin |
| staff@example.com | Staff |
| driver@example.com | Driver |

Good to know:

- `npm run db:reset` **deletes all local data** and loads the demo data again.
- `npm run db:stop` stops the database. Your data stays.
- In native mode every **git branch has its own local database**. After you switch branch, run `db:start`, `db:reset` and `env:local` again.
- If you move or rename this folder, do the same. `npx supabase stack prune` removes the databases of folders that no longer exist.
- If `npm install` says `EACCES` about `~/.npm`, an old `sudo npm` left files owned by root. Fix it once with `sudo chown -R $(id -u):$(id -g) ~/.npm`.

## 2. Run the tests

Install the test browser once:

```bash
npx playwright install chromium
```

| Command | What it does |
|---|---|
| `npm test` | Builds the app, then runs all API and UI tests |
| `npm run test:api` | API tests only |
| `npm run test:ui` | Browser tests only |
| `npm run test:smoke` | Only the most important tests (`@smoke`) |
| `npm run test:report` | Opens the HTML report of the last run |
| `npm run typecheck` / `npm run lint` | Code checks |

The tests start their own copy of the app on ports 3100 and 3101, so `npm run dev` can stay open.
They create their own users and data, and remove them at the end. They refuse to run against an online database.

Local Supabase does not send real emails. It keeps them in a local inbox (Mailpit), and the password reset tests read the link from there. To see the emails yourself, open the `MAILPIT_URL` that `npx supabase status` shows.

```
tests/
  global.setup.ts      creates one test user for each role and saves the logins
  global.teardown.ts   removes them
  support/             fixtures, test data factory, safety check
  pages/               page objects
  api/                 API tests: CRUD, validation, 401 and 403, row-level security, tracking leaks
  ui/                  browser tests, also the full flow from lead to paid invoice
```

Ideas worth showing in an interview:

- **Fixtures** (`tests/support/fixtures.ts`): `adminApi`, `staffApi`, `driverApi` and `guestApi` are ready-made clients for each role.
- **Test data factory** (`tests/support/data.ts`): every test uses its own random prefix, so tests run in parallel and clean up after themselves.
- **Two locks are tested**: once through the API, and once directly against Supabase, like an attacker would.

## 3. How the code is organised

```
supabase/migrations/   database tables and rules, one file for each phase
supabase/seed.sql      demo data, for your computer only
src/lib/schemas.ts     validation rules, shared by the forms and the API
src/lib/http.ts        login check, role check and error answers for every API route
src/lib/crud.ts        list, create, read, edit and delete for every table
src/app/api/           REST endpoints
src/app/(office)/      office pages
src/app/driver/        driver page
src/app/track/         public tracking page
```

Follow one request to learn how it works: `RecordForm.tsx` (form) calls `api/customers/route.ts`, which uses `crud.ts` (check and save), and Postgres applies the rules in `migrations/`.

### API

Every address starts with `/api`. Send JSON. Log in with the browser cookie, or send `Authorization: Bearer <access token>`.

| Address | Methods |
|---|---|
| `/customers` `/drivers` `/vehicles` `/leads` `/quotes` `/shipments` `/invoices` `/expenses` | `GET` list (`q`, `page`, `pageSize` and filters), `POST` create |
| the same plus `/:id` | `GET`, `PATCH`, `DELETE` (admin) |
| `/shipments/:id/status`, `/quotes/:id/status` | `POST { "status": "..." }` |
| `/shipments/:id/history` | `GET` |
| `/shipments/:id/documents`, `/documents/:id/file`, `/documents/:id` | `GET` and `POST` (file), `GET`, `DELETE` |
| `/quotes/:id/convert` | `POST`, makes the shipment |
| `/invoices/:id/pdf`, `/invoices/:id/payment` | `GET`, `POST { "paid_on": "2026-04-30" }` or `null` |
| `/rates`, `/rates/:type`, `/rates/calculate` | `GET`, `PATCH` (admin), `POST` |
| `/dashboard`, `/reminders`, `/reports?from=&to=` | `GET` |
| `/export/:table?format=csv` or `xlsx`, `/import/:table` | `GET`, `POST` (file) |
| `/users`, `/users/:id`, `/settings/company` | admin only (staff can read the settings) |
| `/driver/trips`, `/driver/trips/:id/status`, `/driver/trips/:id/proof` | driver only |
| `/track/:number` | `GET`, no login |
| `/auth/login`, `/auth/logout`, `/auth/me` | `POST`, `POST`, `GET` |

| Code | Meaning |
|---|---|
| 200, 201, 204 | Fine, created, deleted |
| 400 | The JSON is broken |
| 401 / 403 | Not logged in / not allowed |
| 404 | Not found |
| 409 | Not possible now, for example a duplicate or a skipped status |
| 413 / 415 | File too large / wrong file type |
| 422 | Wrong values. `error.fields` explains each field |

### Security

- Row-level security is on for every table. A stranger with the public key can only call the tracking function.
- The browser never talks to Supabase and never gets a key. The app does not use the secret (service-role) key at all. Only the tests do, and only locally.
- The login cookie cannot be read by JavaScript, and other websites cannot use it.
- Tracking numbers have 12 random characters, so they cannot be guessed.

## 4. Put it online for free

Do these steps yourself, because they need your accounts. **Never paste keys into chat, code or GitHub issues.**

### Supabase (database)

1. Create an account and a project at https://supabase.com. Choose the region nearest to you, for example Mumbai. Keep the database password safe.
2. Connect this folder and create the tables. The project ref is in the project's address.

   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
   ```bash
   npx supabase db push --remote
   ```

   `link` may change `supabase/supabase.lock`, which can stop your local database from starting. Undo it with `git restore supabase/supabase.lock`.

   Never add `--include-seed`. The demo passwords are public.
3. In **Authentication**, switch off public sign-ups.
4. In **Authentication, Users**, add your own user with a strong password.
5. In the **SQL Editor**, make yourself the first admin:

   ```sql
   insert into public.profiles (id, email, role)
   select id, email, 'admin' from auth.users
   where email = 'YOUR_EMAIL'
   on conflict (id) do update set role = 'admin'
   returning email, role;
   ```

   You should see one row. No row means that the user from step 4 does not exist yet. If you delete and add the user again, run this again.

6. Later, add other people in Authentication, and give them a role on the **Users** page of the app.
7. **Forgot password** needs two settings in **Authentication**:
   - **URL Configuration**: set *Site URL* to your Vercel address, for example `https://your-app.vercel.app`. Under *Redirect URLs*, add `https://your-app.vercel.app/auth/confirm`. Without this, the email link opens the wrong page.
   - **Emails, SMTP Settings**: Supabase's built-in email is only for trying things out. It sends **at most 2 emails an hour**, and **only to members of your Supabase team**. For real users, add the SMTP details of an email service (many have a free plan). Then the limit is 30 an hour, and you can change it under *Rate Limits*.
   - Optional, once SMTP is set up: in **Emails, Templates, Reset password**, paste the text of `supabase/templates/recovery.html`. With it, the link works on any device. With Supabase's own template, the link works only in the browser where the person asked for it. Both kinds work with this app.

### GitHub (code and CI)

1. Create an empty repository on GitHub and push this folder to it. Use a **public** repository if you want step 3 for free.
2. Every pull request and every push to `main` now runs `.github/workflows/ci.yml`: typecheck, lint, build, then all tests against a fresh Supabase inside the runner. It needs no secrets. The HTML report is under the run, in **Artifacts**.
3. Make the checks required: **Settings, Branches, Add branch protection rule**. Branch name `main`. Tick *Require a pull request before merging* and *Require status checks to pass before merging*, then choose **checks**. The name appears after the first CI run. On the free GitHub plan this works for public repositories only.

### Vercel (website and CD)

1. Create an account at https://vercel.com with your GitHub login and import the repository. The Next.js settings are found automatically.
2. Add two environment variables from your Supabase project (Settings, API Keys): `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Do **not** add the secret key.
   Choose **Production** only. Otherwise every pull request preview would use your live data.
   If you add or change them later, **redeploy**. Old deployments keep the old values.
3. In the Vercel project settings, set the function region to the one nearest to your Supabase region, then redeploy. This makes pages faster.
4. From now on, each push to `main` is deployed. Vercel does not wait for the tests by itself. Make the checks required (GitHub step 3) and use pull requests, so that only tested code goes live. Vercel's [Deployment Checks](https://vercel.com/docs/deployment-checks) can also hold a release until the GitHub checks pass.

### If something does not work

| You see | Reason |
|---|---|
| "Internal Server Error" on every page | `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing in Vercel, or the URL does not start with `https://`. Fix it and redeploy |
| "Login is not working right now" | The key or the URL is wrong, or Supabase is paused |
| "Wrong email or password" | Use the password from Supabase **Authentication, Users**. The demo logins work only on your computer |
| "An admin has not given you a role yet" | Run the SQL in Supabase step 5, or ask an admin |
| A new customer is not in the online database | You added it on `localhost`, which has its own database |
| The reset email never arrives | Built-in email sends 2 an hour, and only to your Supabase team. Set up SMTP (Supabase step 7). Also look in spam |
| The reset link opens the home page or says it expired | Add the `/auth/confirm` address in *Redirect URLs* (Supabase step 7). Links work once and expire after 1 hour. With Supabase's own template, open the link in the same browser where you asked for it |

When you change the database later, add a new file in `supabase/migrations/` and run `npx supabase db push --remote` before you merge.

## 5. Limits of the free plans

Checked in December 2026. Plans change, so look again before you depend on them.

- **Supabase:** a free project is **paused after about one week without use**. Open the dashboard to start it again. 2 projects, 500 MB database, 1 GB files, 50,000 monthly users. Free projects have no automatic backups, so export your data regularly.
- **Vercel:** the free Hobby plan is for **personal, non-commercial use only**. Learning and a portfolio are fine. A real business needs the Pro plan or another host. Requests are limited to 4.5 MB, so uploads here are limited to 4 MB.
- **Supabase email:** without your own SMTP, 2 emails an hour, only to your team, and on new free projects the email texts cannot be changed.
- **GitHub Actions:** free for public repositories. Private repositories get a limited free amount each month.

## 6. Good to know

- **Ask an accountant before you use the invoices for real.** The GST rates (0, 5, 12, 18%), SAC 9965 and the choice of IGST or CGST + SGST are simple defaults. There is no reverse charge, credit note or e-invoice. The GSTIN is checked for its shape, not its check digit.
- Deleting an invoice leaves a gap in the numbers.
- Invoice PDFs use a built-in font with Latin letters only. Other letters, for example Hindi, appear as `?`.
- Revenue counts on the day of delivery, before GST.
- **Email alerts are off.** To use them, set `EMAIL_WEBHOOK_URL` (and `EMAIL_WEBHOOK_SECRET`). After each status change the app sends a small JSON message with the tracking number, status and customer email to that address. The service behind it must write and send the email.
- Not included, because they cost money or need other accounts: WhatsApp alerts, online payments, live GPS and AI features.
