-- CodeDuo Supabase PostgreSQL Schema
-- Run this in your Supabase Dashboard -> SQL Editor

-- 1. Profiles table (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('mentor', 'student')) default 'student',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    case
      when (new.raw_user_meta_data ->> 'role') in ('mentor', 'student')
        then new.raw_user_meta_data ->> 'role'
      else 'student'
    end,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Sessions table (1-on-1 mentorship rooms)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  title text not null,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid references public.profiles(id) on delete set null,
  status text not null check (status in ('waiting', 'active', 'ended')) default 'waiting',
  language text not null default 'javascript',
  code_content text not null default '// Welcome to CodeDuo! Start coding together...\n',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sessions_room_code on public.sessions(room_code);
create index if not exists idx_sessions_mentor_id on public.sessions(mentor_id);
create index if not exists idx_sessions_student_id on public.sessions(student_id);

-- 3. Messages table (session-scoped chat + system events)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  sender_role text check (sender_role in ('mentor', 'student', 'system')) default 'system',
  content text not null,
  message_type text not null check (message_type in ('user', 'system')) default 'user',
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_session_id_created on public.messages(session_id, created_at);

-- 4. Optional Code Snapshots table
create table if not exists public.code_snapshots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  language text not null,
  code text not null,
  saved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.code_snapshots enable row level security;

-- RLS Policies (Backend uses service/secret key; frontend can safely read own profile)
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Participants can view their sessions"
  on public.sessions for select
  using (auth.uid() = mentor_id or auth.uid() = student_id);

create policy "Participants can view session messages"
  on public.messages for select
  using (
    exists (
      select 1 from public.sessions s
      where s.id = session_id
        and (s.mentor_id = auth.uid() or s.student_id = auth.uid())
    )
  );
