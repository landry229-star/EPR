begin;

create or replace function identity.can_access_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, identity, projects
as $$
  select exists (
    select 1
    from identity.user_roles role_row
    left join projects.editions edition_row
      on role_row.scope_type = 'edition'
     and edition_row.id = role_row.scope_id
    left join projects.groups group_row
      on role_row.scope_type = 'group'
     and group_row.id = role_row.scope_id
    left join projects.editions group_edition
      on group_edition.id = group_row.edition_id
    where role_row.profile_id = identity.auth_profile_id()
      and role_row.deleted_at is null
      and role_row.valid_from <= current_date
      and (role_row.valid_until is null or role_row.valid_until >= current_date)
      and (
        edition_row.project_id = target_project_id
        or group_edition.project_id = target_project_id
      )
  );
$$;

revoke all on function identity.can_access_project(uuid) from public;
grant execute on function identity.can_access_project(uuid) to authenticated;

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
  or identity.can_access_project(id)
);

commit;
