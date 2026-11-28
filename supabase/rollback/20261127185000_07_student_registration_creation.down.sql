begin;

drop policy if exists registration_insert_organizer_draft on students.registrations;
revoke insert on students.registrations from authenticated;

drop policy if exists student_select_admin_or_guardian on students.students;
create policy student_select_admin_or_guardian on students.students
for select to authenticated
using (
  exists (
    select 1 from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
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
  exists (
    select 1 from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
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

drop function if exists identity.can_create_student_registration(uuid, uuid);
drop function if exists identity.list_registration_candidates(uuid);
drop function if exists identity.can_manage_student_records(uuid, uuid);

commit;
