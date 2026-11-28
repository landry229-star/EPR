begin;

create or replace function identity.can_manage_student_records(
  target_organization_id uuid,
  target_edition_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, identity, projects
as $$
  with target_scope as (
    select coalesce(
      target_organization_id,
      (
        select project.organization_id
        from projects.editions e
        join projects.projects project on project.id = e.project_id
        where e.id = target_edition_id
      )
    ) as organization_id
  )
  select exists (
    select 1
    from identity.profiles p
    join identity.user_roles r on r.profile_id = p.id
    cross join target_scope
    where p.auth_user_id = auth.uid()
      and p.organization_id = target_scope.organization_id
      and p.deleted_at is null
      and r.role_code in ('PRES', 'SG', 'TG', 'VP', 'ORG', 'BUR')
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
      and (
        (r.scope_type = 'organization' and r.scope_id = target_scope.organization_id)
        or (
          target_edition_id is not null
          and r.scope_type = 'edition'
          and r.scope_id = target_edition_id
          and exists (
            select 1
            from projects.editions e
            join projects.projects project on project.id = e.project_id
            where e.id = target_edition_id
              and project.organization_id = p.organization_id
          )
        )
        or (
          target_edition_id is not null
          and r.scope_type = 'project'
          and exists (
            select 1
            from projects.editions e
            join projects.projects project on project.id = e.project_id
            where e.id = target_edition_id
              and project.id = r.scope_id
              and project.organization_id = p.organization_id
          )
        )
      )
  );
$$;

create or replace function identity.list_registration_candidates(target_edition_id uuid)
returns table (
  id uuid,
  registration_number text,
  first_name text,
  last_name text
)
language sql
stable
security definer
set search_path = pg_catalog, identity, projects, students
as $$
  select student.id, student.registration_number, student.first_name, student.last_name
  from identity.profiles p
  join identity.user_roles r on r.profile_id = p.id
  join projects.editions e on e.id = target_edition_id
  join projects.projects project on project.id = e.project_id
  join students.students student on student.organization_id = project.organization_id
  where p.auth_user_id = auth.uid()
    and p.deleted_at is null
    and p.organization_id = project.organization_id
    and student.deleted_at is null
    and r.role_code = 'ORG'
    and r.scope_type = 'edition'
    and r.scope_id = e.id
    and r.deleted_at is null
    and r.valid_from <= current_date
    and (r.valid_until is null or r.valid_until >= current_date)
  order by student.last_name, student.first_name, student.registration_number;
$$;

create or replace function identity.can_create_student_registration(
  target_edition_id uuid,
  target_student_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, identity, projects, students
as $$
  select exists (
    select 1
    from identity.profiles p
    join identity.user_roles r on r.profile_id = p.id
    join projects.editions e on e.id = target_edition_id
    join projects.projects project on project.id = e.project_id
    join students.students student on student.id = target_student_id
    where p.auth_user_id = auth.uid()
      and p.deleted_at is null
      and student.deleted_at is null
      and p.organization_id = project.organization_id
      and student.organization_id = project.organization_id
      and r.role_code = 'ORG'
      and r.scope_type = 'edition'
      and r.scope_id = e.id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  );
$$;

revoke all on function identity.can_manage_student_records(uuid, uuid) from public;
revoke all on function identity.list_registration_candidates(uuid) from public;
revoke all on function identity.can_create_student_registration(uuid, uuid) from public;
grant execute on function identity.can_manage_student_records(uuid, uuid) to authenticated;
grant execute on function identity.list_registration_candidates(uuid) to authenticated;
grant execute on function identity.can_create_student_registration(uuid, uuid) to authenticated;

drop policy if exists student_select_admin_or_guardian on students.students;
create policy student_select_admin_or_guardian on students.students
for select to authenticated
using (
  identity.can_manage_student_records(students.students.organization_id)
  or exists (
    select 1
    from students.student_guardians sg
    join students.guardians g on g.id = sg.guardian_id
    where sg.student_id = students.students.id
      and sg.status = 'verifie'
      and sg.revoked_at is null
      and g.profile_id = identity.auth_profile_id()
  )
);

drop policy if exists registration_select_admin_or_guardian on students.registrations;
create policy registration_select_admin_or_guardian on students.registrations
for select to authenticated
using (
  identity.can_manage_student_records(
    null,
    students.registrations.edition_id
  )
  or exists (
    select 1
    from students.student_guardians sg
    join students.guardians g on g.id = sg.guardian_id
    where sg.student_id = students.registrations.student_id
      and sg.status = 'verifie'
      and sg.revoked_at is null
      and g.profile_id = identity.auth_profile_id()
  )
);

grant insert on students.registrations to authenticated;
create policy registration_insert_organizer_draft on students.registrations
for insert to authenticated
with check (
  status = 'brouillon'
  and duplicate_confirmed = false
  and required_documents_present = false
  and group_compatible = false
  and identity.can_create_student_registration(
    students.registrations.edition_id,
    students.registrations.student_id
  )
);

commit;
