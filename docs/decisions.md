# Decisions log

Each entry: what we decided, why, and who approved it. "PO" = product owner.
Newest last. If a decision changes, add a new entry that supersedes the old one.

## D-001 · Ask for birth year in onboarding (2026-11-28, PO approved)

The calorie formula needs age. We ask for the **birth year** (not the full date of birth) and
compute age as `current year - birth year`. Less personal data, and a one-year error changes
resting energy by only ~5 kcal. Nutri is for adults only: under 18 is rejected.

## D-002 · Evidence-based defaults; the user's edits always win (2026-11-28, PO approved)

The PO asked for every recommendation to be **medically and scientifically grounded**, with the
explicit constraint **"no quiero subir de peso"**. So:

- The app suggests defaults computed from published evidence (D-003 to D-006).
- The user can edit any target. Edited targets are kept (`targets.source = 'user'`) even when the
  profile changes; "Volver a los valores recomendados" recomputes them.
- When protein goes above 2.2 g/kg we show a gentle note (no added benefit in studies), but we
  don't block it.

## D-003 · Calories: maintenance, Mifflin-St Jeor × activity, shown as ±5 % (2026-11-28)

- Resting energy: **Mifflin-St Jeor** (1990), the most accurate predictive equation in healthy
  adults in the ADA evidence review (Frankenfield et al., 2005).
- Non-gym days: multiply by a physical activity level (PAL) chosen from the user's usual
  **daily steps**, using the IOM 2005 activity bands (sedentary < 1.4, low active 1.4–1.59,
  active 1.6–1.89). Our values: < 5k steps 1.3 · 5–8k 1.45 · 8–12k 1.6 · > 12k 1.75.
- Gym days: add the net cost of the session, `(5 MET − 1) × kg × hours` (resistance training is
  ~5 METs in the Compendium of Physical Activities, Ainsworth et al., 2011). Default 60 min.
- Shown as a **±5 % range**: equations are only accurate to ~10 %, so a single number would be
  false precision. The weight/waist trend (D-007) corrects the estimate over weeks.
- Pilates/yoga days count as rest days (low intensity; ~120 kcal, inside the ±5 % range).

**Why this matters for "no subir de peso":** weight change is driven by total calories. We keep
calories at maintenance every day (higher on gym days because she burns more those days), so the
weekly balance is neutral.

Example profile (35–36 y, 177 cm, 62 kg, 8–12k steps): rest ~2,110–2,340 kcal, gym
~2,350–2,600 kcal. Very close to the brief's 2,300–2,700.

## D-004 · Protein: 1.6–2.0 g/kg/day, same every day (2026-11-28)

- Morton et al. (2018, meta-analysis of 49 trials): lean-mass gains plateau around **1.6 g/kg**
  (upper confidence limit ~2.2 g/kg). ISSN position stand (Jäger et al., 2017): 1.4–2.0 g/kg.
- Per meal: ~0.4 g/kg over 4 meals (Schoenfeld & Aragon, 2018) → 25–35 g per meal.
- Protein is also the most satiating macronutrient, which helps not to overeat.
- For 62 kg: **100–125 g/day**. The brief's 110–130 g is fine; 130 g is 2.1 g/kg (no note shown).

## D-005 · Gym vs rest days: carbs absorb the extra energy (2026-11-28, PO approved)

- Fat: 25–35 % of rest-day energy (inside the IOM acceptable range of 20–35 %), **same grams on
  gym and rest days**.
- Carbs: whatever energy protein and fat leave. On gym days the extra calories go to carbs
  (+~60 g for the example profile), on rest days they come down. Protein stays the same.
- This follows the brief ("don't push low-carb", "raise carbs on gym days") without adding calories
  beyond what training burns.
- Result for the example: carbs ~250–305 g rest, ~310–365 g gym (≈ 4–6 g/kg, within sports
  nutrition guidance for daily training). This is **higher than the brief's 150–250 g**; with
  2,300–2,700 kcal and 110–130 g protein, 150–250 g of carbs would mean ~45–50 % of calories
  from fat, above the recommended maximum of 35 %. The user can still edit it.

## D-006 · Fiber 25–35 g/day (2026-11-28)

Product rule; consistent with IOM adequate intake (14 g per 1,000 kcal ≈ 31–35 g here).

## D-007 · Weight and waist screen in Phase 1 (2026-11-28, PO approved)

Added a **Progreso** screen to log weight and waist (one manual entry per day per measure), with
the monthly adjustment rule from the brief. To avoid reacting to daily noise (water, digestion):

- weight = average of the **last 7 days** vs the average of **21–35 days ago**;
- "weight drops > 1 kg" → suggest **+½ starch portion**;
- "weight and waist both rise" = weight > +0.5 kg **and** waist > +1 cm (tape-measure error is
  ~1 cm) → suggest **−½ starch portion at dinner**;
- weight rises but there is no waist measurement in the last 2 weeks → ask to measure waist;
- weight rises and waist doesn't → keep (likely muscle or water).

Progress photos and gym loads move to **Phase 2** (photos of the body are very sensitive data).

## D-008 · Lighthouse no longer has a "PWA" category (2026-11-28, PO approved)

Google removed it in Lighthouse 12 (2024). Replaced by a written installability checklist
(valid manifest, icons, service worker with offline shell, installs on iPhone and Chrome) in the
Phase 1 test plan. Lighthouse is still used for **accessibility** and **performance**.

## D-009 · Apple Health export is parsed on the device (2026-11-28, PO approved)

The ZIP is unzipped and read **in the browser, in a background worker**, streaming. Only the
extracted records (steps, energy, workouts, weight, resting HR, sleep) are sent to the server.
The raw file never leaves the phone, which removes upload size limits and is more private.
"Delete raw uploads after processing" is satisfied automatically.

## D-010 · Invite-only sign-up, enforced in the database (2026-11-28, PO approved)

A trigger on `auth.users` rejects any email that doesn't match `private.signup_allowlist`
(case-insensitive `LIKE` patterns, e.g. `yo@gmail.com` or `%@nutri.test`). The table is not
reachable through the API. The server also checks it first, only to show a friendly message.
This replaces the `ALLOWED_SIGNUP_EMAILS` env var proposed earlier: an env var can't stop someone
calling Supabase directly. To invite someone in production, run in the SQL editor:
`insert into private.signup_allowlist (pattern, note) values ('email@ejemplo.com', 'invitada');`

## D-011 · Hosting and limits (2026-11-28, PO approved)

- Supabase region: **São Paulo** (closest to Argentina). EU option deferred to Phase 4.
- Meal photos kept until the user deletes them (they're the accuracy dataset).
- "¿Qué como?" has its own limit, **20/day**, separate from the 30 photo analyses/day.
- Free tiers only for now: `*.vercel.app` domain, no custom domain. Emails go through Supabase's
  built-in sender, which only delivers to the project team's addresses and a few per hour; fine for
  one invited user. A sending service (e.g. Resend) + domain will be needed before inviting others.

## D-012 · Next.js 16 without Cache Components (2026-11-28)

`create-next-app` enabled `cacheComponents`. Almost every screen is per-user and reads the auth
cookie, so a prerendered static shell gives little benefit and requires wrapping every session read
in `<Suspense>`. We turned it off (the default rendering model) to keep the code simpler. Can be
revisited for performance later.

## D-013 · Zepp import deferred (2026-11-28, PO decision)

The PO will enter that data by hand for now (weight/waist in Progreso, "¿Entrenás hoy?" toggle on
Hoy). The Zepp CSV parser is out of Phase 1 until there's a real export sample. Phase 3 plan is
unchanged (Zepp → Apple Health → iOS app).

## D-014 · Small product choices (2026-11-28)

- Decimal **comma** accepted everywhere ("62,5"), as Argentine users type it.
- Spanish URLs for user-facing pages (`/hoy`, `/progreso`, `/objetivos`, `/ajustes`).
- Password policy: at least 8 characters with letters and digits (same rule in the app and in
  Supabase Auth).
- `ai_usage`, `ai_estimates` and `imports` are written only by the server (secret key). Users can
  read their own rows but can't insert or delete them, so the daily limit can't be reset by
  deleting rows.
- Onboarding shows a note for pregnancy, breastfeeding or medical conditions → check with a doctor.

## D-015 · Photo estimate: how we call Claude (2026-11-28)

- One request per photo to `claude-opus-5-5` (from `ANTHROPIC_MODEL`), **only from the server**
  (`/api/meals/estimate`). The photo goes as base64, the note goes in the user turn inside
  `<user_note>` tags, and the system prompt says the note is data, not instructions.
- **Structured outputs** (`output_config.format` from a Zod schema) force the JSON shape; then our
  own checks (`postProcessEstimate`) reject implausible numbers and fix reversed ranges.
- `effort: "medium"` (Opus 5.5's default, set explicitly): good balance of accuracy, latency and
  cost for a single photo. We'll measure with the eval before changing it.
- **Refusal fallbacks are on** (`fallbacks: "default"`): if a safety classifier wrongly declines a
  food photo, the API retries on a fallback model inside the same call.
- Tokens of every call (input, output, cache) go to `ai_usage` with the model that actually
  answered. The original answer goes to `ai_estimates`; the user's corrections go to `meal_items`
  (accuracy dataset).

## D-016 · Photo privacy and limits (2026-11-28)

- On the phone: resize to 1568 px max, JPEG 80 %, and **remove every metadata block** (EXIF incl.
  GPS, XMP, IPTC). Re-encoding through a canvas wasn't enough: Safari adds its own EXIF block, which
  our e2e test caught, so we also strip APPn segments byte by byte.
- On the server: max 5 MB, and the real type is checked from the file's first bytes (JPEG/WebP only),
  never from its name.
- **Daily limit** counts calls that used tokens (`ai_usage`), per local day. A failed call with no
  tokens doesn't count. Two simultaneous requests could both pass the check at 29/30; acceptable
  for now (it would only allow 31). Revisit with per-plan limits in Phase 4.

## D-017 · Editing estimates (2026-11-28)

- Changing the amount ("1" → "0,5") scales all of that item's ranges proportionally.
- "Editar valores" lets you type a single number per nutrient (stored as low = high).
- Items the user touched are saved with `source = 'user'`; untouched AI items keep `source = 'ai'`
  and `ai_item_index`, so the Phase 2 accuracy loop can compare them.
- Main meals for the < 20 g protein flag: desayuno, almuerzo, merienda and cena (colación is a snack).
  On meatless days the suggestion lists eggs, Greek yogurt, cottage/ricotta, tofu and legumes.
- B12: Hoy shows this week's B12-rich servings (Monday to today). Telling meat/fish apart from eggs
  and dairy needs a new field; it moves to the Phase 2 weekly review.

## D-018 · Fake AI for tests and local development (2026-11-28)

`AI_PROVIDER=mock` returns fixed, realistic estimates (chicken, rice, salad). A note containing
"no-comida" simulates a non-food photo, and "falla" simulates an AI error. CI and e2e always use it,
so they **never call the real API**. The app refuses to use the mock on the production deployment.

## D-019 · Change of direction: Nutri runs inside claude.ai (2026-11-29, PO decision)

The PO doesn't want to pay for the Anthropic API. A claude.ai **artifact** can ask Claude with the
**viewer's own Claude plan** (the `sample` capability, images included) and keep private data in a
built-in store (`db`). So the app now lives in `claude-app/`:

- `nutri.html` (the page) + `logic.js` (pure logic, unit-tested in `logic.test.js`).
- Published at https://claude.ai/artifact/5soop7rU37uHPDhEcvdGt5 (private to the owner).
- **Data:** in the artifact's own store under `data/users/<viewer id>/…`, private per viewer, even
  from the owner. Rejected: Google Sheets (the connector edits whole files, not rows; every call
  needs consent; slower and easier to break).
- **Photos are not stored.** They go to Claude (the platform resizes them and strips metadata) and
  are discarded. Only Claude's original answer and the corrected items are kept.
- **Model:** the platform's default tier on the viewer's plan. Usage counts against the PO's
  Claude plan limits, shared with her chats; no extra cost.
- **Paused:** the Next.js + Supabase + Vercel app (M1, M2; PR #2). Its code stays in the repo and
  its logic was ported. It's still the path if Nutri is ever sold (Phase 4), since an artifact
  needs every user to have their own Claude account.
- **What changes vs. the brief:** no installable PWA of our own (it opens in claude.ai / the Claude
  app), no AI token logging (the platform doesn't expose token counts), no per-day limit of our own
  (Claude's plan limits apply), and Apple Health import is still to be checked against the
  artifact's limits.
- **Tests:** `npm test` (logic) and `npx playwright test -c playwright.artifact.config.ts`, which
  runs the page on iPhone and desktop sizes against a fake viewer runtime
  (`tests/artifact/fake-claude.js`). The real Claude call and the real store can only be checked
  inside claude.ai (manual checklist).

## D-020 · Accounts, palette and "¿Qué como?" in the artifact (2026-11-29)

- **Accounts:** the Claude account _is_ the login. No username/password of our own (it would add a
  weaker second login on top of Claude's). Each viewer gets a private space under
  `data/users/<their id>/`; the owner can't read it either. Ajustes shows which Claude account is in
  use. **Limitation:** on an individual plan, people outside the owner's organization may only
  write if invited by email with edit access, and Claude may give some guests no id; the app then
  explains it can't create their space. Real multi-user (and selling) still points to the paused
  Next.js app or a Claude Team plan.
- **Palette:** stone greys, moss/lichen greens, ochre warnings, in light and dark; checked with axe
  contrast rules in both themes.
- **"¿Qué como?":** 42 no-cook ideas (`claude-app/ideas.js`, values per hand portion, ±10 %
  ranges). A local ranking filters out hidden, disliked and (on meatless days) meat/fish ideas and
  scores by meal slot, protein left, calories left, gym day and favorites. Claude (quick tier, one
  call per tap) only picks 3 of the top 8 and writes a short "why" + tip; its ids are validated and
  the list falls back to the local ranking. "Lo como" opens the usual editable review and saves
  with `source: "idea"` and `idea_id`. Favorites and hidden ideas live in the profile.
- Fixed while testing: hand-typed foods auto-filled by Claude (quick tier) never overwrite values
  typed meanwhile; amounts accept fractions; save errors name the food and field.

## D-021 · Adaptive storage: Claude account when allowed, otherwise the device (2026-11-29, PO approved)

Copies of new-style artifacts aren't supported (Claude's help documents copying only for legacy
chat artifacts), and on an individual plan Claude lets only the owner write to the artifact's store.
So `claude-app/storage.js` picks per viewer:

- owner, or a viewer who already saved in their account → **account** (synced across devices);
- a viewer who already has data on this device → **device**;
- otherwise one probe write to their private path decides.

The device store is browser storage implementing the slice of the db API the page uses, namespaced
per Claude account. Device users see a banner until they make a weekly backup; backups are a JSON
file (or copied text where downloads aren't available) that can be restored in Ajustes or on the
first screen of a new device. If Claude ever lets outside viewers save to their account, the probe
picks it up with no change to the app. Confirming the real behaviour needs one test with a second
Claude account.

## D-022 · Cardio and the "¡Listo!" dialog (2026-11-29, PO request)

- Physical activity now has weights (gym) days and cardio days, cardio types (bici, correr,
  funcional, otro) and session length (30/45/60/90 min). Cardio adds `(MET − 1) × kg × hours`
  (Compendium 2011: bike ~7, running ~8.3, functional/circuit ~8, other ~6 METs; several types are
  averaged), all as carbohydrates; protein and fat don't change. Weights and cardio on the same day
  stack. On Hoy, "¿Qué entrenás hoy?" has two toggles (Pesas, Cardio); none = rest day. Old
  `gym_day` values are still read.
- Saving profile, targets, a meal, a measurement, a backup or a restore shows a "¡Listo!" modal
  dialog (native `<dialog>`, focus on its button). Small preference changes (favorites, hidden
  ideas) and deletions keep the inline message.

## D-023 · Apple Health import and manual activity, side by side (2026-11-29, PO approved)

- **Both ways, always:** everything Apple Health brings can also be entered by hand (workouts on
  Hoy, steps/weight/waist in Progreso). What's typed by hand wins: manual steps over imported
  steps, manual weight over imported weight on the same date, the Pesas/Cardio toggles over
  logged workouts, and logged workouts over the usual weekdays.
- **Import (`claude-app/health.js`):** the export.zip is streamed on the device with fflate 0.8.2
  (loaded from jsDelivr only when importing) and parsed chunk by chunk; only export.xml is read.
  Kept: last 12 months of steps, active energy, workouts, weight, resting heart rate, sleep.
  iPhone + Watch overlap is handled by taking the largest source per day (summing would double
  count). Sleep counts "asleep" stages on the wake-up day. kJ and lb are converted. Re-importing
  replaces imported values and keeps manual ones (idempotent). A 200k-record test runs in about a
  second after caching the date formatter.
- **Workout kinds:** strength → Pesas; cycling → Bici; running → Correr; functional/HIIT/cross
  training → Funcional; pilates/yoga → suave (no extra energy); walking/hiking → already in steps;
  everything else → otro cardio (6 METs).
- **Targets:** a day with logged workouts uses them (cardio energy from real minutes); without,
  the usual weekdays.
- **Habits:** from the last 8 weeks (14+ days with data) Nutri proposes the steps band, weights and
  cardio weekdays (3 of 8 weeks), cardio types and length; nothing changes until "Actualizar mis
  datos". If targets were edited by hand, only the profile is updated.
- Fixed while testing: saving a meal used to rewrite the day with only some fields (would have
  erased workouts and steps); a validation error on a workout reset the chosen type.

## D-024 · Any number of workouts per day, all counted (2026-11-29)

Workouts per day were already unlimited, but weights counted as one fixed 1-hour session. Now the
gym-day extra (kcal and carbs over the rest day) is scaled by the total logged weights minutes
(e.g. 60 + 30 min → ×1.5), keeping any targets the person edited; every cardio session adds its
own energy; Pilates/yoga add nothing. Without logged workouts, the usual gym/cardio day values apply.

## D-025 · Privacy and security, aligned with Ley 25.326 (2026-11-29, PO approved)

- **Consent first** (arts. 5, 7, 12): a screen with three required checkboxes (health data, storage
  and processing in the US by Anthropic, terms of use) before anything is stored. The record
  (version + date + mode) is kept in the profile; a new `CONSENT_VERSION` asks everyone again with
  the boxes unticked. Declining stores nothing; "Borrar todos mis datos" withdraws consent.
- **Privacy notice and terms** in `claude-app/privacy.js`, readable before accepting and from
  Ajustes, with the art. 14 inc. 3 and AAIP legends. Terms make each person responsible for their
  own data and decisions (PO request) while stating that Ley 25.326 and Ley 24.240 rights remain.
  Drafts for legal review: see the "Privacidad y seguridad (para revisión legal)" doc.
- **Encrypted backups:** AES-256-GCM with a key from PBKDF2-SHA-256 (600,000 iterations), random salt
  and IV, password never stored; tampering or a wrong password fails. The readable export stays,
  labelled as the access right and as unprotected.
- **Data minimisation for Apple Health:** steps/energy, workouts and weight by default; sleep and
  resting heart rate only if chosen.
- **Supply chain:** the zip library is loaded with Subresource Integrity (sha384) and crossorigin.
- **Tests:** consent gating, re-consent, decline, privacy pages, XSS payloads from people and from
  Claude, encrypted backup round trip/tamper/wrong password, SRI attribute.

## D-026 · Backups on their own screen; recovering device data after an update (2026-11-29)

- Backups were hard to find inside Ajustes. They now have their own screen ("Copia de seguridad",
  first button in Ajustes; the Hoy reminder links there), with a paste-the-text restore for phones
  that can't download files.
- People who save on their device were starting from zero after some app updates. Device data is
  namespaced by the Claude viewer id; if a later version gets a different id, the data is still in
  the browser under the old one. On start, if the current id has nothing but another Nutri profile
  is on the device, the app offers to use it (moving every record and path to the current id) or to
  start from zero. Not yet confirmed with the guest that the id is the cause; if data is still
  lost, the browser storage itself is being cleared and the backup is the safeguard.

## D-027 · Guests: one place for their data, optional activities (2026-11-29)

- **Why guests lost data between the Claude app and the browser:** in device mode each app keeps
  its own browser storage (the Claude iPhone app and Safari are separate), so the same account
  sees different data. Only the Claude account syncs. On an individual plan Claude lets an outside
  person save there only when invited by email as **Editor** (an Editor can also publish new
  versions of the page, so only for trusted people; it is not the way to open Nutri to many).
- `chooseMode` now probes even when the device has data. If the account is writable and still
  empty, the page offers to move the device data there (`copyUserData`, profile last), removes the
  device copy, and asks for consent again because the storage changed (`hasCurrentConsent(profile,
mode)`). A restored backup keeps the consent just given for the current storage.
- **Backups in the Claude app:** when the app blocks both downloads and the clipboard, the
  encrypted text is shown in a box to copy by hand, with "Ya la guardé".
- Ajustes shows "Nutri versión N" and where the data is, to tell which version someone has open.
- **Onboarding:** every physical activity question is optional; no steps chosen uses the lowest
  band (the conservative choice), and the cardio length has no preselected value.

## D-028 · Moving data between the Claude app and the browser, made simple (2026-11-29, PO choice)

The PO rejected inviting guests as Editors (they could publish code). Without it, the Claude app
and each browser keep separate data, and the page can't tell that data exists elsewhere (no shared
storage, no outside network). So the transfer stays manual, but short:

- A place with no data first asks "¡Hola! ¿Ya usaste Nutri?". "Sí, ya lo usé: traer mis datos"
  leads (after consent) to "Traé tus datos": three numbered steps, a paste box and the key. No
  sign-up form. "No, es la primera vez" starts as before.
- Copia de seguridad: one key field (with "Mostrar la clave") instead of two, "Copiar mis datos"
  first, "Descargar como archivo" second; the success message says what to do on the other side.
  The restore panel is paste first, the file is an alternative, the key is always visible.
- Wording: "clave" instead of "contraseña"; errors ask to check that all the text was pasted.
- Each copy is a snapshot: later changes on one side don't reach the other.

## D-029 · Nutri web: same app, its own site, a real database (2026-11-30, PO request)

Two invited people kept losing their data even in the same artifact. Inside claude.ai, invited
people can't write the artifact's store (only owner/Editor), and browser storage inside Claude's
sandbox isn't reliable (no guarantee in Claude's docs; Safari/iOS treat it as third-party storage).
The PO asked for something simple, scalable and for non-technical people.

- The same page runs on its own site (`web/host.js` + `claude-app/cloud.js`, see `docs/web.md`),
  with sign-in by email code (no passwords) or Google, and data in Supabase `user_docs` with RLS.
  One codebase serves both the Claude version and the web.
- Privacy texts for the web (`mode: "cloud"`) say plainly that the operator is responsible for the
  database (Ley 25.326), where it is (São Paulo) and that photos go to Anthropic; consent given in
  the Claude version doesn't count for the web.
- AI on the web is off until the PO decides to pay per use; everything else works.
- The paused Next.js app stays paused; this replaces its role with far less code.
