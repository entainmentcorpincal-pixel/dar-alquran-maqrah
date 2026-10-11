
create type public.application_status as enum ('pending','accepted','waitlist','rejected');
create type public.exam_result as enum ('pass','fail');

alter table public.schools add column if not exists city text not null default 'Algiers';
alter table public.schools add column if not exists country text not null default 'Algeria';
alter table public.schools add column if not exists ramadan_mode boolean not null default false;
alter table public.schools add column if not exists admissions_open boolean not null default true;

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_name text not null,
  birth_date date,
  gender text not null default 'male',
  guardian_name text not null default '',
  guardian_phone text not null default '',
  guardian_email text,
  prior_memorization text not null default '',
  notes text not null default '',
  placement_level text not null default '',
  status public.application_status not null default 'pending',
  created_at timestamptz not null default now()
);
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  scope text not null default '',
  score int not null check (score between 0 and 100),
  result public.exam_result not null,
  examiner text not null default '',
  exam_date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create table public.ijazahs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  riwaya text not null,
  scope text not null default 'القرآن كاملاً',
  sheikh_name text not null,
  sanad text not null default '',
  granted_at date not null default current_date,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.applications, public.exams, public.ijazahs to authenticated;
grant all on public.applications, public.exams, public.ijazahs to service_role;
alter table public.applications enable row level security;
alter table public.exams enable row level security;
alter table public.ijazahs enable row level security;

create policy "apps manage" on public.applications for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id));
create policy "exams read" on public.exams for select to authenticated using (public.is_staff(school_id) or public.is_guardian_of(student_id));
create policy "exams write" on public.exams for insert to authenticated with check (public.is_staff(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = exams.school_id));
create policy "exams delete" on public.exams for delete to authenticated using (public.is_manager(school_id));
create policy "ijazah read" on public.ijazahs for select to authenticated using (public.is_staff(school_id) or public.is_guardian_of(student_id));
create policy "ijazah write" on public.ijazahs for insert to authenticated with check (public.is_manager(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = ijazahs.school_id));
create policy "ijazah delete" on public.ijazahs for delete to authenticated using (public.is_manager(school_id));

create or replace function public.public_school_info(_id uuid)
returns table (name text, admissions_open boolean)
language sql stable security definer set search_path = public as $$
  select name, admissions_open from public.schools where id = _id
$$;

create or replace function public.submit_application(_school uuid, _student_name text, _birth_date date, _gender text, _guardian_name text, _guardian_phone text, _guardian_email text, _prior text, _notes text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.schools where id = _school and admissions_open) then return false; end if;
  if length(trim(coalesce(_student_name,''))) < 2 or length(_student_name) > 120 or length(coalesce(_guardian_phone,'')) > 30 or length(coalesce(_notes,'')) > 1000 or length(coalesce(_prior,'')) > 300 then return false; end if;
  if (select count(*) from public.applications where school_id = _school and created_at > now() - interval '1 hour') > 50 then return false; end if;
  insert into public.applications(school_id, student_name, birth_date, gender, guardian_name, guardian_phone, guardian_email, prior_memorization, notes)
  values (_school, trim(_student_name), _birth_date, case when _gender = 'female' then 'female' else 'male' end, left(coalesce(_guardian_name,''),120), coalesce(_guardian_phone,''), nullif(lower(trim(coalesce(_guardian_email,''))),''), coalesce(_prior,''), coalesce(_notes,''));
  return true;
end $$;

grant execute on function public.public_school_info(uuid) to anon, authenticated;
grant execute on function public.submit_application(uuid,text,date,text,text,text,text,text,text) to anon, authenticated;
