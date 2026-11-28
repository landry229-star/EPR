begin;

create or replace function identity.can_view_profile_directory(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, identity
as $$
  select exists (
    select 1
    from identity.profiles target_profile
    join identity.profiles viewer_profile
      on viewer_profile.auth_user_id = auth.uid()
     and viewer_profile.deleted_at is null
    join identity.user_roles viewer_role
      on viewer_role.profile_id = viewer_profile.id
     and viewer_role.role_code in ('PRES', 'SG')
     and viewer_role.scope_type = 'organization'
     and viewer_role.scope_id = target_profile.organization_id
     and viewer_role.deleted_at is null
     and viewer_role.valid_from <= current_date
     and (viewer_role.valid_until is null or viewer_role.valid_until >= current_date)
    where target_profile.id = target_profile_id
      and target_profile.deleted_at is null
  );
$$;

revoke all on function identity.can_view_profile_directory(uuid) from public;
grant execute on function identity.can_view_profile_directory(uuid) to authenticated;

drop policy if exists profiles_select_self_or_bureau on identity.profiles;
create policy profiles_select_self_or_bureau on identity.profiles
for select to authenticated
using (
  auth_user_id = auth.uid()
  or identity.can_view_profile_directory(id)
);

drop policy if exists user_roles_select_self_or_bureau on identity.user_roles;
create policy user_roles_select_self_or_bureau on identity.user_roles
for select to authenticated
using (
  profile_id = identity.auth_profile_id()
  or identity.can_view_profile_directory(profile_id)
);

commit;
