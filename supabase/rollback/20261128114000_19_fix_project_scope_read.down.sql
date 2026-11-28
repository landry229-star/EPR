begin;

drop policy if exists projects_select_member on projects.projects;
create policy projects_select_member on projects.projects
for select to authenticated
using (
  exists (
    select 1 from identity.user_roles r
    join identity.profiles p on p.id = r.profile_id
    where p.auth_user_id = auth.uid()
      and r.deleted_at is null
      and r.scope_type in ('organization','project')
      and (r.scope_type = 'organization' or r.scope_id = projects.projects.id)
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

drop function if exists identity.can_access_project(uuid);

commit;
