-- LOCAL DEVELOPMENT ONLY (runs on `supabase db reset`). Never applied to production.
-- Allow test sign-ups on fake domains used by e2e and RLS tests.
insert into private.signup_allowlist (pattern, note) values
  ('%@nutri.test', 'automated tests'),
  ('%@example.com', 'local manual testing')
on conflict do nothing;
