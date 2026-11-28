begin;

drop policy if exists projects_select_member on projects.projects;
create policy projects_select_member on projects.projects
for select to authenticated
using (
  exists (
    select 1
    from identity.user_roles r
    join identity.profiles p on p.id = r.profile_id
    where p.auth_user_id = auth.uid()
      and p.organization_id = projects.projects.organization_id
      and p.deleted_at is null
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
      and (
        (r.scope_type = 'organization' and r.scope_id = projects.projects.organization_id)
        or (r.scope_type = 'project' and r.scope_id = projects.projects.id)
      )
  )
);

grant insert on projects.projects to authenticated;
create policy projects_insert_organizer on projects.projects
for insert to authenticated
with check (
  identity.has_role('ORG', 'organization', projects.projects.organization_id)
);

drop policy if exists editions_select_member on projects.editions;
create policy editions_select_member on projects.editions
for select to authenticated
using (
  exists (
    select 1
    from projects.projects p
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    join identity.profiles profile on profile.id = r.profile_id
    where p.id = projects.editions.project_id
      and profile.organization_id = p.organization_id
      and profile.deleted_at is null
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
      and (
        (r.scope_type = 'organization' and r.scope_id = p.organization_id)
        or (r.scope_type = 'project' and r.scope_id = p.id)
        or (r.scope_type = 'edition' and r.scope_id = projects.editions.id)
      )
  )
);

grant insert on projects.editions to authenticated;
create policy editions_insert_organizer on projects.editions
for insert to authenticated
with check (
  exists (
    select 1
    from projects.projects p
    where p.id = projects.editions.project_id
      and identity.has_role('ORG', 'project', p.id)
  )
);

commit;
