-- StudyX: one-time Super Admin bootstrap for the single operator account.
--
-- Why a migration does this instead of the frontend:
--   public.user_roles.user_id references auth.users(id), so the account must
--   already exist in Auth before the role row can be written. That means this
--   migration has to run *after* the operator has signed in once with Google.
--
-- Safety:
--   * Only the one hard-coded operator address is ever promoted by this file.
--   * public.one_super_admin_only (a partial unique index) keeps the platform
--     to exactly one super_admin no matter what else happens.
--   * Re-running it is harmless: the row is upserted, never duplicated.
--   * Nothing here is reachable from the browser. There is no admin signup.
--
-- To change the operator later, edit the email below and run it again; the
-- previous role is demoted first so the unique index is never violated.

do $$
declare
  admin_email text := 'pkrish2304@gmail.com';
  admin_id uuid;
  previous_admin_id uuid;
begin
  select id
  into admin_id
  from auth.users
  where lower(email) = lower(admin_email)
  order by created_at asc
  limit 1;

  if admin_id is null then
    raise exception
      'No Auth user found for %. Sign in once with Google, then run this migration again.',
      admin_email;
  end if;

  select user_id
  into previous_admin_id
  from public.user_roles
  where role = 'super_admin'
    and user_id <> admin_id
  limit 1;

  -- Step aside for a new operator; the index allows only one super_admin.
  if previous_admin_id is not null then
    update public.user_roles
    set role = 'student'
    where user_id = previous_admin_id;

    insert into public.admin_audit_logs (
      admin_user_id, action, entity_type, entity_id, before_data, after_data
    )
    values (
      admin_id,
      'super_admin_transferred',
      'user_roles',
      previous_admin_id,
      jsonb_build_object('role', 'super_admin', 'email', admin_email),
      jsonb_build_object('role', 'student')
    );
  end if;

  insert into public.user_roles (user_id, role)
  values (admin_id, 'super_admin')
  on conflict (user_id) do update
  set role = 'super_admin';

  insert into public.admin_audit_logs (
    admin_user_id, action, entity_type, entity_id, after_data
  )
  values (
    admin_id,
    'super_admin_bootstrapped',
    'user_roles',
    admin_id,
    jsonb_build_object('role', 'super_admin', 'email', admin_email)
  );

  raise notice 'Super Admin enabled for % (%).', admin_email, admin_id;
end
$$;

-- Verification: this must return exactly one row.
select ur.user_id, u.email, ur.role, ur.created_at
from public.user_roles ur
join auth.users u on u.id = ur.user_id
where ur.role = 'super_admin';
