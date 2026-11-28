# Test plan · Phase 1 (MVP)

Status: **M1 (setup, accounts, onboarding, targets, progress) covered.** Sections for M2–M6 are
placeholders and get filled in their own PRs.

## 1. Scope

| Milestone | Scope                                                                                                                                                | Status      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1        | Sign up, email confirmation, login, logout, password reset, onboarding, targets (computed + edited), gym/rest day, weight & waist, RLS on all tables | **this PR** |
| M2        | Photo → estimate, edit, save, today's totals, rate limit                                                                                             | pending     |
| M3        | "¿Qué como?" ideas, favorites, hidden                                                                                                                | pending     |
| M4        | Apple Health import (on-device parsing)                                                                                                              | pending     |
| M5        | ~~Zepp import~~ deferred (D-013)                                                                                                                     | —           |
| M6        | Export data, delete account, PWA install + offline, production deploy                                                                                | pending     |

## 2. Out of scope for Phase 1

Weekly review, accuracy loop, push reminders, prompt caching (Phase 2) · native iOS app / live sync
(Phase 3) · payments, legal, English UI (Phase 4) · Zepp import (D-013) · progress photos and gym
loads (D-007).

## 3. Risks

| Risk                                     | Impact   | Mitigation                                                                                                    |
| ---------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| One user sees another user's data        | Critical | RLS on every table, two-user tests (SEC-*), CI check that no public table lacks RLS                           |
| Wrong targets lead to weight gain        | High     | Evidence-based formulas (decisions D-003–D-005), unit tests with the example profile, monthly adjustment rule |
| Day boundaries wrong (UTC vs Córdoba)    | Medium   | Local-date helpers with time-zone tests; e2e runs in `America/Argentina/Cordoba`                              |
| Strangers sign up and spend AI budget    | Medium   | Invite-only, enforced by a DB trigger (SEC-06)                                                                |
| Open redirect via `?next=`               | Medium   | `safeNextPath` unit tests, e2e AUTH-05                                                                        |
| Emails don't arrive (free sender limits) | Medium   | Documented (D-011); local tests use Mailpit                                                                   |
| Inaccessible forms on phone              | Medium   | axe checks (WCAG 2.2 AA) on every main screen in e2e; manual VoiceOver pass                                   |

## 4. Automated tests

How to run: see README → "Tests". All run in CI on every PR. CI never calls the real AI API.

### 4.1 Unit (Vitest, `npm test`)

| ID      | Area                                                                                                                             | File                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| UT-TGT  | Mifflin-St Jeor, gym session kcal, ranges, gym vs rest carbs, macro energy adds up, input validation                             | `src/lib/nutrition/targets.test.ts`                 |
| UT-RNG  | Range math: midpoint, sum, scale (½ portion), normalize, status vs target, progress                                              | `src/lib/nutrition/ranges.test.ts`                  |
| UT-ADJ  | Weight/waist rule: not enough data, −1 kg threshold, rise with/without waist, noisy days                                         | `src/lib/nutrition/adjustments.test.ts`             |
| UT-TZ   | Local date in Córdoba vs UTC, Madrid DST, ISO weekday, local noon, invalid dates/zones                                           | `src/lib/time.test.ts`                              |
| UT-FORM | Password policy, email normalisation, profile form (FormData, decimal comma, under-18), targets form (min>max), measurement form | `src/lib/**/schema.test.ts`, `auth-schemas.test.ts` |
| UT-RTE  | Public paths, open-redirect protection                                                                                           | `src/lib/routes.test.ts`                            |
| UT-I18N | Placeholder filling, Argentine number format                                                                                     | `src/i18n/index.test.ts`                            |

### 4.2 Security (Vitest + local Supabase, `npm run test:db`)

Two real users, A and B.

| ID     | Test                                                                                                           | Expected                   |
| ------ | -------------------------------------------------------------------------------------------------------------- | -------------------------- |
| SEC-01 | B selects A's profiles/targets/meals/meal_items/body_measurements                                              | Empty result               |
| SEC-02 | B updates/deletes A's rows, inserts rows with A's user_id, attaches item to A's meal, changes own user_id to A | Nothing changes / error    |
| SEC-03 | B downloads/lists/uploads to/deletes A's photo folder; bucket public flag                                      | All denied; bucket private |
| SEC-04 | A inserts into ai_usage/ai_estimates/imports; deletes own ai_usage; inserts built-in idea                      | Denied                     |
| SEC-05 | Signed-out visitor reads any table or calls the allowlist check                                                | Nothing returned / denied  |
| SEC-06 | Sign up with an email not on the allowlist                                                                     | Rejected by the database   |
| SEC-07 | Upload non-image or > 5 MB to meal-photos                                                                      | Rejected                   |
| SEC-08 | Any table in `public` without RLS                                                                              | None                       |
| SEC-09 | Delete a user                                                                                                  | All their rows are gone    |

The suite was checked to **fail** when RLS is turned off on a table (mutation check, 2026-11-28).

### 4.3 End-to-end (Playwright, iPhone 15 + Desktop Chrome, `npm run test:e2e`)

| ID          | Steps                                                                                                                                                                             | Expected                                                                                                                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2E-AUTH-01 | Sign up → open confirmation email → onboarding with example profile → targets → edit protein max → Hoy → toggle gym/rest → Progreso add waist "74,5" → logout → open /hoy → login | Each step lands on the right screen; protein min 100; "Editados por vos" after edit; heading changes Día de gimnasio/descanso; 74,5 cm and 62 kg listed; redirect to login with `next`; back on /hoy |
| E2E-AUTH-02 | Sign up without confirming → login; wrong password                                                                                                                                | "Todavía no confirmaste tu email"; error alert                                                                                                                                                       |
| E2E-AUTH-03 | Invalid email + short password; email not invited                                                                                                                                 | Field errors in Spanish; "solo con invitación"                                                                                                                                                       |
| E2E-AUTH-04 | Forgot password → email link → new password                                                                                                                                       | Neutral "te llega un link" message; lands on /hoy                                                                                                                                                    |
| E2E-AUTH-05 | Open protected pages signed out; broken confirmation link; `?next=//evil.com`                                                                                                     | Redirect to /ingresar; "no es válido"; no external redirect                                                                                                                                          |
| A11Y-*      | axe (WCAG 2.0/2.1/2.2 A+AA) on signup confirm, targets, hoy, progreso, login                                                                                                      | No violations                                                                                                                                                                                        |

## 5. Manual tests

See `docs/manual-checklist.md` (in Spanish, < 10 minutes on your phone).

## 6. Edge cases tracked for later milestones

Non-food photo, blurry photo, multiple plates, packaged food label, prompt injection in the meal
note, expired session mid-upload, slow 3G, offline (M2/M6) · 300 MB Apple Health export, malformed
rows, duplicates, time zones (M4).
