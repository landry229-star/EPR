begin;

create schema if not exists governance;
create schema if not exists pedagogy;
create schema if not exists hr;
create schema if not exists attendance;

create table governance.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  title text not null,
  meeting_type text not null default 'bureau',
  status text not null default 'preparee',
  held_at timestamptz,
  created_by uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_status_check check (status in ('preparee','convoquee','tenue','cloturee','archivee'))
);
create trigger governance_meetings_set_updated_at before update on governance.meetings for each row execute function core.set_updated_at();

create table governance.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references governance.meetings(id),
  profile_id uuid not null references identity.profiles(id),
  attendance_status text not null default 'present',
  created_at timestamptz not null default now(),
  constraint meeting_participants_unique unique (meeting_id, profile_id)
);

create table governance.minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references governance.meetings(id),
  status text not null default 'brouillon',
  validated_at timestamptz,
  validated_by uuid references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint minutes_meeting_unique unique (meeting_id),
  constraint minutes_status_check check (status in ('brouillon','soumis','valide','archive'))
);
create trigger governance_minutes_set_updated_at before update on governance.minutes for each row execute function core.set_updated_at();

create table governance.minutes_versions (
  id uuid primary key default gen_random_uuid(),
  minutes_id uuid not null references governance.minutes(id),
  version integer not null,
  content text not null,
  author_id uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  constraint minutes_versions_unique unique (minutes_id, version)
);

create table governance.decisions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references governance.meetings(id),
  decision_type text not null,
  title text not null,
  status text not null default 'proposee',
  motive text,
  created_by uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint decisions_status_check check (status in ('proposee','en_deliberation','adoptee','rejetee','archivee'))
);
create trigger governance_decisions_set_updated_at before update on governance.decisions for each row execute function core.set_updated_at();

create table governance.votes (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid not null references governance.decisions(id),
  vote_type text not null,
  status text not null default 'prepare',
  for_count integer not null default 0,
  against_count integer not null default 0,
  abstention_count integer not null default 0,
  present_member_count integer not null default 0,
  total_member_count integer not null default 0,
  president_tie_break boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint votes_type_check check (vote_type in ('ordinary','reinforced','removal','discipline')),
  constraint votes_status_check check (status in ('prepare','ouvert','ferme','annule')),
  constraint votes_counts_non_negative check (for_count >= 0 and against_count >= 0 and abstention_count >= 0 and present_member_count >= 0 and total_member_count >= 0)
);
create trigger governance_votes_set_updated_at before update on governance.votes for each row execute function core.set_updated_at();

create table governance.vote_participations (
  id uuid primary key default gen_random_uuid(),
  vote_id uuid not null references governance.votes(id),
  elector_profile_id uuid not null references identity.profiles(id),
  participated_at timestamptz not null default now(),
  constraint vote_participations_unique unique (vote_id, elector_profile_id)
);

create table governance.disciplinary_cases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  subject_profile_id uuid not null references identity.profiles(id),
  status text not null default 'signale',
  motive text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint disciplinary_status_check check (status in ('signale','examen','contradiction','decision','appel','cloture'))
);
create trigger governance_disciplinary_set_updated_at before update on governance.disciplinary_cases for each row execute function core.set_updated_at();

create table pedagogy.assessments (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  group_id uuid not null references projects.groups(id),
  title text not null,
  status text not null default 'brouillon',
  formula_version text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessments_status_check check (status in ('brouillon','active','cloturee','publiee','archivee'))
);
create trigger pedagogy_assessments_set_updated_at before update on pedagogy.assessments for each row execute function core.set_updated_at();

create table pedagogy.assessment_results (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references pedagogy.assessments(id),
  registration_id uuid not null references students.registrations(id),
  score numeric,
  version integer not null default 1,
  published_at timestamptz,
  created_by uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessment_results_unique unique (assessment_id, registration_id, version)
);
create trigger pedagogy_results_set_updated_at before update on pedagogy.assessment_results for each row execute function core.set_updated_at();

create table pedagogy.report_cards (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references students.registrations(id),
  status text not null default 'brouillon',
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint report_cards_status_check check (status in ('brouillon','valide','publie','archive'))
);
create trigger pedagogy_report_cards_set_updated_at before update on pedagogy.report_cards for each row execute function core.set_updated_at();

create table hr.instructors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references identity.profiles(id),
  instructor_type text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instructors_profile_unique unique (profile_id),
  constraint instructors_type_check check (instructor_type in ('internal','external'))
);
create trigger hr_instructors_set_updated_at before update on hr.instructors for each row execute function core.set_updated_at();

create table hr.instructor_assignments (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references hr.instructors(id),
  edition_id uuid not null references projects.editions(id),
  scope_type text not null,
  scope_id uuid not null,
  valid_from date not null,
  valid_until date,
  status text not null default 'active',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instructor_assignments_scope_check check (scope_type in ('edition','group')),
  constraint instructor_assignments_status_check check (status in ('active','terminee','revoquee','remplacee')),
  constraint instructor_assignments_validity_check check (valid_until is null or valid_until >= valid_from),
  constraint instructor_assignments_expiry_check check (status = 'active' or valid_until is not null)
);
create trigger hr_assignments_set_updated_at before update on hr.instructor_assignments for each row execute function core.set_updated_at();

create table hr.instructor_assignment_history (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references hr.instructor_assignments(id),
  status text not null,
  motive text,
  changed_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now()
);

create table attendance.sessions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  group_id uuid references projects.groups(id),
  title text not null,
  status text not null default 'planifiee',
  starts_at timestamptz,
  ends_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_sessions_status_check check (status in ('planifiee','ouverte','cloturee','archivee'))
);
create trigger attendance_sessions_set_updated_at before update on attendance.sessions for each row execute function core.set_updated_at();

create table attendance.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references attendance.sessions(id),
  participant_type text not null,
  participant_id uuid not null,
  status text not null,
  recorded_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_records_type_check check (participant_type in ('student','instructor','collaborator','member')),
  constraint attendance_records_status_check check (status in ('present','absent','retard','absence_justifiee','absence_injustifiee','excuse','non_enregistre')),
  constraint attendance_records_unique unique (session_id, participant_type, participant_id)
);
create trigger attendance_records_set_updated_at before update on attendance.attendance_records for each row execute function core.set_updated_at();

create table attendance.justifications (
  id uuid primary key default gen_random_uuid(),
  attendance_record_id uuid not null references attendance.attendance_records(id),
  submitted_by uuid not null references identity.profiles(id),
  status text not null default 'soumis',
  motive text,
  reviewer_id uuid references identity.profiles(id),
  decision_motive text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint attendance_justifications_status_check check (status in ('soumis','examen','accepte','rejete'))
);

create table attendance.record_history (
  id uuid primary key default gen_random_uuid(),
  attendance_record_id uuid not null references attendance.attendance_records(id),
  previous_status text not null,
  next_status text not null,
  motive text not null,
  changed_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now()
);

create index governance_meetings_org_idx on governance.meetings(organization_id, held_at);
create index governance_votes_decision_idx on governance.votes(decision_id);
create index pedagogy_assessment_results_lookup_idx on pedagogy.assessment_results(assessment_id, registration_id);
create index hr_assignments_lookup_idx on hr.instructor_assignments(instructor_id, edition_id, scope_type, scope_id, valid_until);
create index attendance_records_session_idx on attendance.attendance_records(session_id, participant_type, participant_id);
create index attendance_justifications_lookup_idx on attendance.justifications(attendance_record_id, status);

alter table governance.meetings enable row level security;
alter table governance.meeting_participants enable row level security;
alter table governance.minutes enable row level security;
alter table governance.minutes_versions enable row level security;
alter table governance.decisions enable row level security;
alter table governance.votes enable row level security;
alter table governance.vote_participations enable row level security;
alter table governance.disciplinary_cases enable row level security;
alter table pedagogy.assessments enable row level security;
alter table pedagogy.assessment_results enable row level security;
alter table pedagogy.report_cards enable row level security;
alter table hr.instructors enable row level security;
alter table hr.instructor_assignments enable row level security;
alter table hr.instructor_assignment_history enable row level security;
alter table attendance.sessions enable row level security;
alter table attendance.attendance_records enable row level security;
alter table attendance.justifications enable row level security;
alter table attendance.record_history enable row level security;

create policy governance_meetings_bureau_select on governance.meetings
for select to authenticated using (
  exists (
    select 1 from identity.user_roles r
    where r.profile_id = identity.auth_profile_id()
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'organization'
      and r.scope_id = governance.meetings.organization_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

create policy governance_minutes_bureau_select on governance.minutes
for select to authenticated using (
  exists (
    select 1 from governance.meetings m
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where m.id = governance.minutes.meeting_id
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'organization'
      and r.scope_id = m.organization_id
  )
);

create policy governance_votes_bureau_select on governance.votes
for select to authenticated using (
  exists (
    select 1 from governance.decisions d
    join governance.meetings m on m.id = d.meeting_id
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where d.id = governance.votes.decision_id
      and r.role_code in ('PRES','SG','TG','VP','ORG','BUR')
      and r.scope_type = 'organization'
      and r.scope_id = m.organization_id
  )
);

create policy pedagogy_results_instructor_or_org_select on pedagogy.assessment_results
for select to authenticated using (
  identity.has_role('ORG','edition',(
    select a.edition_id from pedagogy.assessments a where a.id = pedagogy.assessment_results.assessment_id
  ))
  or exists (
    select 1 from hr.instructor_assignments ia
    join hr.instructors i on i.id = ia.instructor_id
    join pedagogy.assessments a on a.id = pedagogy.assessment_results.assessment_id
    where i.profile_id = identity.auth_profile_id()
      and ia.edition_id = a.edition_id
      and ia.status = 'active'
      and (ia.valid_until is null or ia.valid_until >= current_date)
  )
);

create policy pedagogy_results_publication_update on pedagogy.assessment_results
for update to authenticated
using (
  identity.has_role('ORG','edition',(
    select a.edition_id from pedagogy.assessments a where a.id = pedagogy.assessment_results.assessment_id
  ))
)
with check (
  identity.has_role('ORG','edition',(
    select a.edition_id from pedagogy.assessments a where a.id = pedagogy.assessment_results.assessment_id
  ))
);

create policy hr_assignments_instructor_or_org_select on hr.instructor_assignments
for select to authenticated using (
  exists (
    select 1 from hr.instructors i
    where i.id = hr.instructor_assignments.instructor_id
      and i.profile_id = identity.auth_profile_id()
      and hr.instructor_assignments.status = 'active'
      and hr.instructor_assignments.valid_from <= current_date
      and (hr.instructor_assignments.valid_until is null or hr.instructor_assignments.valid_until >= current_date)
  )
  or identity.has_role('ORG','edition',hr.instructor_assignments.edition_id)
);

create policy attendance_sessions_bureau_or_affectation_select on attendance.sessions
for select to authenticated using (
  identity.has_role('ORG','edition',attendance.sessions.edition_id)
  or identity.has_role('ENC_I','group',attendance.sessions.group_id)
  or identity.has_role('ENC_E','group',attendance.sessions.group_id)
);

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

create policy attendance_record_history_insert on attendance.record_history
for insert to authenticated
with check (
  motive is not null and changed_by = identity.auth_profile_id()
);

create policy disciplinary_cases_no_default_select on governance.disciplinary_cases
for select to authenticated using (false);

grant usage on schema governance, pedagogy, hr, attendance to authenticated;
grant select on governance.meetings, governance.meeting_participants, governance.minutes, governance.minutes_versions, governance.decisions, governance.votes, governance.vote_participations to authenticated;
grant select on pedagogy.assessments, pedagogy.assessment_results, pedagogy.report_cards to authenticated;
grant select on hr.instructors, hr.instructor_assignments, hr.instructor_assignment_history to authenticated;
grant select on attendance.sessions, attendance.attendance_records, attendance.justifications, attendance.record_history to authenticated;

commit;
