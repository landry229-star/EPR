begin;

create table governance.arbitration_cases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  case_reference text not null,
  category text not null,
  source_type text not null,
  source_id uuid,
  title text not null,
  summary text not null,
  urgency text not null default 'normal',
  requires_bureau_vote boolean not null default false,
  status text not null default 'soumis',
  submitted_by uuid not null references identity.profiles(id),
  assigned_to uuid references identity.profiles(id),
  due_at timestamptz,
  idempotency_key uuid not null,
  closed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint arbitration_case_reference_unique unique (organization_id, case_reference),
  constraint arbitration_case_idempotency_unique unique (idempotency_key),
  constraint arbitration_case_category_check check (category in ('decision','project_blocker','financial_review','institutional','other')),
  constraint arbitration_case_source_type_check check (source_type in ('governance_decision','project','edition','financial_transaction','expense_request','other')),
  constraint arbitration_case_urgency_check check (urgency in ('normal','high','urgent')),
  constraint arbitration_case_status_check check (status in ('soumis','en_examen','complement_demande','transmis_bureau','approuve','rejete','clos')),
  constraint arbitration_case_text_check check (
    length(btrim(title)) between 5 and 160
    and length(btrim(summary)) between 10 and 4000
  ),
  constraint arbitration_case_collective_decision_check check (
    source_type <> 'governance_decision' or requires_bureau_vote
  )
);
create trigger governance_arbitration_cases_set_updated_at
before update on governance.arbitration_cases
for each row execute function core.set_updated_at();

create table governance.arbitration_case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references governance.arbitration_cases(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  previous_status text,
  new_status text not null,
  motive text,
  assigned_to uuid references identity.profiles(id),
  due_at timestamptz,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint arbitration_case_event_action_check check (
    action in ('submitted','start_review','request_complement','transmit_board','approve','reject','close','assign')
  )
);

create index arbitration_cases_org_status_created_idx
  on governance.arbitration_cases(organization_id, status, created_at desc)
  where deleted_at is null;
create index arbitration_case_events_case_created_idx
  on governance.arbitration_case_events(case_id, created_at desc);

alter table governance.arbitration_cases enable row level security;
alter table governance.arbitration_case_events enable row level security;

grant select on governance.arbitration_cases, governance.arbitration_case_events to authenticated;

create policy arbitration_cases_president_or_secretary_read
on governance.arbitration_cases
for select to authenticated
using (
  deleted_at is null
  and (
    identity.has_role('PRES', 'organization', governance.arbitration_cases.organization_id)
    or identity.has_role('SG', 'organization', governance.arbitration_cases.organization_id)
  )
);

create policy arbitration_case_events_president_or_secretary_read
on governance.arbitration_case_events
for select to authenticated
using (
  exists (
    select 1
    from governance.arbitration_cases c
    where c.id = governance.arbitration_case_events.case_id
      and c.deleted_at is null
      and (
        identity.has_role('PRES', 'organization', c.organization_id)
        or identity.has_role('SG', 'organization', c.organization_id)
      )
  )
);

grant select on governance.decisions, governance.minutes_versions to authenticated;

create policy governance_decisions_president_read
on governance.decisions
for select to authenticated
using (
  deleted_at is null
  and exists (
    select 1
    from governance.meetings m
    where m.id = governance.decisions.meeting_id
      and m.deleted_at is null
      and identity.has_role('PRES', 'organization', m.organization_id)
  )
);

create policy governance_minutes_versions_president_read
on governance.minutes_versions
for select to authenticated
using (
  exists (
    select 1
    from governance.minutes m
    join governance.meetings meeting on meeting.id = m.meeting_id
    where m.id = governance.minutes_versions.minutes_id
      and m.deleted_at is null
      and meeting.deleted_at is null
      and identity.has_role('PRES', 'organization', meeting.organization_id)
  )
);

grant select on finance.financial_transactions, finance.payments, finance.receipts,
  finance.expense_requests, finance.expenses, finance.cash_advances, finance.refunds
to authenticated;

create policy finance_transactions_president_read
on finance.financial_transactions
for select to authenticated
using (
  edition_id is not null
  and exists (
    select 1
    from projects.editions e
    join projects.projects p on p.id = e.project_id
    where e.id = finance.financial_transactions.edition_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_payments_president_read
on finance.payments
for select to authenticated
using (
  exists (
    select 1
    from finance.financial_transactions t
    join projects.editions e on e.id = t.edition_id
    join projects.projects p on p.id = e.project_id
    where t.id = finance.payments.transaction_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_receipts_president_read
on finance.receipts
for select to authenticated
using (
  exists (
    select 1
    from projects.editions e
    join projects.projects p on p.id = e.project_id
    where e.id = finance.receipts.edition_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_expense_requests_president_read
on finance.expense_requests
for select to authenticated
using (
  edition_id is not null
  and exists (
    select 1
    from projects.editions e
    join projects.projects p on p.id = e.project_id
    where e.id = finance.expense_requests.edition_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_expenses_president_read
on finance.expenses
for select to authenticated
using (
  exists (
    select 1
    from finance.expense_requests request
    join projects.editions e on e.id = request.edition_id
    join projects.projects p on p.id = e.project_id
    where request.id = finance.expenses.request_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_advances_president_read
on finance.cash_advances
for select to authenticated
using (
  edition_id is not null
  and exists (
    select 1
    from projects.editions e
    join projects.projects p on p.id = e.project_id
    where e.id = finance.cash_advances.edition_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create policy finance_refunds_president_read
on finance.refunds
for select to authenticated
using (
  exists (
    select 1
    from finance.payments payment
    join finance.financial_transactions t on t.id = payment.transaction_id
    join projects.editions e on e.id = t.edition_id
    join projects.projects p on p.id = e.project_id
    where payment.id = finance.refunds.original_payment_id
      and e.deleted_at is null
      and p.deleted_at is null
      and identity.has_role('PRES', 'organization', p.organization_id)
  )
);

create or replace function governance.create_arbitration_case(
  target_organization_id uuid,
  target_category text,
  target_source_type text,
  target_source_id uuid,
  target_title text,
  target_summary text,
  target_urgency text,
  target_assigned_to uuid,
  target_due_at timestamptz,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, governance, identity, projects, finance
as $$
declare
  actor_profile_id uuid;
  case_id uuid;
  case_reference text;
  existing_case governance.arbitration_cases%rowtype;
  requires_bureau_vote boolean;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null
     or not identity.has_role('PRES', 'organization', target_organization_id) then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if target_idempotency_key is null
     or coalesce(target_category, '') not in ('decision','project_blocker','financial_review','institutional','other')
     or coalesce(target_source_type, '') not in ('governance_decision','project','edition','financial_transaction','expense_request','other')
     or coalesce(target_urgency, '') not in ('normal','high','urgent')
     or length(btrim(coalesce(target_title, ''))) not between 5 and 160
     or length(btrim(coalesce(target_summary, ''))) not between 10 and 4000 then
    raise exception 'Données de dossier invalides.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text, 0));
  select * into existing_case
  from governance.arbitration_cases
  where idempotency_key = target_idempotency_key;

  if found then
    if existing_case.organization_id = target_organization_id
       and existing_case.submitted_by = actor_profile_id
       and existing_case.category = target_category
       and existing_case.source_type = target_source_type
       and existing_case.source_id is not distinct from target_source_id
       and existing_case.title = btrim(target_title)
       and existing_case.summary = btrim(target_summary)
       and existing_case.urgency = target_urgency
       and exists (
         select 1
         from governance.arbitration_case_events initial_event
         where initial_event.case_id = existing_case.id
           and initial_event.action = 'submitted'
           and initial_event.assigned_to is not distinct from target_assigned_to
           and initial_event.due_at is not distinct from target_due_at
       ) then
      return existing_case.id;
    end if;
    raise exception 'Cette clé de soumission a déjà été utilisée.' using errcode = '23505';
  end if;

  requires_bureau_vote := target_source_type = 'governance_decision';
  if target_source_type = 'governance_decision' and not exists (
    select 1
    from governance.decisions d
    join governance.meetings m on m.id = d.meeting_id
    where d.id = target_source_id
      and m.organization_id = target_organization_id
      and m.deleted_at is null
  ) then
    raise exception 'La décision liée est introuvable dans cette organisation.' using errcode = '22023';
  elsif target_source_type = 'project' and not exists (
    select 1 from projects.projects p
    where p.id = target_source_id and p.organization_id = target_organization_id and p.deleted_at is null
  ) then
    raise exception 'Le projet lié est introuvable dans cette organisation.' using errcode = '22023';
  elsif target_source_type = 'edition' and not exists (
    select 1 from projects.editions e
    join projects.projects p on p.id = e.project_id
    where e.id = target_source_id and p.organization_id = target_organization_id and e.deleted_at is null and p.deleted_at is null
  ) then
    raise exception 'L’édition liée est introuvable dans cette organisation.' using errcode = '22023';
  elsif target_source_type = 'financial_transaction' and not exists (
    select 1 from finance.financial_transactions t
    join projects.editions e on e.id = t.edition_id
    join projects.projects p on p.id = e.project_id
    where t.id = target_source_id and p.organization_id = target_organization_id and e.deleted_at is null and p.deleted_at is null
  ) then
    raise exception 'L’opération financière liée est introuvable dans cette organisation.' using errcode = '22023';
  elsif target_source_type = 'expense_request' and not exists (
    select 1 from finance.expense_requests r
    join projects.editions e on e.id = r.edition_id
    join projects.projects p on p.id = e.project_id
    where r.id = target_source_id and p.organization_id = target_organization_id and e.deleted_at is null and p.deleted_at is null
  ) then
    raise exception 'La demande de dépense liée est introuvable dans cette organisation.' using errcode = '22023';
  elsif target_source_type <> 'other' and target_source_id is null then
    raise exception 'Une référence de dossier est obligatoire.' using errcode = '22023';
  end if;

  if target_assigned_to is not null and not exists (
    select 1 from identity.profiles p
    where p.id = target_assigned_to
      and p.organization_id = target_organization_id
      and p.deleted_at is null
  ) then
    raise exception 'Le responsable choisi est invalide.' using errcode = '22023';
  end if;

  case_id := gen_random_uuid();
  case_reference := 'ARB-' || upper(substr(replace(case_id::text, '-', ''), 1, 12));

  insert into governance.arbitration_cases (
    id, organization_id, case_reference, category, source_type, source_id,
    title, summary, urgency, requires_bureau_vote, submitted_by,
    assigned_to, due_at, idempotency_key
  )
  values (
    case_id, target_organization_id, case_reference, target_category, target_source_type, target_source_id,
    btrim(target_title), btrim(target_summary), target_urgency, requires_bureau_vote, actor_profile_id,
    target_assigned_to, target_due_at, target_idempotency_key
  );

  insert into governance.arbitration_case_events (
    case_id, actor_profile_id, action, previous_status, new_status, assigned_to, due_at, idempotency_key
  )
  values (
    case_id, actor_profile_id, 'submitted', null, 'soumis', target_assigned_to, target_due_at, target_idempotency_key
  );

  insert into audit.audit_logs (actor_profile_id, action, entity_type, entity_id, correlation_id, payload_redacted)
  values (
    actor_profile_id, 'governance.arbitration_case.submitted', 'governance.arbitration_case',
    case_id, target_idempotency_key,
    jsonb_build_object('organization_id', target_organization_id, 'category', target_category, 'source_type', target_source_type)
  );

  if target_assigned_to is not null and target_assigned_to <> actor_profile_id then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      target_assigned_to,
      'governance',
      'Nouveau dossier à examiner',
      'Un dossier d’arbitrage vous a été attribué.'
    );
  end if;

  return case_id;
end;
$$;

create or replace function governance.transition_arbitration_case(
  target_case_id uuid,
  target_action text,
  target_motive text,
  target_assigned_to uuid,
  target_due_at timestamptz,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, governance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  target_case governance.arbitration_cases%rowtype;
  existing_event governance.arbitration_case_events%rowtype;
  previous_status text;
  next_status text;
  event_id uuid;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text, 0));
  select * into existing_event
  from governance.arbitration_case_events
  where idempotency_key = target_idempotency_key;

  if found then
    if existing_event.case_id = target_case_id
       and existing_event.actor_profile_id = actor_profile_id
       and existing_event.action = target_action
       and existing_event.motive is not distinct from nullif(btrim(target_motive), '')
       and (target_assigned_to is null or existing_event.assigned_to = target_assigned_to)
       and (target_due_at is null or existing_event.due_at = target_due_at) then
      return target_case_id;
    end if;
    raise exception 'Cette clé d’action a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into target_case
  from governance.arbitration_cases
  where id = target_case_id and deleted_at is null
  for update;

  if not found or not identity.has_role('PRES', 'organization', target_case.organization_id) then
    raise exception 'Dossier indisponible ou accès refusé.' using errcode = '42501';
  end if;

  previous_status := target_case.status;
  next_status := previous_status;

  case target_action
    when 'start_review' then
      if previous_status not in ('soumis','complement_demande') then
        raise exception 'Le dossier ne peut pas passer en examen depuis son état actuel.' using errcode = '22023';
      end if;
      next_status := 'en_examen';
    when 'request_complement' then
      if previous_status <> 'en_examen' or length(btrim(coalesce(target_motive, ''))) < 3 then
        raise exception 'Un motif est requis pour demander un complément.' using errcode = '22023';
      end if;
      next_status := 'complement_demande';
    when 'transmit_board' then
      if previous_status <> 'en_examen' then
        raise exception 'Seul un dossier en examen peut être transmis au bureau.' using errcode = '22023';
      end if;
      next_status := 'transmis_bureau';
    when 'approve' then
      if previous_status <> 'en_examen' or target_case.requires_bureau_vote then
        raise exception 'Ce dossier ne peut pas être approuvé individuellement.' using errcode = '42501';
      end if;
      next_status := 'approuve';
    when 'reject' then
      if previous_status <> 'en_examen'
         or target_case.requires_bureau_vote
         or length(btrim(coalesce(target_motive, ''))) < 3 then
        raise exception 'Le rejet exige un motif et un dossier qui ne relève pas d’un vote collectif.' using errcode = '42501';
      end if;
      next_status := 'rejete';
    when 'close' then
      if previous_status not in ('approuve','rejete','transmis_bureau') then
        raise exception 'Seul un dossier décidé ou transmis au bureau peut être clôturé.' using errcode = '22023';
      end if;
      if target_case.requires_bureau_vote
         and not exists (
           select 1
           from governance.decisions d
           where d.id = target_case.source_id
             and d.status in ('adoptee','rejetee')
         ) then
        raise exception 'Le dossier collectif ne peut être clôturé avant la décision du bureau.' using errcode = '42501';
      end if;
      next_status := 'clos';
    when 'assign' then
      if target_assigned_to is null or not exists (
        select 1 from identity.profiles p
        where p.id = target_assigned_to
          and p.organization_id = target_case.organization_id
          and p.deleted_at is null
      ) then
        raise exception 'Le responsable choisi est invalide.' using errcode = '22023';
      end if;
    else
      raise exception 'Action de dossier inconnue.' using errcode = '22023';
  end case;

  update governance.arbitration_cases
  set status = next_status,
      assigned_to = coalesce(target_assigned_to, assigned_to),
      due_at = coalesce(target_due_at, due_at),
      closed_at = case when next_status = 'clos' then now() else closed_at end
  where id = target_case.id;

  event_id := gen_random_uuid();
  insert into governance.arbitration_case_events (
    id, case_id, actor_profile_id, action, previous_status, new_status,
    motive, assigned_to, due_at, idempotency_key
  )
  values (
    event_id, target_case.id, actor_profile_id, target_action, previous_status, next_status,
    nullif(btrim(target_motive), ''), coalesce(target_assigned_to, target_case.assigned_to),
    coalesce(target_due_at, target_case.due_at), target_idempotency_key
  );

  insert into audit.audit_logs (actor_profile_id, action, entity_type, entity_id, correlation_id, motive, payload_redacted)
  values (
    actor_profile_id,
    'governance.arbitration_case.' || target_action,
    'governance.arbitration_case',
    target_case.id,
    target_idempotency_key,
    nullif(btrim(target_motive), ''),
    jsonb_build_object('previous_status', previous_status, 'new_status', next_status)
  );

  if target_case.submitted_by <> actor_profile_id then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      target_case.submitted_by,
      'governance',
      'Mise à jour d’un dossier',
      'Un dossier d’arbitrage que vous suivez a changé d’état.'
    );
  end if;
  if target_assigned_to is not null and target_assigned_to <> actor_profile_id
     and target_assigned_to <> target_case.submitted_by then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      target_assigned_to,
      'governance',
      'Mise à jour d’un dossier attribué',
      'Un dossier qui vous est attribué a changé d’état.'
    );
  end if;

  return target_case.id;
end;
$$;

revoke all on function governance.create_arbitration_case(uuid, text, text, uuid, text, text, text, uuid, timestamptz, uuid) from public;
revoke all on function governance.transition_arbitration_case(uuid, text, text, uuid, timestamptz, uuid) from public;
grant execute on function governance.create_arbitration_case(uuid, text, text, uuid, text, text, text, uuid, timestamptz, uuid) to authenticated;
grant execute on function governance.transition_arbitration_case(uuid, text, text, uuid, timestamptz, uuid) to authenticated;

commit;
