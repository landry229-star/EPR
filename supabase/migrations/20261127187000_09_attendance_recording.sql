begin;

drop policy if exists attendance_sessions_bureau_or_affectation_select on attendance.sessions;
create policy attendance_sessions_bureau_or_affectation_select
on attendance.sessions
for select to authenticated
using (
  exists (
    select 1
    from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
      and (
        (r.scope_type = 'edition' and r.scope_id = attendance.sessions.edition_id)
        or (
          r.scope_type = 'organization'
          and exists (
            select 1
            from projects.editions e
            join projects.projects project on project.id = e.project_id
            where e.id = attendance.sessions.edition_id
              and project.organization_id = r.scope_id
          )
        )
      )
  )
  or identity.has_role('ENC_I','group',attendance.sessions.group_id)
  or identity.has_role('ENC_E','group',attendance.sessions.group_id)
);

grant insert on attendance.sessions to authenticated;
create policy attendance_sessions_bureau_insert
on attendance.sessions
for insert to authenticated
with check (
  status = 'planifiee'
  and exists (
    select 1
    from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'edition'
      and r.scope_id = attendance.sessions.edition_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

drop policy if exists attendance_records_bureau_insert on attendance.attendance_records;
grant insert on attendance.attendance_records to authenticated;
create policy attendance_records_bureau_insert_exact
on attendance.attendance_records
for insert to authenticated
with check (
  exists (
    select 1
    from attendance.sessions s
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where s.id = attendance.attendance_records.session_id
      and s.status = 'ouverte'
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'edition'
      and r.scope_id = s.edition_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
  and participant_type in ('student','instructor','collaborator','member')
  and status in ('present','absent','retard','absence_justifiee','absence_injustifiee','excuse','non_enregistre')
  and recorded_by = identity.auth_profile_id()
);

create policy attendance_sessions_bureau_update
on attendance.sessions
for update to authenticated
using (
  exists (
    select 1
    from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'edition'
      and r.scope_id = attendance.sessions.edition_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
)
with check (
  status in ('planifiee','ouverte','cloturee','archivee')
  and exists (
    select 1
    from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'edition'
      and r.scope_id = attendance.sessions.edition_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

commit;
