# Motel Connect — work completed

Status as of 3 December 2026. This is a working local product for recruiting motel managers. It is not a finished production system. Identity is an email address in the URL. There is no login, no email delivery, and no payment.

Local site: `http://localhost:3000` (`npm run dev`).

---

## 1. What the product is

Motel Connect is a private network that connects motel owners with managers and relief managers.

Two paths:

- **Motel Manager** — sign up, build a profile, add owner references, sit a short PMS quiz, and set matching preferences.
- **Motel Owner** — sign up, then browse manager cards. Unvetted managers are free to review, including their email. Vetted managers show a locked contact and a “Request unlock” button that does not charge or unlock anything yet.

A manager becomes **Vetted** only when all three are true:

1. A profile exists.
2. At least one reference has status `confirmed`.
3. At least one PMS test has status `passed` (score of 75% or higher).

Anything short of that is **Unvetted**. Owners can filter the browse list by Unvetted, Vetted, or All.

The 6-month placement guarantee is copy on the owner signup page. It is not enforced in the database.

---

## 2. Stack

| Piece | Choice |
| --- | --- |
| App | Next.js 16.3 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4 |
| Motion / icons | Framer Motion, Lucide |
| Data | Supabase (Postgres + Row Level Security) via `@supabase/supabase-js` |
| Server | Next.js Server Actions in `app/actions/` — no REST route handlers |
| Fonts | Fraunces (display) and Plus Jakarta Sans (body), loaded in `app/layout.tsx` |
| Env | `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

The Supabase client is created in `lib/supabase/server.ts`. It uses the anon key, does not persist a session, and throws if the env keys are missing. There is no authenticated user and no service-role key in the app.

---

## 3. Routes

| URL | What it does |
| --- | --- |
| `/` | Homepage. Single screen, no scroll. |
| `/motel-manager` | Manager email signup. On success, goes to onboarding. |
| `/motel-manager/onboarding?email=` | Five-step profile wizard. Requires `email`. |
| `/motel-manager/hub?email=` | Next-steps hub: References, PMS Testing, Owner Matching. |
| `/motel-manager/references?email=` | Add references and mark them confirmed. |
| `/motel-manager/pms-testing?email=` | Four-question PMS quiz and past attempts. |
| `/motel-manager/matching?email=` | Matching status, preferred locations, notes, and three sample owner cards. |
| `/motel-manager/profile?email=` | Read-only view of a saved manager profile. |
| `/motel-owner` | Owner email signup. On success, goes to browse. |
| `/motel-owner/browse?email=` | Owner manager list. Without `email`, shows a gate. |

Pages that need an email and do not receive one show `EmailGate`. That gate’s button is hardcoded to “Start as Motel Manager” and links to `/motel-manager`, including when an owner hits browse without an email.

---

## 4. Homepage

The homepage is one viewport (`h-svh`, overflow hidden).

- Background: deep forest green with a soft centre glow. Class `make-canvas` in `app/globals.css`.
- Top left: “MOTEL CONNECT”. Top right: “Login”, which links to `/motel-owner` (there is no auth screen).
- Eyebrow: “Invite only motel network”.
- Headline: “Trusted Motel Manager Recruitment”, with “Trusted” in gold italic Fraunces.
- Subline: “Recruit Relief, Permanent, Couple and Individual Motel Managers.”
- Two buttons: outline **Motel Owner** → `/motel-owner`, solid green **Motel Manager** → `/motel-manager`.

Earlier homepage experiments are no longer on the page: the Make.com-style logo lockup, the “Private. Trusted & Vetted” headline, and the bottom line “PMS Tested · Interviewed · 6-month Placement Guarantee”. `components/landing/LogoMark.tsx` (chain-link mark) is unused.

These landing components exist in the repo and are not mounted on the homepage: `FAQ`, `ComparisonTable`, `CandidatePreview`, `FooterCTA`, `VettingEngine`, `TelemetryBar`.

---

## 5. Signup

`SignupHero` (`components/landing/SignupHero.tsx`) is shared by both roles.

- Collects an email and calls `createSignup`.
- Manager copy: “Find your next motel management role.” Ticks cover profile, permanent / couple / relief roles, owner matching, and all skill levels.
- Owner copy: “Hire a motel manager you can trust.” Ticks cover free unvetted review, badges, the vetted rule, and the 6-month guarantee.
- A duplicate email for the same role is treated as success (Postgres unique violation `23505`), so a tester can continue.
- No confirmation email is sent. The row is only written to `signups`.

`signups` (`supabase/migrations/001_signups.sql`):

- Columns: `id`, `email`, `role` (`manager` or `owner`), `created_at`.
- Unique on `(email, role)`.
- RLS on. Anon and authenticated users may insert. There is no public select policy, so the app inserts without reading the row back.

Signup pages use the light `sky-canvas` background (pale green to white) with dark text. That class was restored after the dark homepage background made these pages unreadable.

---

## 6. Manager onboarding

`/motel-manager/onboarding` is a five-step wizard (`ManagerOnboarding`). Enter does not skip ahead; each step validates before the next, and only step 5 submits.

| Step | Title | Fields |
| --- | --- | --- |
| 1 | Tell us about you | Full name, phone (optional), location |
| 2 | Profile visibility | Public (looking and not currently employed) or Private (employed, looking quietly) |
| 3 | Roles you want | Permanent, Couple, Relief — at least one required |
| 4 | Work experience | One or more properties. Each needs motel name, duration, rooms, food & beverage yes/no, and role |
| 5 | PMS knowledge | RMS, Cloudbeds, GuestPoint, Resly, Opera, Other — at least one required |

Experience roles: Manager, Relief Manager, Assistant Manager, Receptionist.

On save, `saveManagerProfile` upserts `manager_profiles` on email. `years_experience` is set to the number of experience entries, not calendar years. `rooms_managed` is the largest room count among those entries.

After a successful save the manager is sent to `/motel-manager/hub?email=`.

---

## 7. Manager hub and next steps

The hub shows the current badge (Vetted or Unvetted) and three cards with live status counts.

### References

The manager enters a former owner’s name, email, and motel name. The row is stored as `pending`. A **Confirm** button on the same screen sets status to `confirmed`. No email is sent to the owner. Confirmation is a manual test control, not a real reference check.

### PMS testing

A four-question multiple-choice quiz. The same questions are used for every system. The manager picks which system the attempt is for (their known systems, or RMS, Cloudbeds, GuestPoint, Resly, Opera).

Questions cover: walk-in reservation, split folios, blocking a room and checking channel sync, and night audit. Score is correct answers / 4. **75% or higher passes** (3 of 4). Each attempt is inserted; nothing is overwritten. Past attempts are listed.

This is a sandbox quiz, not a live PMS.

### Owner matching

The manager sets status `ready`, `paused`, or `matched`, a comma-separated list of preferred locations, and optional notes. One row per manager email (upsert).

If they are vetted, or already `ready`, the screen also shows three **hardcoded sample owners** (North Coast Motels Group, Desert Highway Inns, Harbour Lights Motel). Those cards are not real owners and are not saved.

---

## 8. Owner browse

`/motel-owner/browse?email=` loads every manager profile via `listManagersForOwners` and renders `OwnerBrowse`.

Each card shows:

- Vetted or Unvetted badge
- Name, location, roles they are open to
- PMS systems, experience count, confirmed reference count, PMS tests passed, best score
- Up to two experience lines (role, motel, rooms, duration)

Unvetted cards show the manager’s email and “Free to review”. Vetted cards hide the email behind “Paid unlock” and a **Request unlock** button. That button has no handler. It does not create a record, take payment, or reveal contact details.

Filters default to Unvetted.

Private profiles are stored, but the browse query does not filter on `visibility`. A private profile still appears in the owner list today.

The browse page does not check that the email belongs to an owner signup. Any `?email=` value opens the list.

---

## 9. Database

Migrations live in `supabase/migrations/` and are meant to be run in the Supabase SQL editor, in order. The app does not apply them itself.

| File | Tables / change |
| --- | --- |
| `001_signups.sql` | `signups`. Insert-only for anon. |
| `002_manager_profiles.sql` | `manager_profiles`. Open select, insert, and update for anon (testing only). |
| `003_manager_experience_entries.sql` | Adds `experience_entries` jsonb, default `[]`. |
| `004_manager_next_steps.sql` | `manager_references`, `manager_pms_tests`, `manager_matching`. Open `for all` policies for anon. |

`manager_profiles` columns: email (unique), full name, phone, location, visibility, seeking_permanent / seeking_couple / seeking_relief, years_experience, rooms_managed, pms_systems (text array), experience_entries, timestamps.

`manager_references`: manager email, owner name, owner email, motel name, status `pending | confirmed | declined`. The UI never sets `declined`.

`manager_pms_tests`: manager email, system, score 0–100, status, answers jsonb, completed_at.

`manager_matching`: one row per manager email, status `ready | paused | matched`, preferred_locations array, notes.

Policies on profiles, references, tests, and matching are open so the anon key can read and write during testing. They must be replaced with real auth before any public launch. Signup reads stay closed.

---

## 10. Server actions

| File | Actions |
| --- | --- |
| `app/actions/signup.ts` | `createSignup` |
| `app/actions/manager-profile.ts` | `saveManagerProfile`, `getManagerProfile` |
| `app/actions/manager-next-steps.ts` | `createManagerReference`, `listManagerReferences`, `confirmManagerReference`, `submitPmsTest`, `listPmsTests`, `saveMatchingPreferences`, `getMatchingPreferences`, `getManagerProgress`, `listManagersForOwners` |

Shared types are in `lib/types.ts`. Results use `{ ok: true, data }` or `{ ok: false, error }` (signup and profile use a slightly different success shape).

---

## 11. Design

Two surfaces:

- **Homepage** — dark forest green (`#0c3b30` range), white type, gold accent `#d4b483`, mint button `#10b981`.
- **Product pages** (signup, onboarding, hub, browse) — light `sky-canvas`, slate text, emerald-800 buttons, amber used on badges and small accents. Fraunces for headings, Plus Jakarta Sans for body. Body copy is set around 18px so it stays readable.

The root layout body is dark (`bg-[#07140f] text-white`) because of the homepage. Product sections override that with `sky-canvas` and `color: #0f172a`.

---

## 12. Not built

- User accounts, passwords, sessions, or a real Login screen.
- Email of any kind: signup confirmation, reference requests, match alerts.
- Owner verification of a reference. Confirmation is a button on the manager’s own screen.
- Payment, hire flow, or a working “Request unlock”.
- Real owner–manager matching. Sample owner cards are static.
- A live PMS sandbox. The test is four generic questions.
- Hiding private profiles from owners.
- Enforcing that browse is limited to people who signed up as owners.
- The placement guarantee as a record or a process.
- Deployed hosting. The app runs locally. README is still the default Next.js starter and does not describe this product.

---

## 13. How to run what exists

1. `npm install` (already done in this workspace).
2. `.env.local` must contain the Supabase URL and anon key.
3. Run `001` through `004` in the Supabase SQL editor if those tables are not already there.
4. `npm run dev`, then open `http://localhost:3000`.

Manager test path: Homepage → Motel Manager → email → five onboarding steps → hub → references / PMS / matching.

Owner test path: Homepage → Motel Owner → email → browse. Unvetted cards show the email. Vetted cards do not.
