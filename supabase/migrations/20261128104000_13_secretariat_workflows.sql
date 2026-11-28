begin;

alter table governance.meetings
  add column location text,
  add column agenda text;
alter table governance.meetings
  drop constraint if exists meetings_status_check;
alter table governance.meetings
  add constraint meetings_status_check
  check (status in ('preparee','convoquee','tenue','cloturee','archivee','annulee'));

alter table governance.decisions
  add column reference text,
  add column assigned_to uuid references identity.profiles(id),
  add column due_at timestamptz,
  add column execution_status text not null default 'a_suivre',
  add column execution_evidence text,
  add column executed_at timestamptz;
alter table governance.decisions
  add constraint governance_decision_execution_status_check
  check (execution_status in ('a_suivre','en_cours','executee','archivee'));

alter table communication.parent_requests
  add column organization_id uuid references core.organizations(id);
alter table communication.parent_requests
  drop constraint if exists communication_parent_request_status_check;
alter table communication.parent_requests
  add constraint communication_parent_request_status_check
  check (status in ('recu','en_traitement','complement_demande','traite','rejete'));
update communication.parent_requests request
set organization_id = profile.organization_id
from identity.profiles profile
where profile.id = request.requester_profile_id
  and request.organization_id is null;

alter table documents.documents
  add column organization_id uuid references core.organizations(id),
  add column description text,
  add column confidentiality text not null default 'internal';
alter table documents.documents
  add constraint documents_confidentiality_check
  check (confidentiality in ('internal','restricted','finance','hr','discipline'));
alter table governance.minutes_versions
  add column idempotency_key uuid,
  add column save_action text;
create unique index governance_minutes_versions_idempotency_idx
  on governance.minutes_versions(idempotency_key)
  where idempotency_key is not null;

create table governance.meeting_events (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references governance.meetings(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  request_payload jsonb not null default '{}'::jsonb,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint governance_meeting_event_action_check check (action in ('created','updated','convened','cancelled','held'))
);

create table governance.decision_events (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid not null references governance.decisions(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  request_payload jsonb not null default '{}'::jsonb,
  previous_status text,
  new_status text not null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint governance_decision_event_action_check check (action in ('created','assigned','started','executed','reopened','archived'))
);

create table communication.parent_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references communication.parent_requests(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  request_payload jsonb not null default '{}'::jsonb,
  previous_status text,
  new_status text not null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint parent_request_event_action_check check (action in ('assigned','started','complement_requested','responded','treated','rejected'))
);

create table documents.archive_events (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents.documents(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  request_payload jsonb not null default '{}'::jsonb,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint document_archive_event_action_check check (action in ('created','version_added','classified','restricted','archived'))
);

create index governance_meeting_events_meeting_created_idx on governance.meeting_events(meeting_id, created_at);
create index governance_decision_events_decision_created_idx on governance.decision_events(decision_id, created_at);
create index communication_parent_events_request_created_idx on communication.parent_request_events(request_id, created_at);
create index documents_archive_events_document_created_idx on documents.archive_events(document_id, created_at);
create index communication_parent_requests_org_status_idx on communication.parent_requests(organization_id, status, created_at desc);
create index documents_org_confidentiality_idx on documents.documents(organization_id, confidentiality, status);

alter table governance.meeting_events enable row level security;
alter table governance.decision_events enable row level security;
alter table communication.parent_request_events enable row level security;
alter table documents.archive_events enable row level security;
grant select on governance.meeting_participants, governance.meeting_events,
  governance.decisions, governance.decision_events to authenticated;
grant select on communication.parent_request_events to authenticated;
grant select on documents.archive_events to authenticated;

create policy governance_meeting_participants_sg_read
on governance.meeting_participants
for select to authenticated
using (
  exists (
    select 1 from governance.meetings meeting
    where meeting.id = governance.meeting_participants.meeting_id
      and identity.has_role('SG','organization',meeting.organization_id)
  )
);

create policy governance_minutes_versions_sg_read
on governance.minutes_versions
for select to authenticated
using (
  exists (
    select 1
    from governance.minutes minutes
    join governance.meetings meeting on meeting.id = minutes.meeting_id
    where minutes.id = governance.minutes_versions.minutes_id
      and meeting.deleted_at is null
      and identity.has_role('SG','organization',meeting.organization_id)
  )
);

create policy governance_decisions_sg_read
on governance.decisions
for select to authenticated
using (
  deleted_at is null
  and exists (
    select 1 from governance.meetings meeting
    where meeting.id = governance.decisions.meeting_id
      and identity.has_role('SG','organization',meeting.organization_id)
  )
);

create policy governance_decision_events_sg_read
on governance.decision_events
for select to authenticated
using (
  exists (
    select 1 from governance.decisions decision
    join governance.meetings meeting on meeting.id = decision.meeting_id
    where decision.id = governance.decision_events.decision_id
      and identity.has_role('SG','organization',meeting.organization_id)
  )
);

create policy governance_meeting_events_sg_read
on governance.meeting_events
for select to authenticated
using (
  exists (
    select 1 from governance.meetings meeting
    where meeting.id = governance.meeting_events.meeting_id
      and identity.has_role('SG','organization',meeting.organization_id)
  )
);

create policy communication_parent_requests_sg_read
on communication.parent_requests
for select to authenticated
using (
  organization_id is not null
  and identity.has_role('SG','organization',communication.parent_requests.organization_id)
);

create policy communication_parent_request_events_sg_read
on communication.parent_request_events
for select to authenticated
using (
  exists (
    select 1 from communication.parent_requests request
    where request.id = communication.parent_request_events.request_id
      and request.organization_id is not null
      and identity.has_role('SG','organization',request.organization_id)
  )
);

create policy documents_sg_organization_read
on documents.documents
for select to authenticated
using (
  organization_id is not null
  and confidentiality in ('internal','restricted')
  and identity.has_role('SG','organization',documents.documents.organization_id)
);

create policy document_versions_sg_organization_read
on documents.document_versions
for select to authenticated
using (
  exists (
    select 1 from documents.documents document
    where document.id = documents.document_versions.document_id
      and document.organization_id is not null
      and document.confidentiality in ('internal','restricted')
      and identity.has_role('SG','organization',document.organization_id)
  )
);

create policy epr_documents_sg_organization_read
on storage.objects
for select to authenticated
using (
  bucket_id = 'epr-documents'
  and exists (
    select 1 from documents.document_versions version
    join documents.documents document on document.id = version.document_id
    where version.storage_path = storage.objects.name
      and document.organization_id is not null
      and document.confidentiality in ('internal','restricted')
      and identity.has_role('SG','organization',document.organization_id)
  )
);

create policy epr_documents_sg_organization_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'epr-documents'
  and exists (
    select 1
    from documents.documents document
    where storage.objects.name like
      'org/' || document.organization_id::text || '/doc/' || document.id::text || '/%'
      and document.organization_id is not null
      and document.confidentiality in ('internal','restricted')
      and document.status <> 'archive'
      and identity.has_role('SG','organization',document.organization_id)
  )
);

create policy epr_documents_sg_orphan_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'epr-documents'
  and exists (
    select 1
    from documents.documents document
    where storage.objects.name like
      'org/' || document.organization_id::text || '/doc/' || document.id::text || '/%'
      and document.organization_id is not null
      and document.confidentiality in ('internal','restricted')
      and identity.has_role('SG','organization',document.organization_id)
      and not exists (
        select 1 from documents.document_versions version
        where version.storage_path = storage.objects.name
      )
  )
);

create policy documents_archive_events_sg_read
on documents.archive_events
for select to authenticated
using (
  exists (
    select 1 from documents.documents document
    where document.id = documents.archive_events.document_id
      and document.organization_id is not null
      and document.confidentiality in ('internal','restricted')
      and identity.has_role('SG','organization',document.organization_id)
  )
);

create or replace function governance.manage_meeting(
  target_organization_id uuid,
  target_meeting_id uuid,
  target_action text,
  target_title text,
  target_type text,
  target_held_at timestamptz,
  target_location text,
  target_agenda text,
  target_participant_ids uuid[],
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, governance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  meeting_id uuid;
  meeting_row governance.meetings%rowtype;
  event_row governance.meeting_events%rowtype;
  next_status text;
  participant_id uuid;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null
     or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_action not in ('create','update','convene','cancel','held')
     or length(btrim(coalesce(target_title,''))) not between 3 and 180
     or coalesce(target_type,'') not in ('bureau','assemblee','extraordinaire','autre')
     or length(btrim(coalesce(target_agenda,''))) > 6000
     or length(btrim(coalesce(target_location,''))) > 240 then
    raise exception 'Informations de réunion invalides.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from governance.meeting_events where idempotency_key = target_idempotency_key;
  if found then
    if event_row.request_payload = jsonb_build_object(
      'organization_id',target_organization_id,'meeting_id',target_meeting_id,'action',target_action,
      'title',btrim(target_title),'type',target_type,'held_at',target_held_at,
      'location',nullif(btrim(target_location),''),'agenda',nullif(btrim(target_agenda),''),
      'participants',to_jsonb(coalesce(target_participant_ids,'{}'::uuid[]))
    ) then
      return event_row.meeting_id;
    end if;
    raise exception 'Clé de réunion déjà utilisée.' using errcode = '23505';
  end if;

  if target_action = 'create' then
    if target_meeting_id is not null then
      raise exception 'Une nouvelle réunion ne doit pas fournir d’identifiant.' using errcode = '22023';
    end if;
    meeting_id := gen_random_uuid();
    insert into governance.meetings (
      id, organization_id, title, meeting_type, held_at, location, agenda, status, created_by
    ) values (
      meeting_id, target_organization_id, btrim(target_title), target_type, target_held_at,
      nullif(btrim(target_location),''), nullif(btrim(target_agenda),''), 'preparee', actor_profile_id
    );
    next_status := 'preparee';
  else
    select * into meeting_row
    from governance.meetings
    where id = target_meeting_id and organization_id = target_organization_id and deleted_at is null
    for update;
    if not found then raise exception 'Réunion introuvable.' using errcode = '42501'; end if;
    if target_action = 'update' and meeting_row.status not in ('preparee','convoquee') then
      raise exception 'Une réunion tenue ne peut plus être modifiée.' using errcode = '22023';
    end if;
    if target_action = 'convene' and meeting_row.status <> 'preparee' then
      raise exception 'Seule une réunion préparée peut être convoquée.' using errcode = '22023';
    end if;
    if target_action = 'cancel' and meeting_row.status not in ('preparee','convoquee') then
      raise exception 'Cette réunion ne peut plus être annulée.' using errcode = '22023';
    end if;
    if target_action = 'held' and meeting_row.status <> 'convoquee' then
      raise exception 'Seule une réunion convoquée peut être marquée comme tenue.' using errcode = '22023';
    end if;
    meeting_id := meeting_row.id;
    next_status := case target_action when 'convene' then 'convoquee' when 'cancel' then 'annulee' when 'held' then 'tenue' else meeting_row.status end;
    update governance.meetings
    set title = btrim(target_title), meeting_type = target_type, held_at = target_held_at,
        location = nullif(btrim(target_location),''), agenda = nullif(btrim(target_agenda),''),
        status = next_status
    where id = meeting_id;
  end if;

  if target_action in ('create','update') then
    delete from governance.meeting_participants participant where participant.meeting_id = meeting_id;
    foreach participant_id in array coalesce(target_participant_ids, '{}'::uuid[]) loop
      if not exists (
        select 1 from identity.profiles p
        where p.id = participant_id and p.organization_id = target_organization_id and p.deleted_at is null
      ) then raise exception 'Un participant ne relève pas de cette organisation.' using errcode = '22023'; end if;
      insert into governance.meeting_participants(meeting_id,profile_id) values (meeting_id,participant_id)
      on conflict (meeting_id,profile_id) do nothing;
    end loop;
  end if;

  insert into governance.meeting_events(meeting_id,actor_profile_id,action,message,request_payload,idempotency_key)
  values (
    meeting_id,actor_profile_id,
    case target_action when 'create' then 'created' when 'update' then 'updated' when 'convene' then 'convened' when 'held' then 'held' else 'cancelled' end,
    btrim(target_title),
    jsonb_build_object(
      'organization_id',target_organization_id,'meeting_id',target_meeting_id,'action',target_action,
      'title',btrim(target_title),'type',target_type,'held_at',target_held_at,
      'location',nullif(btrim(target_location),''),'agenda',nullif(btrim(target_agenda),''),
      'participants',to_jsonb(coalesce(target_participant_ids,'{}'::uuid[]))
    ),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'governance.meeting.'||target_action,'governance.meeting',meeting_id,target_idempotency_key,jsonb_build_object('organization_id',target_organization_id,'status',next_status));

  if target_action = 'convene' then
    for participant_id in select participant.profile_id from governance.meeting_participants participant where participant.meeting_id = meeting_id loop
      insert into notifications.notifications(recipient_profile_id,category,title,body)
      values(participant_id,'governance','Convocation à une réunion',btrim(target_title)||' · '||coalesce(target_held_at::text,'date à confirmer'));
    end loop;
  end if;
  return meeting_id;
end;
$$;

create or replace function governance.save_minutes(
  target_organization_id uuid,
  target_meeting_id uuid,
  target_action text,
  target_content text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, governance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  meeting_row governance.meetings%rowtype;
  minutes_row governance.minutes%rowtype;
  existing_version governance.minutes_versions%rowtype;
  minutes_id uuid;
  next_version integer;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_action not in ('save','submit') or length(btrim(coalesce(target_content,''))) not between 20 and 40000 then
    raise exception 'Le contenu du procès-verbal est invalide.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_version from governance.minutes_versions where idempotency_key = target_idempotency_key;
  if found then
    if existing_version.content = btrim(target_content)
       and existing_version.author_id = actor_profile_id
       and existing_version.save_action = target_action then
      return existing_version.minutes_id;
    end if;
    raise exception 'Cette clé de procès-verbal a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into meeting_row
  from governance.meetings
  where id = target_meeting_id and organization_id = target_organization_id and deleted_at is null;
  if not found or meeting_row.status not in ('tenue','cloturee') then
    raise exception 'Le procès-verbal ne peut être modifié que pour une réunion tenue.' using errcode = '22023';
  end if;

  select * into minutes_row from governance.minutes where meeting_id = target_meeting_id and deleted_at is null for update;
  if found then
    if minutes_row.status in ('valide','archive') then
      raise exception 'Un procès-verbal validé est immuable.' using errcode = '42501';
    end if;
    minutes_id := minutes_row.id;
  else
    minutes_id := gen_random_uuid();
    insert into governance.minutes(id,meeting_id,status) values(minutes_id,target_meeting_id,'brouillon');
  end if;

  select coalesce(max(version),0)+1 into next_version
  from governance.minutes_versions version_row
  where version_row.minutes_id = save_minutes.minutes_id;
  insert into governance.minutes_versions(minutes_id,version,content,author_id,idempotency_key,save_action)
  values(minutes_id,next_version,btrim(target_content),actor_profile_id,target_idempotency_key,target_action);
  if target_action = 'submit' then
    update governance.minutes set status = 'soumis' where id = minutes_id;
  else
    update governance.minutes set status = 'brouillon' where id = minutes_id;
  end if;
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'governance.minutes.'||target_action,'governance.minutes',minutes_id,target_idempotency_key,jsonb_build_object('version',next_version,'meeting_id',target_meeting_id));
  if target_action = 'submit' then
    insert into notifications.notifications(recipient_profile_id,category,title,body)
    select p.id,'governance','Procès-verbal à valider','Un procès-verbal a été soumis pour validation.'
    from identity.user_roles role_row
    join identity.profiles p on p.id = role_row.profile_id
    where p.organization_id = target_organization_id
      and p.deleted_at is null
      and role_row.role_code = 'PRES'
      and role_row.scope_type = 'organization'
      and role_row.scope_id = target_organization_id
      and role_row.deleted_at is null
      and role_row.valid_from <= current_date
      and (role_row.valid_until is null or role_row.valid_until >= current_date);
  end if;
  return minutes_id;
end;
$$;

create or replace function governance.manage_decision(
  target_organization_id uuid,
  target_decision_id uuid,
  target_meeting_id uuid,
  target_action text,
  target_title text,
  target_type text,
  target_assigned_to uuid,
  target_due_at timestamptz,
  target_evidence text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, governance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  decision_row governance.decisions%rowtype;
  event_row governance.decision_events%rowtype;
  decision_id uuid;
  reference text;
  next_execution_status text;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_action not in ('create','assign','start','execute','reopen','archive')
     or (target_action in ('create','assign') and length(btrim(coalesce(target_title,''))) not between 3 and 500)
     or length(btrim(coalesce(target_evidence,''))) > 4000 then
    raise exception 'Données de décision invalides.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from governance.decision_events where idempotency_key = target_idempotency_key;
  if found then
    if event_row.request_payload = jsonb_build_object(
      'organization_id',target_organization_id,'decision_id',target_decision_id,'meeting_id',target_meeting_id,
      'action',target_action,'title',nullif(btrim(target_title),''),'type',target_type,
      'assigned_to',target_assigned_to,'due_at',target_due_at,'evidence',nullif(btrim(target_evidence),'')
    ) then return event_row.decision_id; end if;
    raise exception 'Cette clé de décision a déjà été utilisée.' using errcode = '23505';
  end if;

  if target_action = 'create' then
    if not exists (
      select 1 from governance.meetings m join governance.minutes minutes on minutes.meeting_id = m.id
      join governance.minutes_versions version on version.minutes_id = minutes.id
      where m.id = target_meeting_id and m.organization_id = target_organization_id
        and minutes.status in ('soumis','valide','archive')
    ) then raise exception 'Une décision doit provenir d’un procès-verbal soumis.' using errcode = '22023'; end if;
    decision_id := gen_random_uuid();
    reference := 'DEC-'||upper(substr(replace(decision_id::text,'-',''),1,12));
    insert into governance.decisions(id,meeting_id,decision_type,title,status,created_by,reference)
    values(decision_id,target_meeting_id,target_type,btrim(target_title),'proposee',actor_profile_id,reference);
    next_execution_status := 'a_suivre';
  else
    select d.* into decision_row
    from governance.decisions d
    join governance.meetings m on m.id = d.meeting_id
    where d.id = target_decision_id and m.organization_id = target_organization_id and d.deleted_at is null
    for update of d;
    if not found then raise exception 'Décision introuvable.' using errcode = '42501'; end if;
    decision_id := decision_row.id;
    next_execution_status := decision_row.execution_status;
    if target_action = 'assign' then
      if target_assigned_to is null or not exists (
        select 1 from identity.profiles p
        where p.id = target_assigned_to and p.organization_id = target_organization_id and p.deleted_at is null
      ) then raise exception 'Responsable invalide.' using errcode = '22023'; end if;
      update governance.decisions set assigned_to=target_assigned_to,due_at=target_due_at,title=btrim(target_title) where id=decision_id;
    elsif target_action = 'start' then
      if decision_row.status <> 'adoptee' or decision_row.execution_status <> 'a_suivre' then
        raise exception 'Seule une décision adoptée à suivre peut démarrer.' using errcode = '22023';
      end if;
      next_execution_status := 'en_cours';
      update governance.decisions set execution_status=next_execution_status where id=decision_id;
    elsif target_action = 'execute' then
      if decision_row.status <> 'adoptee' or decision_row.execution_status not in ('a_suivre','en_cours')
         or length(btrim(coalesce(target_evidence,''))) < 5 then
        raise exception 'Une décision adoptée et une preuve d’exécution sont requises.' using errcode = '22023';
      end if;
      next_execution_status := 'executee';
      update governance.decisions set execution_status=next_execution_status,execution_evidence=btrim(target_evidence),executed_at=now() where id=decision_id;
    elsif target_action = 'reopen' then
      if decision_row.execution_status <> 'executee' then raise exception 'Seule une décision exécutée peut être rouverte.' using errcode = '22023'; end if;
      next_execution_status := 'en_cours';
      update governance.decisions set execution_status=next_execution_status,executed_at=null where id=decision_id;
    elsif target_action = 'archive' then
      if decision_row.execution_status <> 'executee' then raise exception 'Seule une décision exécutée peut être archivée.' using errcode = '22023'; end if;
      next_execution_status := 'archivee';
      update governance.decisions set execution_status=next_execution_status where id=decision_id;
    end if;
  end if;

  insert into governance.decision_events(decision_id,actor_profile_id,action,message,request_payload,previous_status,new_status,idempotency_key)
  values(
    decision_id,actor_profile_id,
    case target_action when 'assign' then 'assigned' when 'start' then 'started' when 'execute' then 'executed' when 'reopen' then 'reopened' when 'archive' then 'archived' else target_action end,
    coalesce(nullif(btrim(target_evidence),''),nullif(btrim(target_title),''),'Mise à jour'),
    jsonb_build_object(
      'organization_id',target_organization_id,'decision_id',target_decision_id,'meeting_id',target_meeting_id,
      'action',target_action,'title',nullif(btrim(target_title),''),'type',target_type,
      'assigned_to',target_assigned_to,'due_at',target_due_at,'evidence',nullif(btrim(target_evidence),'')
    ),
    case when target_action='create' then null else decision_row.execution_status end,
    next_execution_status,target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'governance.decision.'||target_action,'governance.decision',decision_id,target_idempotency_key,jsonb_build_object('status',next_execution_status,'assigned_to',target_assigned_to));
  if target_assigned_to is not null and target_assigned_to <> actor_profile_id then
    insert into notifications.notifications(recipient_profile_id,category,title,body)
    values(target_assigned_to,'governance','Décision à suivre','Une décision vous a été attribuée.');
  end if;
  return decision_id;
end;
$$;

create or replace function communication.manage_parent_request(
  target_request_id uuid,
  target_organization_id uuid,
  target_action text,
  target_assigned_to uuid,
  target_message text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, communication, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  request_row communication.parent_requests%rowtype;
  event_row communication.parent_request_events%rowtype;
  previous_status text;
  next_status text;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_action not in ('assign','start','complement_requested','respond','treated','rejected')
     or length(btrim(coalesce(target_message,''))) not between 3 and 4000 then
    raise exception 'Action ou réponse invalide.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from communication.parent_request_events where idempotency_key=target_idempotency_key;
  if found then
    if event_row.request_payload = jsonb_build_object(
      'request_id',target_request_id,'organization_id',target_organization_id,'action',target_action,
      'assigned_to',target_assigned_to,'message',btrim(target_message)
    ) then return event_row.request_id; end if;
    raise exception 'Cette clé de demande a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into request_row from communication.parent_requests
  where id=target_request_id and organization_id=target_organization_id
  for update;
  if not found then raise exception 'Demande introuvable.' using errcode = '42501'; end if;
  previous_status := request_row.status;
  next_status := previous_status;

  if target_action = 'assign' then
    if target_assigned_to is null or not exists (
      select 1 from identity.profiles p where p.id=target_assigned_to and p.organization_id=target_organization_id and p.deleted_at is null
    ) then raise exception 'Responsable invalide.' using errcode = '22023'; end if;
    update communication.parent_requests set assigned_to=target_assigned_to,motive=btrim(target_message) where id=target_request_id;
  elsif target_action in ('start','complement_requested','respond','treated','rejected') then
    if request_row.assigned_to is not null and request_row.assigned_to <> actor_profile_id then
      raise exception 'Cette demande est attribuée à une autre personne.' using errcode = '42501';
    end if;
    if target_action = 'start' and previous_status <> 'recu' then raise exception 'Cette demande est déjà prise en charge.' using errcode = '22023'; end if;
    if target_action = 'complement_requested' and previous_status <> 'en_traitement' then raise exception 'La demande doit être en cours de traitement.' using errcode = '22023'; end if;
    if target_action = 'respond' and previous_status <> 'complement_demande' then raise exception 'Aucun complément n’est attendu pour cette demande.' using errcode = '22023'; end if;
    if target_action in ('treated','rejected') and previous_status not in ('en_traitement','recu') then raise exception 'État de demande incompatible.' using errcode = '22023'; end if;
    next_status := case target_action when 'start' then 'en_traitement' when 'complement_requested' then 'complement_demande' when 'treated' then 'traite' when 'rejected' then 'rejete' else 'en_traitement' end;
    update communication.parent_requests
    set status=next_status,
        motive=btrim(target_message),
        assigned_to=case when target_action='start' then coalesce(assigned_to,actor_profile_id) else assigned_to end
    where id=target_request_id;
  end if;

  insert into communication.parent_request_events(request_id,actor_profile_id,action,message,request_payload,previous_status,new_status,idempotency_key)
  values(
    target_request_id,actor_profile_id,
    case target_action when 'assign' then 'assigned' when 'respond' then 'responded' else target_action end,
    btrim(target_message),
    jsonb_build_object('request_id',target_request_id,'organization_id',target_organization_id,'action',target_action,'assigned_to',target_assigned_to,'message',btrim(target_message)),
    previous_status,next_status,target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,motive,payload_redacted)
  values(actor_profile_id,'communication.parent_request.'||target_action,'communication.parent_request',target_request_id,target_idempotency_key,btrim(target_message),jsonb_build_object('previous_status',previous_status,'new_status',next_status));
  insert into notifications.notifications(recipient_profile_id,category,title,body)
  values(request_row.requester_profile_id,'communication','Mise à jour de votre demande','Le statut de votre demande administrative a été mis à jour : '||next_status||'.');
  return target_request_id;
end;
$$;

create or replace function documents.manage_archive_document(
  target_document_id uuid,
  target_organization_id uuid,
  target_action text,
  target_category text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, documents, identity, audit
as $$
declare
  actor_profile_id uuid;
  document_row documents.documents%rowtype;
  event_row documents.archive_events%rowtype;
  payload jsonb;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_action not in ('classify','restrict','archive')
     or length(btrim(coalesce(target_category,''))) not between 2 and 80 then
    raise exception 'Catégorie ou action invalide.' using errcode = '22023';
  end if;
  payload := jsonb_build_object(
    'document_id',target_document_id,'organization_id',target_organization_id,
    'action',target_action,'category',btrim(target_category)
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from documents.archive_events where idempotency_key=target_idempotency_key;
  if found then
    if event_row.request_payload = payload then return event_row.document_id; end if;
    raise exception 'Cette clé de document a déjà été utilisée.' using errcode = '23505';
  end if;
  select * into document_row from documents.documents
  where id=target_document_id
    and organization_id=target_organization_id
    and confidentiality in ('internal','restricted')
    and deleted_at is null
  for update;
  if not found then raise exception 'Document indisponible dans cette organisation.' using errcode = '42501'; end if;
  if target_action = 'archive' and document_row.status = 'archive' then
    raise exception 'Le document est déjà archivé.' using errcode = '22023';
  end if;
  if target_action = 'archive' then
    update documents.documents set status='archive' where id=target_document_id;
  elsif target_action = 'restrict' then
    update documents.documents set confidentiality='restricted' where id=target_document_id;
  else
    update documents.documents set category=btrim(target_category) where id=target_document_id;
  end if;
  insert into documents.archive_events(document_id,actor_profile_id,action,message,request_payload,idempotency_key)
  values(target_document_id,actor_profile_id,
    case target_action when 'classify' then 'classified' when 'restrict' then 'restricted' else 'archived' end,
    btrim(target_category),payload,target_idempotency_key);
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'documents.archive.'||target_action,'documents.document',target_document_id,target_idempotency_key,jsonb_build_object('category',btrim(target_category)));
  return target_document_id;
end;
$$;

create or replace function documents.create_archive_document(
  target_organization_id uuid,
  target_name text,
  target_category text,
  target_description text,
  target_confidentiality text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, documents, identity, audit
as $$
declare
  actor_profile_id uuid;
  document_id uuid;
  event_row documents.archive_events%rowtype;
  payload jsonb;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(target_name,''))) not between 2 and 180
     or length(btrim(coalesce(target_category,''))) not between 2 and 80
     or length(btrim(coalesce(target_description,''))) > 2000
     or coalesce(target_confidentiality,'') not in ('internal','restricted') then
    raise exception 'Métadonnées de document invalides.' using errcode = '22023';
  end if;
  payload := jsonb_build_object(
    'organization_id',target_organization_id,'name',btrim(target_name),
    'category',btrim(target_category),'description',nullif(btrim(target_description),''),
    'confidentiality',target_confidentiality
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from documents.archive_events where idempotency_key=target_idempotency_key;
  if found then
    if event_row.request_payload = payload then return event_row.document_id; end if;
    raise exception 'Cette clé de document a déjà été utilisée.' using errcode = '23505';
  end if;

  document_id := gen_random_uuid();
  insert into documents.documents(id,organization_id,name,category,description,confidentiality,owner_profile_id)
  values(document_id,target_organization_id,btrim(target_name),btrim(target_category),
    nullif(btrim(target_description),''),target_confidentiality,actor_profile_id);
  insert into documents.archive_events(document_id,actor_profile_id,action,message,request_payload,idempotency_key)
  values(document_id,actor_profile_id,'created',btrim(target_name),payload,target_idempotency_key);
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'documents.archive.create','documents.document',document_id,target_idempotency_key,
    jsonb_build_object('organization_id',target_organization_id,'category',btrim(target_category),'confidentiality',target_confidentiality));
  return document_id;
end;
$$;

create or replace function documents.add_archive_version(
  target_document_id uuid,
  target_organization_id uuid,
  target_storage_path text,
  target_size_bytes bigint,
  target_mime_type text,
  target_sha256 text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, documents, identity, audit
as $$
declare
  actor_profile_id uuid;
  version_id uuid;
  next_version integer;
  document_row documents.documents%rowtype;
  event_row documents.archive_events%rowtype;
  payload jsonb;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('SG','organization',target_organization_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_storage_path not like
       'org/' || target_organization_id::text || '/doc/' || target_document_id::text || '/%'
     or target_storage_path like '%..%'
     or coalesce(target_size_bytes,0) not between 1 and 10485760
     or coalesce(target_mime_type,'') not in ('application/pdf','image/jpeg','image/png')
     or coalesce(target_sha256,'') !~ '^[0-9a-f]{64}$'
     or not exists (
       select 1 from storage.objects object
       where object.bucket_id='epr-documents' and object.name=target_storage_path
     ) then
    raise exception 'Fichier ou chemin de version invalide.' using errcode = '22023';
  end if;
  payload := jsonb_build_object(
    'document_id',target_document_id,'organization_id',target_organization_id,
    'storage_path',target_storage_path,'size_bytes',target_size_bytes,
    'mime_type',target_mime_type,'sha256',target_sha256
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from documents.archive_events where idempotency_key=target_idempotency_key;
  if found then
    if event_row.request_payload = payload then
      select id into version_id from documents.document_versions where storage_path=target_storage_path;
      return version_id;
    end if;
    raise exception 'Cette clé de version a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into document_row from documents.documents
  where id=target_document_id and organization_id=target_organization_id
    and confidentiality in ('internal','restricted') and status <> 'archive' and deleted_at is null
  for update;
  if not found then raise exception 'Document indisponible dans cette organisation.' using errcode = '42501'; end if;
  select coalesce(max(version),0)+1 into next_version
  from documents.document_versions where document_id=target_document_id;
  insert into documents.document_versions(document_id,version,storage_path,mime_type,size_bytes,sha256,uploaded_by)
  values(target_document_id,next_version,target_storage_path,target_mime_type,target_size_bytes,target_sha256,actor_profile_id)
  returning id into version_id;
  insert into documents.archive_events(document_id,actor_profile_id,action,message,request_payload,idempotency_key)
  values(target_document_id,actor_profile_id,'version_added','Version '||next_version,payload,target_idempotency_key);
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'documents.archive.add_version','documents.document',target_document_id,target_idempotency_key,
    jsonb_build_object('version',next_version,'size_bytes',target_size_bytes,'mime_type',target_mime_type));
  return version_id;
end;
$$;

revoke all on function governance.manage_meeting(uuid,uuid,text,text,text,timestamptz,text,text,uuid[],uuid) from public;
revoke all on function governance.save_minutes(uuid,uuid,text,text,uuid) from public;
revoke all on function governance.manage_decision(uuid,uuid,uuid,text,text,text,uuid,timestamptz,text,uuid) from public;
revoke all on function communication.manage_parent_request(uuid,uuid,text,uuid,text,uuid) from public;
revoke all on function documents.manage_archive_document(uuid,uuid,text,text,uuid) from public;
revoke all on function documents.create_archive_document(uuid,text,text,text,text,uuid) from public;
revoke all on function documents.add_archive_version(uuid,uuid,text,bigint,text,text,uuid) from public;
grant execute on function governance.manage_meeting(uuid,uuid,text,text,text,timestamptz,text,text,uuid[],uuid) to authenticated;
grant execute on function governance.save_minutes(uuid,uuid,text,text,uuid) to authenticated;
grant execute on function governance.manage_decision(uuid,uuid,uuid,text,text,text,uuid,timestamptz,text,uuid) to authenticated;
grant execute on function communication.manage_parent_request(uuid,uuid,text,uuid,text,uuid) to authenticated;
grant execute on function documents.manage_archive_document(uuid,uuid,text,text,uuid) to authenticated;
grant execute on function documents.create_archive_document(uuid,text,text,text,text,uuid) to authenticated;
grant execute on function documents.add_archive_version(uuid,uuid,text,bigint,text,text,uuid) to authenticated;

commit;
