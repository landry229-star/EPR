begin;

alter table identity.membership_requests
  add column if not exists account_user_id uuid references auth.users(id),
  add column if not exists activated_at timestamptz,
  add column if not exists activation_email_sent boolean not null default false;

create unique index if not exists membership_requests_account_user_unique
on identity.membership_requests(account_user_id);

create index if not exists membership_requests_email_status_idx
on identity.membership_requests(organization_id, email, status);

create or replace function identity.activate_membership_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, identity
as $$
begin
  if new.status = 'approuvee'
     and new.account_user_id is not null
     and new.activated_at is not null
     and (
       old.status is distinct from 'approuvee'
       or old.account_user_id is distinct from new.account_user_id
       or old.activated_at is distinct from new.activated_at
     ) then

    insert into identity.profiles (
      auth_user_id,
      organization_id,
      display_name,
      email
    )
    values (
      new.account_user_id,
      new.organization_id,
      new.full_name,
      new.email
    )
    on conflict (auth_user_id) do nothing;

    insert into identity.user_roles (
      profile_id,
      role_code,
      scope_type,
      scope_id,
      valid_from,
      inherit_descendants
    )
    select
      p.id,
      'MEM',
      'organization',
      new.organization_id,
      current_date,
      false
    from identity.profiles p
    where p.auth_user_id = new.account_user_id
    on conflict (profile_id, role_code, scope_type, scope_id, valid_from)
    do update set deleted_at = null, valid_until = null;

  end if;

  return new;
end;
$$;

drop trigger if exists membership_requests_activate_profile on identity.membership_requests;
create trigger membership_requests_activate_profile
after update of status, account_user_id, activated_at on identity.membership_requests
for each row execute function identity.activate_membership_profile();

commit;
