
create type public.pay_type as enum ('monthly','per_session');

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  capacity int not null default 20,
  created_at timestamptz not null default now()
);
create table public.timetable (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  halaqa_id uuid not null references public.halaqas(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);
create table public.substitutions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  halaqa_id uuid not null references public.halaqas(id) on delete cascade,
  date date not null,
  substitute_id uuid not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (halaqa_id, date)
);
create table public.staff_contracts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  member_id uuid not null unique references public.school_members(id) on delete cascade,
  pay_type public.pay_type not null default 'monthly',
  rate numeric(12,2) not null default 0 check (rate >= 0),
  phone text not null default '',
  hired_on date
);
create table public.payslips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  member_id uuid not null references public.school_members(id) on delete cascade,
  month text not null,
  sessions int not null default 0,
  base numeric(12,2) not null default 0,
  bonus numeric(12,2) not null default 0,
  deduction numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  unique (member_id, month)
);

grant select, insert, update, delete on public.rooms, public.timetable, public.substitutions, public.staff_contracts, public.payslips to authenticated;
grant all on public.rooms, public.timetable, public.substitutions, public.staff_contracts, public.payslips to service_role;
alter table public.rooms enable row level security;
alter table public.timetable enable row level security;
alter table public.substitutions enable row level security;
alter table public.staff_contracts enable row level security;
alter table public.payslips enable row level security;

create policy "rooms read" on public.rooms for select to authenticated using (public.is_member(school_id));
create policy "rooms write" on public.rooms for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id));
create policy "tt read" on public.timetable for select to authenticated using (public.is_member(school_id));
create policy "tt write" on public.timetable for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id) and exists (select 1 from public.halaqas h where h.id = halaqa_id and h.school_id = timetable.school_id));
create policy "subs read" on public.substitutions for select to authenticated using (public.is_staff(school_id));
create policy "subs write" on public.substitutions for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id));

create or replace function public.is_own_member(_member uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.school_members where id = _member and user_id = auth.uid())
$$;
create policy "contracts read" on public.staff_contracts for select to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[]) or public.is_own_member(member_id));
create policy "contracts write" on public.staff_contracts for all to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[])) with check (public.has_school_role(school_id, array['admin']::public.member_role[]) and exists (select 1 from public.school_members m where m.id = member_id and m.school_id = staff_contracts.school_id));
create policy "payslips read" on public.payslips for select to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[]) or public.is_own_member(member_id));
create policy "payslips write" on public.payslips for all to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[])) with check (public.has_school_role(school_id, array['admin']::public.member_role[]) and exists (select 1 from public.school_members m where m.id = member_id and m.school_id = payslips.school_id));

create or replace function public.check_room_overlap() returns trigger language plpgsql set search_path = public as $$
begin
  if new.room_id is not null and exists (
    select 1 from public.timetable t where t.room_id = new.room_id and t.weekday = new.weekday and t.id <> new.id
      and t.start_time < new.end_time and new.start_time < t.end_time) then
    raise exception 'ROOM_CONFLICT';
  end if;
  return new;
end $$;
create trigger timetable_room_overlap before insert or update on public.timetable for each row execute function public.check_room_overlap();
