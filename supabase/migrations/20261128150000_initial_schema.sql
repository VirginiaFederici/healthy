-- Nutri: initial schema (Phase 1).
--
-- Rules for every table:
--   * has user_id -> auth.users(id) ON DELETE CASCADE, so deleting the auth user hard-deletes
--     every row (photos in Storage are removed by the account-deletion route; see docs).
--   * Row Level Security is ON and policies are scoped to auth.uid().
--   * timestamps are timestamptz (stored in UTC); "local day" values are plain dates computed
--     in the user's time zone (profiles.timezone).
--   * the anon role gets nothing; authenticated gets only what it needs.
--
-- Tables a user must NOT be able to tamper with (ai_usage, ai_estimates, imports) are written
-- only by the server with the secret key; users can only read their own rows.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.sex as enum ('female', 'male');
create type public.cooking_ability as enum ('no_cocino', 'basico', 'cocino');
create type public.meal_type as enum ('desayuno', 'almuerzo', 'merienda', 'cena', 'colacion');
create type public.portion_unit as enum (
  'palm',         -- palma: meat/chicken/fish ~100-120 g cooked
  'fist',         -- puño: rice/potato/legumes/pasta ~1 cup cooked
  'cupped_hand',  -- mano ahuecada: nuts ~20-30 g, raw oats ~40-50 g
  'thumb',        -- pulgar: oil ~1 tbsp
  'pot',          -- pote individual de yogur ~170-200 g
  'unit',         -- unidad (1 huevo, 1 banana, 1 lata)
  'gram'          -- gramos (secondary input)
);
create type public.item_source as enum ('ai', 'user', 'idea');
create type public.data_source as enum ('manual', 'apple_health', 'zepp');
create type public.measurement_kind as enum ('weight_kg', 'waist_cm');
create type public.ai_feature as enum ('photo_estimate', 'meal_ideas');
create type public.ai_estimate_status as enum ('ok', 'not_food', 'invalid_output', 'error');
create type public.import_kind as enum ('apple_health', 'zepp');
create type public.import_status as enum ('processing', 'done', 'failed');
create type public.idea_preference as enum ('favorite', 'hidden');

-- ---------------------------------------------------------------------------
-- profiles: one row per user, filled in onboarding
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  birth_year int check (birth_year between 1900 and 2100),
  sex public.sex,
  height_cm numeric(5, 1) check (height_cm between 100 and 250),
  weight_kg numeric(5, 1) check (weight_kg between 30 and 300),
  -- ISO weekdays the user usually trains at the gym (1 = Monday ... 7 = Sunday)
  gym_weekdays smallint[] not null default '{}',
  other_training_weekdays smallint[] not null default '{}', -- e.g. Pilates
  daily_steps_band text check (daily_steps_band in ('lt5k', '5k_8k', '8k_12k', 'gt12k')),
  meatless_weekdays smallint[] not null default '{}',
  liked_foods text[] not null default '{}',
  disliked_foods text[] not null default '{}',
  cooking_ability public.cooking_ability not null default 'no_cocino',
  timezone text not null default 'America/Argentina/Cordoba',
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gym_weekdays_valid check (gym_weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  constraint other_training_weekdays_valid
    check (other_training_weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  constraint meatless_weekdays_valid check (meatless_weekdays <@ '{1,2,3,4,5,6,7}'::smallint[])
);

-- ---------------------------------------------------------------------------
-- targets: the user's current daily targets (one row). Ranges, not limits.
-- ---------------------------------------------------------------------------

create table public.targets (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  kcal_rest_min int not null check (kcal_rest_min > 0),
  kcal_rest_max int not null,
  kcal_gym_min int not null check (kcal_gym_min > 0),
  kcal_gym_max int not null,
  protein_g_min int not null check (protein_g_min > 0),
  protein_g_max int not null,
  carbs_rest_g_min int not null check (carbs_rest_g_min >= 0),
  carbs_rest_g_max int not null,
  carbs_gym_g_min int not null check (carbs_gym_g_min >= 0),
  carbs_gym_g_max int not null,
  fat_g_min int not null check (fat_g_min >= 0),
  fat_g_max int not null,
  fiber_g_min int not null default 25,
  fiber_g_max int not null default 35,
  meals_per_day smallint not null default 4 check (meals_per_day between 2 and 8),
  protein_per_meal_g_min int not null default 25,
  protein_per_meal_g_max int not null default 35,
  -- 'computed' = app defaults from the domain rules; 'user' = the user edited them
  source text not null default 'computed' check (source in ('computed', 'user')),
  updated_at timestamptz not null default now(),
  constraint kcal_rest_range check (kcal_rest_min <= kcal_rest_max),
  constraint kcal_gym_range check (kcal_gym_min <= kcal_gym_max),
  constraint protein_range check (protein_g_min <= protein_g_max),
  constraint carbs_rest_range check (carbs_rest_g_min <= carbs_rest_g_max),
  constraint carbs_gym_range check (carbs_gym_g_min <= carbs_gym_g_max),
  constraint fat_range check (fat_g_min <= fat_g_max),
  constraint fiber_range check (fiber_g_min <= fiber_g_max),
  constraint protein_per_meal_range check (protein_per_meal_g_min <= protein_per_meal_g_max)
);

-- ---------------------------------------------------------------------------
-- photos: metadata for objects in the private 'meal-photos' bucket
-- ---------------------------------------------------------------------------

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path text not null unique, -- '<user_id>/<uuid>.jpg'
  width int check (width > 0),
  height int check (height > 0),
  bytes int check (bytes > 0),
  created_at timestamptz not null default now(),
  constraint storage_path_owned check (storage_path like user_id::text || '/%')
);
create index photos_user_idx on public.photos (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- ai_estimates: raw AI output per analysis (our accuracy dataset, written by server only)
-- ---------------------------------------------------------------------------

create table public.ai_estimates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  photo_id uuid references public.photos (id) on delete set null,
  note text check (char_length(note) <= 300),
  model text not null,
  status public.ai_estimate_status not null,
  confidence text check (confidence in ('alta', 'media', 'baja')),
  response jsonb, -- validated structured output (or null on error)
  created_at timestamptz not null default now()
);
create index ai_estimates_user_idx on public.ai_estimates (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- meals + meal_items: what the user saved (after editing the AI estimate)
-- ---------------------------------------------------------------------------

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at timestamptz not null default now(),
  local_date date not null, -- eaten_at in the user's time zone, for daily totals
  meal_type public.meal_type not null,
  note text check (char_length(note) <= 300),
  photo_id uuid references public.photos (id) on delete set null,
  ai_estimate_id uuid references public.ai_estimates (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meals_user_date_idx on public.meals (user_id, local_date);

create table public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  portion_amount numeric(6, 2) not null check (portion_amount > 0),
  portion_unit public.portion_unit not null,
  grams_estimate numeric(7, 1) check (grams_estimate >= 0),
  kcal_low numeric(7, 1) not null check (kcal_low >= 0),
  kcal_high numeric(7, 1) not null,
  protein_g_low numeric(6, 1) not null check (protein_g_low >= 0),
  protein_g_high numeric(6, 1) not null,
  carbs_g_low numeric(6, 1) not null check (carbs_g_low >= 0),
  carbs_g_high numeric(6, 1) not null,
  fat_g_low numeric(6, 1) not null check (fat_g_low >= 0),
  fat_g_high numeric(6, 1) not null,
  fiber_g_low numeric(6, 1) not null check (fiber_g_low >= 0),
  fiber_g_high numeric(6, 1) not null,
  b12_rich boolean not null default false,
  source public.item_source not null,
  -- index into ai_estimates.response items this row came from (null if added by the user)
  ai_item_index smallint,
  created_at timestamptz not null default now(),
  constraint kcal_range check (kcal_low <= kcal_high),
  constraint protein_range check (protein_g_low <= protein_g_high),
  constraint carbs_range check (carbs_g_low <= carbs_g_high),
  constraint fat_range check (fat_g_low <= fat_g_high),
  constraint fiber_range check (fiber_g_low <= fiber_g_high)
);
create index meal_items_meal_idx on public.meal_items (meal_id);
create index meal_items_user_idx on public.meal_items (user_id);

-- A meal item must belong to a meal of the same user.
create or replace function public.meal_items_check_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.meals m where m.id = new.meal_id and m.user_id = new.user_id
  ) then
    raise exception 'meal_items.meal_id must reference a meal owned by the same user'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- ideas + favorites
--   ideas.user_id IS NULL  -> built-in library row, readable by every signed-in user,
--                             writable only by migrations / the server.
--   ideas.user_id = me     -> my own idea (later phases).
-- ---------------------------------------------------------------------------

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  slug text not null,
  name text not null,
  ingredients jsonb not null, -- [{ name, portion_amount, portion_unit }]
  prep_minutes smallint not null default 0 check (prep_minutes between 0 and 30),
  kcal numeric(6, 1) not null,
  protein_g numeric(5, 1) not null,
  carbs_g numeric(5, 1) not null,
  fat_g numeric(5, 1) not null,
  fiber_g numeric(5, 1) not null default 0,
  tags text[] not null default '{}', -- e.g. 'meatless', 'post_workout', 'b12_rich', 'breakfast'
  created_at timestamptz not null default now()
);
create unique index ideas_builtin_slug_idx on public.ideas (slug) where user_id is null;
create unique index ideas_user_slug_idx on public.ideas (user_id, slug) where user_id is not null;

create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idea_id uuid not null references public.ideas (id) on delete cascade,
  preference public.idea_preference not null,
  created_at timestamptz not null default now(),
  primary key (user_id, idea_id)
);

-- ---------------------------------------------------------------------------
-- Activity & body data (manual entries and imports)
-- ---------------------------------------------------------------------------

create table public.activity_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  source public.data_source not null,
  steps int check (steps >= 0),
  active_kcal numeric(7, 1) check (active_kcal >= 0),
  resting_hr numeric(5, 1) check (resting_hr between 20 and 250),
  sleep_minutes int check (sleep_minutes between 0 and 1440),
  -- manual "¿Entrenás hoy?" override; null = infer from workouts / gym_weekdays
  is_gym_day boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, local_date, source)
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source public.data_source not null,
  workout_type text not null check (char_length(workout_type) <= 80),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_min numeric(6, 1) check (duration_min >= 0),
  active_kcal numeric(7, 1) check (active_kcal >= 0),
  created_at timestamptz not null default now(),
  constraint workout_time_order check (started_at <= ended_at),
  -- dedupe key: re-importing the same export is a no-op
  unique (user_id, source, started_at, ended_at)
);
create index workouts_user_started_idx on public.workouts (user_id, started_at desc);

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.measurement_kind not null,
  value numeric(6, 2) not null,
  measured_at timestamptz not null,
  local_date date not null,
  source public.data_source not null default 'manual',
  created_at timestamptz not null default now(),
  constraint measurement_value_plausible check (
    (kind = 'weight_kg' and value between 30 and 300)
    or (kind = 'waist_cm' and value between 40 and 200)
  ),
  unique (user_id, kind, source, measured_at)
);
create index body_measurements_user_idx on public.body_measurements (user_id, kind, measured_at desc);

-- ---------------------------------------------------------------------------
-- imports + ai_usage (server-written)
-- ---------------------------------------------------------------------------

create table public.imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.import_kind not null,
  status public.import_status not null default 'processing',
  summary jsonb not null default '{}',
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index imports_user_idx on public.imports (user_id, started_at desc);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  feature public.ai_feature not null,
  model text not null,
  input_tokens int not null default 0 check (input_tokens >= 0),
  output_tokens int not null default 0 check (output_tokens >= 0),
  cache_read_input_tokens int not null default 0 check (cache_read_input_tokens >= 0),
  cache_creation_input_tokens int not null default 0 check (cache_creation_input_tokens >= 0),
  local_date date not null, -- for per-day rate limits in the user's time zone
  created_at timestamptz not null default now()
);
create index ai_usage_user_day_idx on public.ai_usage (user_id, feature, local_date);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger targets_updated_at before update on public.targets
  for each row execute function public.set_updated_at();
create trigger meals_updated_at before update on public.meals
  for each row execute function public.set_updated_at();
create trigger activity_days_updated_at before update on public.activity_days
  for each row execute function public.set_updated_at();
create trigger meal_items_owner before insert or update on public.meal_items
  for each row execute function public.meal_items_check_owner();

-- ---------------------------------------------------------------------------
-- Grants (explicit; never rely on defaults)
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.targets, public.photos, public.meals, public.meal_items,
  public.favorites, public.activity_days, public.workouts, public.body_measurements
  to authenticated;
grant select on public.ideas, public.ai_estimates, public.imports, public.ai_usage to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.targets enable row level security;
alter table public.photos enable row level security;
alter table public.ai_estimates enable row level security;
alter table public.meals enable row level security;
alter table public.meal_items enable row level security;
alter table public.ideas enable row level security;
alter table public.favorites enable row level security;
alter table public.activity_days enable row level security;
alter table public.workouts enable row level security;
alter table public.body_measurements enable row level security;
alter table public.imports enable row level security;
alter table public.ai_usage enable row level security;

-- Owner-only, full CRUD.
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'targets', 'photos', 'meals', 'meal_items', 'favorites',
    'activity_days', 'workouts', 'body_measurements'
  ] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
      t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))',
      t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))',
      t || '_delete_own', t);
  end loop;
end;
$$;

-- Owner read-only (server writes with the secret key, which bypasses RLS).
create policy ai_estimates_select_own on public.ai_estimates
  for select to authenticated using (user_id = (select auth.uid()));
create policy imports_select_own on public.imports
  for select to authenticated using (user_id = (select auth.uid()));
create policy ai_usage_select_own on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- Built-in ideas are shared; personal ideas are private.
create policy ideas_select on public.ideas
  for select to authenticated using (user_id is null or user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: private bucket for meal photos. Objects live under '<user_id>/...'.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy meal_photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy meal_photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy meal_photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Sign-up allowlist (Phase 1 is invite-only). Not reachable through the API.
-- Each row is a LIKE pattern matched case-insensitively against the email,
-- e.g. 'yo@ejemplo.com' or '%@nutri.test'.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.signup_allowlist (
  pattern text primary key,
  note text,
  created_at timestamptz not null default now()
);

create or replace function private.enforce_signup_allowlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.signup_allowlist a where lower(new.email) like lower(a.pattern)
  ) then
    raise exception 'signup_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger enforce_signup_allowlist
  before insert on auth.users
  for each row execute function private.enforce_signup_allowlist();

-- Lets the server (secret key only) give a friendly message before calling signUp.
create or replace function public.is_signup_allowed(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.signup_allowlist a where lower(p_email) like lower(a.pattern)
  );
$$;
revoke all on function public.is_signup_allowed(text) from public, anon, authenticated;
grant execute on function public.is_signup_allowed(text) to service_role;
