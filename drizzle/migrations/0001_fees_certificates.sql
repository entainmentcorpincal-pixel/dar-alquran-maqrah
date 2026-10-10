
create type public.payment_method as enum ('cash','transfer');

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  amount numeric(12,2) not null check (amount > 0),
  due_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.invoices(school_id, student_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method public.payment_method not null default 'cash',
  reference text not null default '',
  receipt_no bigserial,
  received_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.payments(invoice_id);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  description text not null default '',
  code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  issued_by uuid not null default auth.uid(),
  issued_at timestamptz not null default now()
);

grant select, insert, update, delete on public.invoices, public.payments, public.certificates to authenticated;
grant usage on sequence public.payments_receipt_no_seq to authenticated;
grant all on public.invoices, public.payments, public.certificates to service_role;

alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.certificates enable row level security;

create policy "invoices read" on public.invoices for select to authenticated using (public.is_manager(school_id) or public.is_guardian_of(student_id));
create policy "invoices write" on public.invoices for insert to authenticated with check (public.is_manager(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = invoices.school_id));
create policy "invoices delete" on public.invoices for delete to authenticated using (public.is_manager(school_id) and not exists (select 1 from public.payments p where p.invoice_id = id));

create policy "payments read" on public.payments for select to authenticated using (public.is_manager(school_id) or exists (select 1 from public.invoices i where i.id = invoice_id and public.is_guardian_of(i.student_id)));
create policy "payments insert" on public.payments for insert to authenticated with check (public.is_manager(school_id) and exists (select 1 from public.invoices i where i.id = invoice_id and i.school_id = payments.school_id));

create policy "certs read" on public.certificates for select to authenticated using (public.is_staff(school_id) or public.is_guardian_of(student_id));
create policy "certs insert" on public.certificates for insert to authenticated with check (public.is_manager(school_id) and exists (select 1 from public.students s where s.id = student_id and s.school_id = certificates.school_id));
create policy "certs delete" on public.certificates for delete to authenticated using (public.is_manager(school_id));

create or replace function public.verify_certificate(_code text)
returns table (title text, description text, issued_at timestamptz, student_name text, school_name text)
language sql stable security definer set search_path = public as $$
  select c.title, c.description, c.issued_at, s.full_name, sc.name
  from public.certificates c join public.students s on s.id = c.student_id join public.schools sc on sc.id = c.school_id
  where c.code = upper(trim(_code))
$$;
grant execute on function public.verify_certificate(text) to anon, authenticated;
