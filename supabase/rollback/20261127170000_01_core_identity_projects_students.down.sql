begin;

drop view if exists students.active_guardian_links;

drop table if exists students.student_guardians cascade;
drop table if exists students.guardians cascade;
drop table if exists students.registrations cascade;
drop table if exists projects.group_members cascade;
drop table if exists students.students cascade;
drop table if exists projects.groups cascade;
drop table if exists projects.editions cascade;
drop table if exists projects.projects cascade;
drop table if exists identity.guardian_link_requests cascade;
drop table if exists identity.user_roles cascade;
drop table if exists identity.profiles cascade;
drop table if exists core.organizations cascade;

drop function if exists identity.has_role(text, text, uuid);
drop function if exists identity.auth_profile_id();
drop function if exists core.set_updated_at();

drop schema if exists students cascade;
drop schema if exists projects cascade;
drop schema if exists identity cascade;
drop schema if exists core cascade;

commit;
