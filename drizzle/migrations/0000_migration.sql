
create type public.member_role as enum ('admin','supervisor','teacher','parent');
create type public.attendance_status as enum ('present','absent','late','excused');
create type public.recitation_kind as enum ('sabq','sabqi','manzil');
create type public.recitation_grade as enum ('excellent','very_good','good','acceptable','repeat');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), lower(new.email))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  riwaya text not null default 'hafs',
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.school_members (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null,
  role public.member_role not null,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  unique (school_id, user_id)
);

create table public.school_invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null,
  role public.member_role not null,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  unique (school_id, email)
);

create table public.halaqas (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  teacher_id uuid,
  schedule text not null default '',
  created_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  halaqa_id uuid references public.halaqas(id) on delete set null,
  full_name text not null,
  gender text not null default 'male',
  birth_date date,
  guardian_name text not null default '',
  guardian_phone text not null default '',
  guardian_email text,
  guardian_user_id uuid,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index on public.students(school_id);
create index on public.students(halaqa_id);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  halaqa_id uuid references public.halaqas(id) on delete set null,
  date date not null default current_date,
  status public.attendance_status not null,
  recorded_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (student_id, date)
);

create table public.surahs (
  id int primary key,
  name text not null,
  ayah_count int not null
);

create table public.recitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  kind public.recitation_kind not null,
  surah_id int not null references public.surahs(id),
  from_ayah int not null,
  to_ayah int not null,
  mistakes int not null default 0,
  grade public.recitation_grade not null,
  note text not null default '',
  recorded_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.recitations(student_id, created_at desc);

-- helper functions
create or replace function public.has_school_role(_school uuid, _roles public.member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.school_members where school_id = _school and user_id = auth.uid() and role = any(_roles))
$$;
create or replace function public.is_member(_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.school_members where school_id = _school and user_id = auth.uid())
$$;
create or replace function public.is_staff(_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_school_role(_school, array['admin','supervisor','teacher']::public.member_role[])
$$;
create or replace function public.is_manager(_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_school_role(_school, array['admin','supervisor']::public.member_role[])
$$;
create or replace function public.is_guardian_of(_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students where id = _student and guardian_user_id = auth.uid())
$$;

grant select, insert, update, delete on public.schools, public.school_members, public.school_invites, public.halaqas, public.students, public.attendance, public.recitations to authenticated;
grant select on public.surahs to authenticated;
grant all on public.schools, public.school_members, public.school_invites, public.halaqas, public.students, public.attendance, public.recitations, public.surahs to service_role;

alter table public.schools enable row level security;
alter table public.school_members enable row level security;
alter table public.school_invites enable row level security;
alter table public.halaqas enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
alter table public.recitations enable row level security;
alter table public.surahs enable row level security;

create policy "surahs read" on public.surahs for select to authenticated using (true);

create policy "school read" on public.schools for select to authenticated using (public.is_member(id));
create policy "school update" on public.schools for update to authenticated using (public.has_school_role(id, array['admin']::public.member_role[]));

create policy "members read" on public.school_members for select to authenticated using (public.is_member(school_id));
create policy "members manage" on public.school_members for delete to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[]) and user_id <> auth.uid());
create policy "members update" on public.school_members for update to authenticated using (public.has_school_role(school_id, array['admin']::public.member_role[]));

create policy "invites admin" on public.school_invites for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id));

create policy "halaqas read" on public.halaqas for select to authenticated using (public.is_member(school_id));
create policy "halaqas write" on public.halaqas for all to authenticated using (public.is_manager(school_id)) with check (public.is_manager(school_id));

create policy "students read" on public.students for select to authenticated using (public.is_staff(school_id) or guardian_user_id = auth.uid());
create policy "students insert" on public.students for insert to authenticated with check (public.is_manager(school_id));
create policy "students update" on public.students for update to authenticated using (public.is_manager(school_id));
create policy "students delete" on public.students for delete to authenticated using (public.is_manager(school_id));

create policy "attendance read" on public.attendance for select to authenticated using (public.is_staff(school_id) or public.is_guardian_of(student_id));
create policy "attendance insert" on public.attendance for insert to authenticated with check (public.is_staff(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = attendance.school_id));
create policy "attendance update" on public.attendance for update to authenticated using (public.is_staff(school_id));

create policy "recitations read" on public.recitations for select to authenticated using (public.is_staff(school_id) or public.is_guardian_of(student_id));
create policy "recitations insert" on public.recitations for insert to authenticated with check (public.is_staff(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = recitations.school_id));
create policy "recitations delete" on public.recitations for delete to authenticated using (public.is_staff(school_id));

-- RPCs
create or replace function public.create_school(_name text, _riwaya text, _full_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.schools(name, riwaya, created_by) values (_name, coalesce(nullif(_riwaya,''),'hafs'), auth.uid()) returning id into sid;
  insert into public.school_members(school_id, user_id, role, full_name) values (sid, auth.uid(), 'admin', coalesce(_full_name,''));
  return sid;
end $$;

create or replace function public.claim_invites() returns int
language plpgsql security definer set search_path = public as $$
declare em text; n int := 0; r record;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into em from auth.users where id = auth.uid();
  if em is null then return 0; end if;
  for r in select * from public.school_invites where lower(email) = em loop
    insert into public.school_members(school_id, user_id, role, full_name) values (r.school_id, auth.uid(), r.role, r.full_name)
    on conflict (school_id, user_id) do nothing;
    delete from public.school_invites where id = r.id;
    n := n + 1;
  end loop;
  for r in select distinct school_id, guardian_name from public.students where lower(guardian_email) = em and guardian_user_id is null loop
    insert into public.school_members(school_id, user_id, role, full_name) values (r.school_id, auth.uid(), 'parent', r.guardian_name)
    on conflict (school_id, user_id) do nothing;
    n := n + 1;
  end loop;
  update public.students set guardian_user_id = auth.uid() where lower(guardian_email) = em and guardian_user_id is null;
  return n;
end $$;

revoke execute on function public.create_school(text,text,text) from anon, public;
revoke execute on function public.claim_invites() from anon, public;
grant execute on function public.create_school(text,text,text) to authenticated;
grant execute on function public.claim_invites() to authenticated;

insert into public.surahs(id,name,ayah_count) values
(1,'الفاتحة',7),(2,'البقرة',286),(3,'آل عمران',200),(4,'النساء',176),(5,'المائدة',120),(6,'الأنعام',165),(7,'الأعراف',206),(8,'الأنفال',75),(9,'التوبة',129),(10,'يونس',109),
(11,'هود',123),(12,'يوسف',111),(13,'الرعد',43),(14,'إبراهيم',52),(15,'الحجر',99),(16,'النحل',128),(17,'الإسراء',111),(18,'الكهف',110),(19,'مريم',98),(20,'طه',135),
(21,'الأنبياء',112),(22,'الحج',78),(23,'المؤمنون',118),(24,'النور',64),(25,'الفرقان',77),(26,'الشعراء',227),(27,'النمل',93),(28,'القصص',88),(29,'العنكبوت',69),(30,'الروم',60),
(31,'لقمان',34),(32,'السجدة',30),(33,'الأحزاب',73),(34,'سبأ',54),(35,'فاطر',45),(36,'يس',83),(37,'الصافات',182),(38,'ص',88),(39,'الزمر',75),(40,'غافر',85),
(41,'فصلت',54),(42,'الشورى',53),(43,'الزخرف',89),(44,'الدخان',59),(45,'الجاثية',37),(46,'الأحقاف',35),(47,'محمد',38),(48,'الفتح',29),(49,'الحجرات',18),(50,'ق',45),
(51,'الذاريات',60),(52,'الطور',49),(53,'النجم',62),(54,'القمر',55),(55,'الرحمن',78),(56,'الواقعة',96),(57,'الحديد',29),(58,'المجادلة',22),(59,'الحشر',24),(60,'الممتحنة',13),
(61,'الصف',14),(62,'الجمعة',11),(63,'المنافقون',11),(64,'التغابن',18),(65,'الطلاق',12),(66,'التحريم',12),(67,'الملك',30),(68,'القلم',52),(69,'الحاقة',52),(70,'المعارج',44),
(71,'نوح',28),(72,'الجن',28),(73,'المزمل',20),(74,'المدثر',56),(75,'القيامة',40),(76,'الإنسان',31),(77,'المرسلات',50),(78,'النبأ',40),(79,'النازعات',46),(80,'عبس',42),
(81,'التكوير',29),(82,'الانفطار',19),(83,'المطففين',36),(84,'الانشقاق',25),(85,'البروج',22),(86,'الطارق',17),(87,'الأعلى',19),(88,'الغاشية',26),(89,'الفجر',30),(90,'البلد',20),
(91,'الشمس',15),(92,'الليل',21),(93,'الضحى',11),(94,'الشرح',8),(95,'التين',8),(96,'العلق',19),(97,'القدر',5),(98,'البينة',8),(99,'الزلزلة',8),(100,'العاديات',11),
(101,'القارعة',11),(102,'التكاثر',8),(103,'العصر',3),(104,'الهمزة',9),(105,'الفيل',5),(106,'قريش',4),(107,'الماعون',7),(108,'الكوثر',3),(109,'الكافرون',6),(110,'النصر',3),
(111,'المسد',5),(112,'الإخلاص',4),(113,'الفلق',5),(114,'الناس',6);
