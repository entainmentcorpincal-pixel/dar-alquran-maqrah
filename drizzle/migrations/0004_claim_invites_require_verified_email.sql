create or replace function public.claim_invites() returns int
language plpgsql security definer set search_path = public as $$
declare em text; n int := 0; r record;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into em from auth.users where id = auth.uid() and email_confirmed_at is not null;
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
revoke execute on function public.claim_invites() from anon, public;
grant execute on function public.claim_invites() to authenticated;