# Student Feedback System

A web app for collecting student feedback and running quizzes, with separate portals for students and faculty. It runs entirely on Cloudflare's free/cheap edge infrastructure — no traditional server to manage.

> **Current status:** Working in local development. Registration, login (with email OTP), and email delivery have all been tested and confirmed working end-to-end. Not yet deployed to a live production URL — see [Deploying to Production](#deploying-to-production).

---

## For Non-Developers — What This Actually Is

Think of this app as three separate pieces that talk to each other:

| Piece | Plain-English job | Where it lives |
|---|---|---|
| **The website itself** (React frontend) | What students and faculty actually see and click on | Cloudflare Pages |
| **The API** (backend) | Handles logins, saves feedback, checks passwords — the "brain" | Cloudflare Workers |
| **The database** (Neon) | Stores every student, faculty member, feedback response, and quiz | Neon (a Postgres database host) |
| **Email sending** | Sends the one-time login codes (OTP) to people's inboxes | Sent through a real Gmail account, via Google's own mail servers |

Nobody needs to rent or maintain a physical server. Cloudflare and Neon both have generous free tiers, and the whole thing scales automatically if more people start using it.

**What works today:** an account can be registered, a person can log in with a 2-step email code, and that email genuinely arrives from a real Gmail inbox.

**What's not built yet:**
- There's no page where faculty can sign themselves up — someone has to create faculty accounts directly (a developer runs one command). This was a deliberate choice, not an oversight.
- The site isn't live on the internet yet — it currently only runs on a developer's own laptop for testing. Getting it live is a short, well-documented process (see below).

If you're coordinating this project without writing code yourself, the main things to track are: **has it been deployed live yet**, and **has a real faculty account been created for actual use**. Everything else in this document is for whoever is doing the technical work.

---

## For Developers — Architecture

```
Browser
  │
  ├── your-domain.com          → Cloudflare Pages   (React / Vite static build)
  │
  └── api.your-domain.com      → Cloudflare Workers  (Hono API)
                                      │
                                      ├── Neon Postgres  (HTTP driver — no TCP)
                                      └── Gmail SMTP     (via worker-mailer, real TCP socket API)
```

Cloudflare Workers is a V8 isolate sandbox, not Node.js — no filesystem, no raw TCP/TLS sockets in the traditional sense. That shapes every technology choice here:

- **Hono** instead of Express — a router built natively for Workers
- **`@neondatabase/serverless`** instead of `pg` — talks to Postgres over HTTPS, not a raw TCP connection
- **`worker-mailer`** instead of `nodemailer` — speaks real SMTP to Gmail using Workers' native outbound TCP socket API (`cloudflare:sockets`, restricted to ports 587/465 — port 25 is blocked platform-wide)

Controller logic itself was left untouched from the original Express-style code (`req.body`, `req.params`, `res.status().json()`) — a thin adapter (`utils/honoAdapter.js`) lets it run under Hono without a rewrite.

---

## Features

**Student Portal**
- Registration (class / semester / division), with faculty approval workflow
- Bulk registration (spreadsheet import)
- OTP-based login (email code, 2-step: credentials → OTP verify)
- Profile update, password change
- Feedback form submission per semester/subject, view own submission status
- Quiz participation and results
- In-app notifications (unread count, mark as read)

**Faculty Portal**
- Registration — **API-only, no self-signup page** (see [Known Gaps](#known-gaps))
- OTP-based login (same 2-step flow)
- Profile update
- Create / update / delete feedback forms; view responses by semester
- Create / update / delete quizzes; view results
- Student engagement tracker
- Send reminder notifications to students

**System**
- CORS locked to known frontend origins
- Health check: `GET /health`

---

## Local Development

Requires Node.js installed. Two terminals:

```bash
# Terminal 1 — backend
cd server
npm install
npm run dev          # wrangler dev --local → http://localhost:8787

# Terminal 2 — frontend
cd React
npm install
npm run dev          # Vite → http://localhost:5173
```

Open **http://localhost:5173** in your browser — that's the actual app. (Port 8787 is the backend API only; visiting it directly in a browser is expected to look mostly empty.)

Vite's dev server automatically forwards any `/api/*` request to `http://localhost:8787` (see `React/vite.config.js`), so no extra configuration is needed locally.

### Local secrets (`server/.dev.vars`)

Create this file — it's gitignored and should **never** be committed:

```
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require&channel_binding=require
GMAIL_USER=youraddress@gmail.com
GMAIL_APP_PASSWORD=your16characterapppassword
ENVIRONMENT=development
USE_LOCAL_DB=false
```

- **`DATABASE_URL`** — from your Neon project dashboard
- **`GMAIL_USER`** / **`GMAIL_APP_PASSWORD`** — see next section

### Setting up Gmail to send real emails

1. Go to https://myaccount.google.com/security and turn on **2-Step Verification** (required)
2. Go to https://myaccount.google.com/apppasswords
3. Create a new App Password (any name works, e.g. "Student Feedback App")
4. Copy the 16-character password it gives you and paste it into `.dev.vars` as `GMAIL_APP_PASSWORD` (remove the spaces Google displays it with)
5. Set `GMAIL_USER` to that same Gmail address

Gmail allows roughly 500 emails/day on a standard account — plenty for testing and small-scale real use. If this app ever needs to send more, a dedicated Google Workspace account or transactional email provider would be the next step.

### Creating a faculty account (no signup page exists)

```powershell
$body = @{
    facultyId  = "FAC001"
    name       = "Your Name"
    email      = "you@example.com"
    contact    = "9999999999"
    department = "Computer Engineering"
    password   = "YourPassword123"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:8787/api/faculty/register" -Method Post -ContentType "application/json" -Body $body
```

bash/curl equivalent:
```bash
curl -X POST http://localhost:8787/api/faculty/register \
  -H "Content-Type: application/json" \
  -d '{"facultyId":"FAC001","name":"Your Name","email":"you@example.com","contact":"9999999999","department":"Computer Engineering","password":"YourPassword123"}'
```

Then log in normally through `/faculty-login` in the app.

---

## Deploying to Production

### 1. Neon (Database)
- Confirm your production connection string. **Rotate the password first** if it was ever shared in a chat, email, or screen share during development.
- Run `server/neon_schema.sql` against the production database if not already applied.

### 2. Cloudflare Workers (Backend)
```bash
cd server
npm install
npx wrangler whoami                  # get your Cloudflare account ID
```
- Set `account_id` in `server/wrangler.toml`
- Set production secrets (never put these in `wrangler.toml` itself):
```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put GMAIL_USER
npx wrangler secret put GMAIL_APP_PASSWORD
```
- Update the CORS origin list in `server/worker.js` to your real frontend domain
- Deploy:
```bash
npx wrangler deploy
```
- Optionally route a custom domain (e.g. `api.yourdomain.com/*`) under **Workers & Pages → your worker → Triggers**
- Verify with `curl https://<your-worker-url>/health`

### 3. Cloudflare Pages (Frontend)
```bash
cd React
npm install
npm run build
npx wrangler pages deploy dist --project-name student-feedback-frontend
```
- Set `VITE_API_URL` as a Pages environment variable, pointing at your deployed Worker's URL
- Or connect the repo directly in the Cloudflare dashboard for automatic deploys on every push (build command `npm run build`, output directory `dist`)

### 4. Gmail (Production email)
- Generate a **separate** App Password for production — don't reuse the development one
- Consider whether a personal Gmail account is the right long-term sender, or whether a dedicated Google Workspace address makes more sense once this is serving real users

---

## Known Gaps

- **No faculty self-registration page** — deliberate; accounts are provisioned via direct API call for now.
- **No persistent session/JWT verified** — confirm with the team whether users are expected to stay logged in across page reloads, and how that should work.
- **Only the faculty login flow has been manually tested end-to-end.** Student registration/login, feedback, quiz, and notification flows use the same underlying code paths but haven't been individually re-verified since the latest fixes — test these explicitly before treating them as production-ready.

For the full list of bugs found and fixed during development, a common-mistakes reference table, and a step-by-step production checklist, see the accompanying **handoff document**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| Frontend hosting | Cloudflare Pages |
| Backend router | Hono |
| Backend hosting | Cloudflare Workers |
| Database | Neon Postgres (`@neondatabase/serverless`, HTTP-based) |
| Email | Real Gmail SMTP via `worker-mailer` (Workers' native TCP socket API) |
| Password hashing | bcryptjs |
