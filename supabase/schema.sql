-- MakeTeam: teacher-owned classroom data
-- Apply through the Supabase migration workflow. Every exposed table has RLS enabled.

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.team_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  team_count integer not null check (team_count between 2 and 20),
  teams jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists classrooms_owner_id_idx on public.classrooms (owner_id);
create index if not exists students_classroom_id_idx on public.students (classroom_id);
create index if not exists team_sessions_owner_id_idx on public.team_sessions (owner_id);
create index if not exists team_sessions_classroom_id_idx on public.team_sessions (classroom_id);

alter table public.classrooms enable row level security;
alter table public.students enable row level security;
alter table public.team_sessions enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.classrooms to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.team_sessions to authenticated;

create policy "Teachers manage their classrooms"
  on public.classrooms for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Teachers manage students in their classrooms"
  on public.students for all to authenticated
  using (exists (
    select 1 from public.classrooms
    where classrooms.id = students.classroom_id
      and classrooms.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.classrooms
    where classrooms.id = students.classroom_id
      and classrooms.owner_id = (select auth.uid())
  ));

create policy "Teachers manage their team sessions"
  on public.team_sessions for all to authenticated
  using (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.classrooms
      where classrooms.id = team_sessions.classroom_id
        and classrooms.owner_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.classrooms
      where classrooms.id = team_sessions.classroom_id
        and classrooms.owner_id = (select auth.uid())
    )
  );
