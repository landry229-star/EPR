begin;

insert into core.organizations (id, slug, name)
values ('11111111-1111-4111-8111-111111111111', 'epr-demo', 'EPR Démo')
on conflict (id) do update set name = excluded.name;

insert into identity.profiles (id, auth_user_id, organization_id, display_name, email)
values
  ('21111111-1111-4111-8111-111111111111', '31111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Président Démo', 'president@example.test'),
  ('22111111-1111-4111-8111-111111111111', '32111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Organisateur Démo', 'organisateur@example.test'),
  ('23111111-1111-4111-8111-111111111111', '33111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Encadreur Démo', 'encadreur@example.test'),
  ('24111111-1111-4111-8111-111111111111', '34111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Parent Démo', 'parent@example.test'),
  ('25111111-1111-4111-8111-111111111111', '35111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Membre Démo', 'membre@example.test')
on conflict (id) do update set display_name = excluded.display_name;

insert into identity.user_roles (profile_id, role_code, scope_type, scope_id, valid_from, valid_until)
values
  ('21111111-1111-4111-8111-111111111111', 'PRES', 'organization', '11111111-1111-4111-8111-111111111111', '2026-01-01', null),
  ('22111111-1111-4111-8111-111111111111', 'ORG', 'organization', '11111111-1111-4111-8111-111111111111', '2026-01-01', null),
  ('23111111-1111-4111-8111-111111111111', 'ENC_I', 'organization', '11111111-1111-4111-8111-111111111111', '2026-01-01', '2026-12-31'),
  ('24111111-1111-4111-8111-111111111111', 'PAR', 'organization', '11111111-1111-4111-8111-111111111111', '2026-01-01', null),
  ('25111111-1111-4111-8111-111111111111', 'MEM', 'organization', '11111111-1111-4111-8111-111111111111', '2026-01-01', null)
;

insert into projects.projects (id, organization_id, reference, name, status)
values ('41111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'TD-2026', 'TD 2026', 'active')
;
insert into projects.editions (id, project_id, reference, name, status)
values ('42111111-1111-4111-8111-111111111111', '41111111-1111-4111-8111-111111111111', 'TD-2026-1', 'Première édition', 'active')
;
insert into projects.groups (id, edition_id, name)
values ('43111111-1111-4111-8111-111111111111', '42111111-1111-4111-8111-111111111111', 'CM2 Groupe A')
;
insert into students.students (id, organization_id, registration_number, first_name, last_name, birth_date)
values ('51111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'EPR-2026-0001', 'Élève', 'Démo', '2012-01-01')
;
insert into students.registrations (id, edition_id, student_id, status, required_documents_present, group_id, group_compatible)
values ('52111111-1111-4111-8111-111111111111', '42111111-1111-4111-8111-111111111111', '51111111-1111-4111-8111-111111111111', 'inscrit', true, '43111111-1111-4111-8111-111111111111', true)
;
insert into students.guardians (id, profile_id)
values ('54111111-1111-4111-8111-111111111111', '24111111-1111-4111-8111-111111111111')
;
insert into students.student_guardians (student_id, guardian_id, status, verified_at)
values ('51111111-1111-4111-8111-111111111111', '54111111-1111-4111-8111-111111111111', 'verifie', now())
;

commit;
