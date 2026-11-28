begin;

drop policy if exists profiles_select_self_or_bureau on identity.profiles;
create policy profiles_select_self_or_bureau on identity.profiles
for select to authenticated
using (
  auth_user_id = auth.uid()
  or exists (
    select 1 from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG')
      and r.scope_type = 'organization'
      and r.scope_id = identity.profiles.organization_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

drop policy if exists user_roles_select_self_or_bureau on identity.user_roles;
create policy user_roles_select_self_or_bureau on identity.user_roles
for select to authenticated
using (
  profile_id = identity.auth_profile_id()
  or identity.has_role('PRES','organization', (
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('SG','organization', (
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
);

drop function if exists identity.can_view_profile_directory(uuid);

commit;
