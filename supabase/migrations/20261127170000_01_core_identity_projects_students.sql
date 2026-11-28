begin;

create extension if not exists pgcrypto;

create schema if not exists core;
create schema if not exists identity;
create schema if not exists projects;
create schema if not exists students;

create or replace function core.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table core.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  timezone text not null default 'Africa/Porto-Novo',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_slug_unique unique (slug),
  constraint organizations_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$')
);
create trigger organizations_set_updated_at before update on core.organizations for each row execute function core.set_updated_at();

create table identity.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null,
  organization_id uuid not null references core.organizations(id),
  display_name text not null,
  email text,
  phone text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_auth_user_unique unique (auth_user_id)
);
create trigger profiles_set_updated_at before update on identity.profiles for each row execute function core.set_updated_at();

create table identity.user_roles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references identity.profiles(id),
  role_code text not null,
  scope_type text not null,
  scope_id uuid not null,
  valid_from date not null,
  valid_until date,
  inherit_descendants boolean not null default false,
  created_by uuid references identity.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint user_roles_scope_check check (scope_type in ('organization','project','edition','group')),
  constraint user_roles_validity_check check (valid_until is null or valid_until >= valid_from),
  constraint user_roles_external_expiry_check check (
    role_code not in ('ENC_I','ENC_E','COL') or valid_until is not null
  ),
  constraint user_roles_scope_identity_unique unique (profile_id, role_code, scope_type, scope_id, valid_from)
);

create table identity.guardian_link_requests (
  id uuid primary key default gen_random_uuid(),
  requester_profile_id uuid not null references identity.profiles(id),
  student_id uuid not null,
  status text not null default 'demande',
  disagreement_detected boolean not null default false,
  official_proof_verified boolean not null default false,
  secure_invitation_approved boolean not null default false,
  administration_verified boolean not null default false,
  secretariat_notice_received boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guardian_link_status_check check (status in ('demande','verification','verifie','rejete','revoque'))
);
create trigger guardian_link_requests_set_updated_at before update on identity.guardian_link_requests for each row execute function core.set_updated_at();

create table projects.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  reference text not null,
  name text not null,
  status text not null default 'brouillon',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_organization_reference_unique unique (organization_id, reference),
  constraint projects_status_check check (status in ('brouillon','preparation','active','suspendu','termine','cloture_attente','cloture','archive'))
);
create trigger projects_set_updated_at before update on projects.projects for each row execute function core.set_updated_at();

create table projects.editions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects.projects(id),
  reference text not null,
  name text not null,
  status text not null default 'brouillon',
  starts_at timestamptz,
  ends_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint editions_project_reference_unique unique (project_id, reference),
  constraint editions_status_check check (status in ('brouillon','preparation','active','suspendue','terminee_attente_cloture','cloturee','archivee'))
);
create trigger editions_set_updated_at before update on projects.editions for each row execute function core.set_updated_at();

create table projects.groups (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  reference text,
  name text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger groups_set_updated_at before update on projects.groups for each row execute function core.set_updated_at();

create table students.students (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  registration_number text not null,
  first_name text not null,
  last_name text not null,
  birth_date date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_registration_number_unique unique (organization_id, registration_number)
);
create trigger students_set_updated_at before update on students.students for each row execute function core.set_updated_at();

create table projects.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references projects.groups(id),
  student_registration_id uuid not null,
  valid_from date not null,
  valid_until date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint group_members_validity_check check (valid_until is null or valid_until >= valid_from)
);

create table students.registrations (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  student_id uuid not null references students.students(id),
  status text not null default 'brouillon',
  duplicate_confirmed boolean not null default false,
  required_documents_present boolean not null default false,
  group_id uuid references projects.groups(id),
  group_compatible boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint registrations_edition_student_unique unique (edition_id, student_id),
  constraint registrations_status_check check (status in ('brouillon','pieces_attendues','validation','inscrit','rejetee','annulee'))
);
create trigger registrations_set_updated_at before update on students.registrations for each row execute function core.set_updated_at();

alter table projects.group_members
  add constraint group_members_registration_fk
  foreign key (student_registration_id) references students.registrations(id);

create table students.guardians (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guardians_profile_unique unique (profile_id)
);
create trigger guardians_set_updated_at before update on students.guardians for each row execute function core.set_updated_at();

create table students.student_guardians (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students.students(id),
  guardian_id uuid not null references students.guardians(id),
  status text not null default 'demande',
  deleted_at timestamptz,
  verified_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_guardians_status_check check (status in ('demande','verification','verifie','rejete','revoque'))
);
create trigger student_guardians_set_updated_at before update on students.student_guardians for each row execute function core.set_updated_at();

create unique index student_guardians_one_active_idx
on students.student_guardians(student_id)
where status = 'verifie' and revoked_at is null;

create or replace view students.active_guardian_links as
select *
from students.student_guardians
where status = 'verifie'
  and revoked_at is null
;

alter table identity.guardian_link_requests
  add constraint guardian_link_requests_student_fk
  foreign key (student_id) references students.students(id);

create index identity_user_roles_lookup_idx on identity.user_roles(profile_id, role_code, scope_type, scope_id, valid_from, valid_until);
create index projects_editions_project_idx on projects.editions(project_id);
create index projects_groups_edition_idx on projects.groups(edition_id);
create index students_registrations_edition_idx on students.registrations(edition_id);
create index students_registrations_student_idx on students.registrations(student_id);
create index student_guardians_student_status_idx on students.student_guardians(student_id, status);

create or replace function identity.auth_profile_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, identity
as $$
  select p.id
  from identity.profiles p
  where p.auth_user_id = auth.uid()
    and p.deleted_at is null
  limit 1;
$$;

create or replace function identity.has_role(role text, scope_type text, scope_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, identity
as $$
  select exists (
    select 1
    from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code = role
      and r.scope_type = scope_type
      and r.scope_id = scope_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  );
$$;

alter table core.organizations enable row level security;
alter table identity.profiles enable row level security;
alter table identity.user_roles enable row level security;
alter table identity.guardian_link_requests enable row level security;
alter table projects.projects enable row level security;
alter table projects.editions enable row level security;
alter table projects.groups enable row level security;
alter table projects.group_members enable row level security;
alter table students.students enable row level security;
alter table students.registrations enable row level security;
alter table students.guardians enable row level security;
alter table students.student_guardians enable row level security;

create policy organizations_select_authenticated on core.organizations
for select to authenticated
using (exists (select 1 from identity.profiles p where p.auth_user_id = auth.uid() and p.organization_id = core.organizations.id and p.deleted_at is null));

create policy profiles_select_self_or_bureau on identity.profiles
for select to authenticated
using (
  auth_user_id = auth.uid()
  or exists (
    select 1 from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG')
      and r.scope_type = 'organization'
      and r.scope_id = identity.profiles.organization_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

create policy user_roles_select_self_or_bureau on identity.user_roles
for select to authenticated
using (
  profile_id = identity.auth_profile_id()
  or identity.has_role('PRES','organization', (
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('SG','organization', (
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
);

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

create policy editions_update_organizer on projects.editions
for update to authenticated
using (
  identity.has_role('ORG','edition',projects.editions.id)
  or identity.has_role('PRES','organization',(
    select p.organization_id from projects.projects p where p.id = projects.editions.project_id
  ))
)
with check (
  identity.has_role('ORG','edition',projects.editions.id)
  or identity.has_role('PRES','organization',(
    select p.organization_id from projects.projects p where p.id = projects.editions.project_id
  ))
);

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

create policy guardian_links_select_self_or_admin on students.student_guardians
for select to authenticated
using (
  guardian_id in (
    select g.id from students.guardians g where g.profile_id = identity.auth_profile_id()
  )
  or identity.has_role('ORG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('PRES','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('SG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
);

create policy groups_select_member on projects.groups
for select to authenticated
using (
  identity.has_role('ORG','edition',projects.groups.edition_id)
  or identity.has_role('ENC_I','group',projects.groups.id)
  or identity.has_role('ENC_E','group',projects.groups.id)
);

create policy guardian_requests_select_self_or_admin on identity.guardian_link_requests
for select to authenticated
using (
  requester_profile_id = identity.auth_profile_id()
  or identity.has_role('ORG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('PRES','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('SG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
);

grant usage on schema core, identity, projects, students to authenticated;
grant select on core.organizations, identity.profiles, identity.user_roles, identity.guardian_link_requests to authenticated;
grant select on projects.projects, projects.editions, projects.groups, projects.group_members to authenticated;
grant select on students.students, students.registrations, students.guardians, students.student_guardians to authenticated;

grant usage on schema core, identity, projects, students to anon;

drop policy if exists guardian_links_select_self_or_admin on students.student_guardians;
create policy guardian_links_select_self_or_admin on students.student_guardians
for select to authenticated
using (
  guardian_id in (
    select g.id from students.guardians g where g.profile_id = identity.auth_profile_id()
  )
  or identity.has_role('ORG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('PRES','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
  or identity.has_role('SG','organization',(
    select organization_id from identity.profiles where id = identity.auth_profile_id()
  ))
);

commit;
