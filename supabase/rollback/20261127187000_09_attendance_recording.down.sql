begin;

drop policy if exists attendance_sessions_bureau_or_affectation_select on attendance.sessions;
create policy attendance_sessions_bureau_or_affectation_select
on attendance.sessions
for select to authenticated using (
  identity.has_role('ORG','edition',attendance.sessions.edition_id)
  or identity.has_role('ENC_I','group',attendance.sessions.group_id)
  or identity.has_role('ENC_E','group',attendance.sessions.group_id)
);

drop policy if exists attendance_sessions_bureau_update on attendance.sessions;
drop policy if exists attendance_records_bureau_insert_exact on attendance.attendance_records;
drop policy if exists attendance_sessions_bureau_insert on attendance.sessions;

create policy attendance_records_bureau_insert on attendance.attendance_records
for insert to authenticated
with check (
  exists (
    select 1 from attendance.sessions s
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where s.id = attendance.attendance_records.session_id
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

revoke insert on attendance.sessions from authenticated;revoke insert on attendance.attendance_records from authenticated;

commit;
