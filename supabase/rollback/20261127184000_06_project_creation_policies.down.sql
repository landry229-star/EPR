begin;

drop policy if exists projects_insert_organizer on projects.projects;
revoke insert on projects.projects from authenticated;

drop policy if exists editions_insert_organizer on projects.editions;
revoke insert on projects.editions from authenticated;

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

drop policy if exists editions_select_member on projects.editions;
create policy editions_select_member on projects.editions
for select to authenticated
using (
  exists (
    select 1 from projects.projects p
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where p.id = projects.editions.project_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
      and (
        (r.scope_type = 'project' and r.scope_id = p.id)
        or (r.scope_type = 'edition' and r.scope_id = projects.editions.id)
        or r.scope_type = 'organization'
      )
  )
);

commit;
