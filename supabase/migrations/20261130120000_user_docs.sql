-- Nutri web: every person's data as JSON documents, one row per document path.
--
-- The web version reuses the claude.ai app as is; the app talks to a small document API
-- (doc/collection/get/set/onSnapshot). Here each document is a row keyed by
-- (user_id, path), where path always starts with `data/users/<user_id>/`.
--
-- Security: RLS on; a person can only read and write their own rows, and only under their own
-- path. Deleting the auth user deletes every row (on delete cascade).

create table public.user_docs (
  user_id uuid not null references auth.users (id) on delete cascade,
  path text not null,
  body jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, path),
  constraint user_docs_path_shape check (path ~ '^data/users/[0-9a-f-]{36}/[A-Za-z0-9_./-]{1,200}$'),
  constraint user_docs_path_plain check (path !~ '(\.\.|//)'),
  constraint user_docs_path_owner check (path like 'data/users/' || user_id::text || '/%'),
  constraint user_docs_body_size check (octet_length(body::text) <= 262144)
);

create trigger user_docs_updated_at
  before update on public.user_docs
  for each row execute function public.set_updated_at();

alter table public.user_docs enable row level security;

revoke all on public.user_docs from anon, authenticated;
grant select, insert, update, delete on public.user_docs to authenticated;

create policy "own docs: read" on public.user_docs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own docs: insert" on public.user_docs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own docs: update" on public.user_docs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "own docs: delete" on public.user_docs
  for delete to authenticated using (user_id = (select auth.uid()));
