begin;

alter table finance.cash_advances
  add column beneficiary_name text,
  add column due_at timestamptz,
  add column settled_amount_minor bigint;

alter table finance.cash_advances
  add constraint finance_advance_settled_amount_check
  check (settled_amount_minor is null or settled_amount_minor >= 0);

create table finance.edition_budget_snapshots (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  category text not null,
  period_start date not null,
  period_end date not null,
  initial_amount_minor bigint not null,
  committed_amount_minor bigint not null default 0,
  consumed_amount_minor bigint not null default 0,
  currency text not null default 'XOF',
  status text not null default 'active',
  recorded_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint edition_budget_period_check check (period_end >= period_start),
  constraint edition_budget_amounts_check check (
    initial_amount_minor >= 0
    and committed_amount_minor >= 0
    and consumed_amount_minor >= 0
    and committed_amount_minor <= initial_amount_minor
    and consumed_amount_minor <= initial_amount_minor
  ),
  constraint edition_budget_currency_check check (currency = 'XOF'),
  constraint edition_budget_status_check check (status in ('draft','active','closed'))
);
create trigger finance_edition_budget_snapshots_set_updated_at
before update on finance.edition_budget_snapshots
for each row execute function core.set_updated_at();

create index finance_edition_budgets_edition_period_idx
  on finance.edition_budget_snapshots(edition_id, period_start, period_end)
  where status = 'active';

alter table finance.edition_budget_snapshots enable row level security;
grant select on finance.edition_budget_snapshots to authenticated;

create policy finance_edition_budgets_vp_tg_read
on finance.edition_budget_snapshots
for select to authenticated
using (
  status = 'active'
  and (
    identity.has_role('VP', 'edition', finance.edition_budget_snapshots.edition_id)
    or identity.has_role('TG', 'edition', finance.edition_budget_snapshots.edition_id)
  )
);

create policy finance_advances_vp_read
on finance.cash_advances
for select to authenticated
using (
  edition_id is not null
  and identity.has_role('VP', 'edition', finance.cash_advances.edition_id)
);

create policy finance_payments_vp_edition_read
on finance.payments
for select to authenticated
using (
  exists (
    select 1
    from finance.financial_transactions transaction_row
    where transaction_row.id = finance.payments.transaction_id
      and transaction_row.edition_id is not null
      and identity.has_role('VP', 'edition', transaction_row.edition_id)
  )
);

create policy finance_receipts_vp_read
on finance.receipts
for select to authenticated
using (
  identity.has_role('VP', 'edition', finance.receipts.edition_id)
);

create policy finance_expense_requests_vp_read
on finance.expense_requests
for select to authenticated
using (
  edition_id is not null
  and identity.has_role('VP', 'edition', finance.expense_requests.edition_id)
);

create policy finance_expenses_vp_read
on finance.expenses
for select to authenticated
using (
  exists (
    select 1
    from finance.expense_requests request
    where request.id = finance.expenses.request_id
      and request.edition_id is not null
      and identity.has_role('VP', 'edition', request.edition_id)
  )
);

create policy documents_vp_expense_read
on documents.documents
for select to authenticated
using (
  exists (
    select 1
    from finance.expense_requests request
    where request.supporting_document_id = documents.documents.id
      and request.edition_id is not null
      and identity.has_role('VP', 'edition', request.edition_id)
  )
);

create policy document_versions_vp_expense_read
on documents.document_versions
for select to authenticated
using (
  exists (
    select 1
    from documents.documents document
    join finance.expense_requests request on request.supporting_document_id = document.id
    where document.id = documents.document_versions.document_id
      and request.edition_id is not null
      and identity.has_role('VP', 'edition', request.edition_id)
  )
);

insert into storage.buckets (id, name, public)
values ('epr-documents', 'epr-documents', false)
on conflict (id) do nothing;

create policy epr_documents_vp_expense_read
on storage.objects
for select to authenticated
using (
  bucket_id = 'epr-documents'
  and exists (
    select 1
    from documents.document_versions version
    join documents.documents document on document.id = version.document_id
    join finance.expense_requests request on request.supporting_document_id = document.id
    where version.storage_path = storage.objects.name
      and request.edition_id is not null
      and identity.has_role('VP', 'edition', request.edition_id)
  )
);

create table finance.inspection_findings (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  transaction_id uuid not null references finance.financial_transactions(id),
  finding_type text not null,
  description text not null,
  status text not null,
  created_by uuid not null references identity.profiles(id),
  recipient_profile_id uuid references identity.profiles(id),
  idempotency_key uuid not null unique,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inspection_finding_type_check check (finding_type in ('anomaly','explanation')),
  constraint inspection_finding_status_check check (status in ('open','explanation_requested','responded','closed')),
  constraint inspection_finding_description_check check (length(btrim(description)) between 10 and 2000)
);
create trigger finance_inspection_findings_set_updated_at
before update on finance.inspection_findings
for each row execute function core.set_updated_at();

create table finance.inspection_finding_events (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references finance.inspection_findings(id),
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  previous_status text,
  new_status text not null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint inspection_finding_event_action_check check (
    action in ('created','request_explanation','respond','close','reopen')
  ),
  constraint inspection_finding_event_message_check check (length(btrim(message)) between 3 and 2000)
);

create index finance_inspection_findings_edition_status_idx
  on finance.inspection_findings(edition_id, status, created_at desc);
create index finance_inspection_events_finding_created_idx
  on finance.inspection_finding_events(finding_id, created_at);

alter table finance.inspection_findings enable row level security;
alter table finance.inspection_finding_events enable row level security;
grant select on finance.inspection_findings, finance.inspection_finding_events to authenticated;

create policy finance_inspection_findings_scoped_read
on finance.inspection_findings
for select to authenticated
using (
  identity.has_role('VP', 'edition', finance.inspection_findings.edition_id)
  or recipient_profile_id = identity.auth_profile_id()
  or created_by = identity.auth_profile_id()
);

create policy finance_inspection_events_scoped_read
on finance.inspection_finding_events
for select to authenticated
using (
  exists (
    select 1
    from finance.inspection_findings finding
    where finding.id = finance.inspection_finding_events.finding_id
      and (
        identity.has_role('VP', 'edition', finding.edition_id)
        or finding.recipient_profile_id = identity.auth_profile_id()
        or finding.created_by = identity.auth_profile_id()
      )
  )
);

create or replace function finance.create_inspection_finding(
  target_edition_id uuid,
  target_transaction_id uuid,
  target_finding_type text,
  target_description text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  transaction_row finance.financial_transactions%rowtype;
  finding_id uuid;
  existing_finding finance.inspection_findings%rowtype;
  initial_status text;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null
     or target_idempotency_key is null
     or not identity.has_role('VP', 'edition', target_edition_id) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if target_finding_type not in ('anomaly','explanation')
     or length(btrim(coalesce(target_description, ''))) not between 10 and 2000 then
    raise exception 'Le type et le détail du constat sont obligatoires.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text, 0));
  select * into existing_finding
  from finance.inspection_findings
  where idempotency_key = target_idempotency_key;
  if found then
    if existing_finding.edition_id = target_edition_id
       and existing_finding.transaction_id = target_transaction_id
       and existing_finding.finding_type = target_finding_type
       and existing_finding.description = btrim(target_description)
       and existing_finding.created_by = actor_profile_id then
      return existing_finding.id;
    end if;
    raise exception 'Cette clé de constat a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into transaction_row
  from finance.financial_transactions
  where id = target_transaction_id and edition_id = target_edition_id;
  if not found then
    raise exception 'Opération indisponible dans cette édition.' using errcode = '42501';
  end if;

  initial_status := case when target_finding_type = 'explanation' then 'explanation_requested' else 'open' end;
  finding_id := gen_random_uuid();
  insert into finance.inspection_findings (
    id, edition_id, transaction_id, finding_type, description, status,
    created_by, recipient_profile_id, idempotency_key
  )
  values (
    finding_id, target_edition_id, target_transaction_id, target_finding_type,
    btrim(target_description), initial_status, actor_profile_id,
    transaction_row.recorded_by, target_idempotency_key
  );
  insert into finance.inspection_finding_events (
    finding_id, actor_profile_id, action, message, previous_status, new_status, idempotency_key
  )
  values (
    finding_id, actor_profile_id,
    case when target_finding_type = 'explanation' then 'request_explanation' else 'created' end,
    btrim(target_description), null, initial_status, target_idempotency_key
  );
  insert into audit.audit_logs (actor_profile_id, action, entity_type, entity_id, correlation_id, payload_redacted)
  values (
    actor_profile_id, 'finance.inspection_finding.created', 'finance.inspection_finding',
    finding_id, target_idempotency_key,
    jsonb_build_object('edition_id', target_edition_id, 'transaction_id', target_transaction_id, 'finding_type', target_finding_type)
  );
  if target_finding_type = 'explanation' and transaction_row.recorded_by <> actor_profile_id then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      transaction_row.recorded_by, 'finance', 'Explication demandée',
      'Une explication est demandée au sujet d’une opération financière. Répondre : /dashboard/inspection-response?findingId=' || finding_id
    );
  end if;
  return finding_id;
end;
$$;

create or replace function finance.transition_inspection_finding(
  target_finding_id uuid,
  target_action text,
  target_message text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, audit, notifications
as $$
declare
  actor_profile_id uuid;
  finding finance.inspection_findings%rowtype;
  existing_event finance.inspection_finding_events%rowtype;
  previous_status text;
  next_status text;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  if target_action not in ('request_explanation','respond','close','reopen')
     or length(btrim(coalesce(target_message, ''))) not between 3 and 2000 then
    raise exception 'Action ou message invalide.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text, 0));
  select * into existing_event
  from finance.inspection_finding_events
  where idempotency_key = target_idempotency_key;
  if found then
    if existing_event.finding_id = target_finding_id
       and existing_event.actor_profile_id = actor_profile_id
       and existing_event.action = target_action
       and existing_event.message = btrim(target_message) then
      return target_finding_id;
    end if;
    raise exception 'Cette clé d’action a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into finding
  from finance.inspection_findings
  where id = target_finding_id
  for update;
  if not found then
    raise exception 'Constat introuvable.' using errcode = '42501';
  end if;

  previous_status := finding.status;
  next_status := previous_status;
  case target_action
    when 'request_explanation' then
      if not identity.has_role('VP', 'edition', finding.edition_id)
         or previous_status not in ('open','explanation_requested','responded') then
        raise exception 'Relance non autorisée ou constat non relançable.' using errcode = '42501';
      end if;
      next_status := 'explanation_requested';
    when 'respond' then
      if finding.recipient_profile_id <> actor_profile_id or previous_status <> 'explanation_requested' then
        raise exception 'Seul le destinataire peut répondre à une demande ouverte.' using errcode = '42501';
      end if;
      next_status := 'responded';
    when 'close' then
      if not identity.has_role('VP', 'edition', finding.edition_id)
         or previous_status not in ('open','responded') then
        raise exception 'Seule la Vice-présidence peut conclure ce constat.' using errcode = '42501';
      end if;
      next_status := 'closed';
    when 'reopen' then
      if not identity.has_role('VP', 'edition', finding.edition_id) or previous_status <> 'closed' then
        raise exception 'Seule la Vice-présidence peut rouvrir un constat clos.' using errcode = '42501';
      end if;
      next_status := 'open';
  end case;

  update finance.inspection_findings
  set status = next_status,
      closed_at = case when next_status = 'closed' then now() when next_status = 'open' then null else closed_at end
  where id = target_finding_id;
  insert into finance.inspection_finding_events (
    finding_id, actor_profile_id, action, message, previous_status, new_status, idempotency_key
  )
  values (
    target_finding_id, actor_profile_id, target_action, btrim(target_message),
    previous_status, next_status, target_idempotency_key
  );
  insert into audit.audit_logs (actor_profile_id, action, entity_type, entity_id, correlation_id, motive, payload_redacted)
  values (
    actor_profile_id, 'finance.inspection_finding.' || target_action,
    'finance.inspection_finding', target_finding_id, target_idempotency_key,
    btrim(target_message), jsonb_build_object('previous_status', previous_status, 'new_status', next_status)
  );

  if finding.created_by <> actor_profile_id then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      finding.created_by, 'finance', 'Mise à jour d’un constat d’inspection',
      'Une réponse ou une mise à jour est disponible dans l’historique d’inspection.'
    );
  end if;
  if target_action = 'request_explanation'
     and finding.recipient_profile_id is not null
     and finding.recipient_profile_id <> actor_profile_id then
    insert into notifications.notifications (recipient_profile_id, category, title, body)
    values (
      finding.recipient_profile_id, 'finance', 'Relance d’inspection',
      'Une explication reste attendue pour une opération financière.'
    );
  end if;
  return target_finding_id;
end;
$$;

revoke all on function finance.create_inspection_finding(uuid, uuid, text, text, uuid) from public;
revoke all on function finance.transition_inspection_finding(uuid, text, text, uuid) from public;
grant execute on function finance.create_inspection_finding(uuid, uuid, text, text, uuid) to authenticated;
grant execute on function finance.transition_inspection_finding(uuid, text, text, uuid) to authenticated;

commit;
