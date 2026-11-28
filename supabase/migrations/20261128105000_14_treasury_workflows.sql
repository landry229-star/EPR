begin;

alter table finance.payments
  add column payment_method text,
  add column payment_reference text,
  add column received_at timestamptz;
alter table finance.payments
  add constraint finance_payment_method_check
  check (payment_method is null or payment_method in ('especes','mobile_money','virement','cheque','autre'));

alter table finance.expense_requests
  add column requested_amount_minor bigint,
  add column approved_amount_minor bigint,
  add column beneficiary_name text,
  add column president_approved_by uuid references identity.profiles(id),
  add column secretary_approved_by uuid references identity.profiles(id),
  add column president_approved_amount_minor bigint,
  add column secretary_approved_amount_minor bigint;
alter table finance.expense_requests
  add constraint finance_expense_amounts_check
  check (
    (requested_amount_minor is null or requested_amount_minor > 0)
    and (approved_amount_minor is null or approved_amount_minor > 0)
    and (president_approved_amount_minor is null or president_approved_amount_minor > 0)
    and (secretary_approved_amount_minor is null or secretary_approved_amount_minor > 0)
    and (president_approved_by is null or president_approved_by <> secretary_approved_by)
  );
alter table finance.expenses add column execution_evidence text;
alter table finance.financial_transactions drop constraint if exists finance_transaction_type_check;
alter table finance.financial_transactions
  add constraint finance_transaction_type_check
  check (transaction_type in ('payment','expense','refund','advance','advance_return','contribution'));

create table finance.receipt_counters (
  edition_id uuid primary key references projects.editions(id),
  last_number bigint not null default 0 check (last_number >= 0)
);

create table finance.treasury_events (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  entity_type text not null,
  entity_id uuid not null,
  actor_profile_id uuid not null references identity.profiles(id),
  action text not null,
  message text not null,
  request_payload jsonb not null default '{}'::jsonb,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint treasury_event_entity_check check (entity_type in ('payment','expense','advance','closure')),
  constraint treasury_event_message_check check (length(btrim(message)) between 1 and 2000)
);

create table finance.period_closures (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  period_start date not null,
  period_end date not null,
  opening_balance_minor bigint not null check (opening_balance_minor >= 0),
  income_minor bigint not null default 0 check (income_minor >= 0),
  expense_minor bigint not null default 0 check (expense_minor >= 0),
  advance_minor bigint not null default 0 check (advance_minor >= 0),
  advance_return_minor bigint not null default 0 check (advance_return_minor >= 0),
  refund_minor bigint not null default 0 check (refund_minor >= 0),
  closing_balance_minor bigint not null default 0,
  status text not null default 'preparee',
  prepared_by uuid not null references identity.profiles(id),
  prepared_at timestamptz not null default now(),
  secretary_reference text,
  secretary_profile_id uuid references identity.profiles(id),
  secretary_at timestamptz,
  vice_president_reference text,
  vice_president_profile_id uuid references identity.profiles(id),
  vice_president_at timestamptz,
  president_reference text,
  president_profile_id uuid references identity.profiles(id),
  president_at timestamptz,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint finance_closure_period_check check (period_end >= period_start),
  constraint finance_closure_status_check check (status in ('preparee','verifiee','inspectee','examinee')),
  constraint finance_closure_period_unique unique (edition_id, period_start, period_end)
);

create table finance.advance_settlements (
  id uuid primary key default gen_random_uuid(),
  advance_id uuid not null unique references finance.cash_advances(id),
  edition_id uuid not null references projects.editions(id),
  expenses_minor bigint not null check (expenses_minor >= 0),
  returned_minor bigint not null check (returned_minor >= 0),
  return_transaction_id uuid references finance.financial_transactions(id),
  evidence text not null,
  settled_by uuid not null references identity.profiles(id),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint advance_settlement_evidence_check check (length(btrim(evidence)) between 3 and 2000)
);

create index finance_treasury_events_edition_created_idx
  on finance.treasury_events(edition_id, created_at desc);
create index finance_closures_edition_period_idx
  on finance.period_closures(edition_id, period_start desc);

alter table finance.receipt_counters enable row level security;
alter table finance.treasury_events enable row level security;
alter table finance.period_closures enable row level security;
alter table finance.advance_settlements enable row level security;
grant select on finance.treasury_events, finance.period_closures to authenticated;
grant select on finance.advance_settlements to authenticated;

create policy finance_payments_tg_read
on finance.payments for select to authenticated
using (
  exists (
    select 1 from finance.financial_transactions transaction_row
    where transaction_row.id=finance.payments.transaction_id
      and identity.has_role('TG','edition',transaction_row.edition_id)
  )
);

create policy finance_receipts_tg_read
on finance.receipts for select to authenticated
using (identity.has_role('TG','edition',finance.receipts.edition_id));

create policy finance_expense_requests_tg_read
on finance.expense_requests for select to authenticated
using (
  edition_id is not null and identity.has_role('TG','edition',finance.expense_requests.edition_id)
);

create policy finance_expense_requests_secretary_read
on finance.expense_requests for select to authenticated
using (
  edition_id is not null and identity.has_role('SG','edition',finance.expense_requests.edition_id)
);

create policy finance_supporting_documents_read
on documents.documents for select to authenticated
using (
  exists (
    select 1 from finance.expense_requests request
    where request.supporting_document_id=documents.documents.id
      and request.edition_id is not null
      and (
        identity.has_role('TG','edition',request.edition_id)
        or identity.has_role('PRES','edition',request.edition_id)
        or identity.has_role('SG','edition',request.edition_id)
        or identity.has_role('VP','edition',request.edition_id)
      )
  )
);

create policy finance_supporting_document_versions_read
on documents.document_versions for select to authenticated
using (
  exists (
    select 1 from finance.expense_requests request
    where request.supporting_document_id=documents.document_versions.document_id
      and request.edition_id is not null
      and (
        identity.has_role('TG','edition',request.edition_id)
        or identity.has_role('PRES','edition',request.edition_id)
        or identity.has_role('SG','edition',request.edition_id)
        or identity.has_role('VP','edition',request.edition_id)
      )
  )
);

create policy finance_supporting_document_storage_read
on storage.objects for select to authenticated
using (
  bucket_id='epr-documents'
  and exists (
    select 1
    from documents.document_versions version
    join documents.documents document on document.id=version.document_id
    join finance.expense_requests request on request.supporting_document_id=document.id
    where version.storage_path=storage.objects.name
      and request.edition_id is not null
      and (
        identity.has_role('TG','edition',request.edition_id)
        or identity.has_role('PRES','edition',request.edition_id)
        or identity.has_role('SG','edition',request.edition_id)
        or identity.has_role('VP','edition',request.edition_id)
      )
  )
);

create policy finance_expenses_tg_read
on finance.expenses for select to authenticated
using (
  exists (
    select 1 from finance.expense_requests request
    where request.id=finance.expenses.request_id
      and identity.has_role('TG','edition',request.edition_id)
  )
);

create policy finance_advances_tg_read
on finance.cash_advances for select to authenticated
using (
  edition_id is not null and identity.has_role('TG','edition',finance.cash_advances.edition_id)
);

create policy finance_advance_settlements_tg_read
on finance.advance_settlements for select to authenticated
using (
  identity.has_role('TG','edition',finance.advance_settlements.edition_id)
  or identity.has_role('VP','edition',finance.advance_settlements.edition_id)
);

create policy finance_treasury_events_tg_read
on finance.treasury_events for select to authenticated
using (
  identity.has_role('TG','edition',finance.treasury_events.edition_id)
  or (
    entity_type in ('payment','expense','advance')
    and identity.has_role('VP','edition',finance.treasury_events.edition_id)
  )
  or (
    entity_type='closure'
    and (
      identity.has_role('SG','edition',finance.treasury_events.edition_id)
      or identity.has_role('VP','edition',finance.treasury_events.edition_id)
      or identity.has_role('PRES','edition',finance.treasury_events.edition_id)
    )
  )
);

create policy finance_period_closures_scoped_read
on finance.period_closures for select to authenticated
using (
  identity.has_role('TG','edition',finance.period_closures.edition_id)
  or identity.has_role('SG','edition',finance.period_closures.edition_id)
  or identity.has_role('VP','edition',finance.period_closures.edition_id)
  or identity.has_role('PRES','edition',finance.period_closures.edition_id)
);

create or replace function finance.record_treasury_payment(
  target_registration_id uuid,
  target_amount_minor bigint,
  target_payment_method text,
  target_payment_reference text,
  target_received_at timestamptz,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, students, projects, audit
as $$
declare
  actor_profile_id uuid;
  target_edition_id uuid;
  payment_id uuid;
  transaction_id uuid;
  existing_payment finance.payments%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('TG','edition',(
       select registration.edition_id from students.registrations registration
       where registration.id=target_registration_id
     )) then
    raise exception 'Accès refusé ou clé idempotence absente.' using errcode = '42501';
  end if;
  if coalesce(target_amount_minor,0) <= 0
     or coalesce(target_payment_method,'') not in ('especes','mobile_money','virement','cheque','autre')
     or length(btrim(coalesce(target_payment_reference,''))) > 120
     or target_received_at is null then
    raise exception 'Données de paiement invalides.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_payment from finance.payments where idempotency_key=target_idempotency_key;
  if found then
    if existing_payment.recorded_by=actor_profile_id
       and existing_payment.registration_id=target_registration_id
       and existing_payment.amount_minor=target_amount_minor
       and existing_payment.payment_method=target_payment_method
       and existing_payment.payment_reference is not distinct from nullif(btrim(target_payment_reference),'')
       and existing_payment.received_at=target_received_at then
      return existing_payment.id;
    end if;
    raise exception 'Cette clé de paiement est déjà utilisée.' using errcode = '23505';
  end if;
  select registration.edition_id into target_edition_id
  from students.registrations registration
  join students.students student on student.id=registration.student_id
  where registration.id=target_registration_id and registration.status='inscrit'
    and registration.deleted_at is null and student.deleted_at is null;
  if target_edition_id is null or not identity.has_role('TG','edition',target_edition_id) then
    raise exception 'Inscription indisponible dans cette édition.' using errcode = '42501';
  end if;
  transaction_id := gen_random_uuid();
  payment_id := gen_random_uuid();
  insert into finance.financial_transactions(
    id,edition_id,transaction_reference,transaction_type,amount_minor,currency,status,recorded_by
  ) values (
    transaction_id,target_edition_id,'PAY-'||replace(target_idempotency_key::text,'-',''),
    'payment',target_amount_minor,'XOF','provisoire',actor_profile_id
  );
  insert into finance.payments(
    id,registration_id,transaction_id,amount_minor,status,idempotency_key,recorded_by,
    payment_method,payment_reference,received_at
  ) values (
    payment_id,target_registration_id,transaction_id,target_amount_minor,
    'en_attente_rapprochement',target_idempotency_key,actor_profile_id,
    target_payment_method,nullif(btrim(target_payment_reference),''),target_received_at
  );
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    target_edition_id,'payment',payment_id,actor_profile_id,'recorded','Paiement saisi en attente de rapprochement',
    jsonb_build_object('amount_minor',target_amount_minor,'method',target_payment_method,'reference',nullif(btrim(target_payment_reference),'')),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.payment.recorded','finance.payment',payment_id,target_idempotency_key,
    jsonb_build_object('edition_id',target_edition_id,'amount_minor',target_amount_minor));
  return payment_id;
end;
$$;

create or replace function finance.reconcile_payment_and_issue_receipt(
  target_payment_id uuid,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, students, projects, audit
as $$
declare
  actor_profile_id uuid;
  payment_row finance.payments%rowtype;
  financial_transaction_row finance.financial_transactions%rowtype;
  payment_edition_id uuid;
  receipt_id uuid;
  next_number bigint;
  existing_event finance.treasury_events%rowtype;
  receipt_number text;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.entity_type='payment' and existing_event.entity_id=target_payment_id
       and existing_event.action='reconciled'
       and existing_event.actor_profile_id=actor_profile_id
       and identity.has_role('TG','edition',existing_event.edition_id) then
      select id into receipt_id from finance.receipts where payment_id=target_payment_id;
      return receipt_id;
    end if;
    raise exception 'Cette clé de rapprochement est déjà utilisée.' using errcode = '23505';
  end if;
  select payment.* into payment_row
  from finance.payments payment
  join finance.financial_transactions transaction_row on transaction_row.id=payment.transaction_id
  where payment.id=target_payment_id for update of payment;
  if not found then raise exception 'Paiement introuvable.' using errcode = '42501'; end if;
  select * into financial_transaction_row from finance.financial_transactions where id=payment_row.transaction_id for update;
  payment_edition_id := financial_transaction_row.edition_id;
  if payment_edition_id is null or not identity.has_role('TG','edition',payment_edition_id) then
    raise exception 'Paiement hors périmètre.' using errcode = '42501';
  end if;
  if payment_row.status<>'en_attente_rapprochement' or financial_transaction_row.status<>'provisoire' then
    raise exception 'Seul un paiement en attente peut être rapproché.' using errcode = '22023';
  end if;
  if exists(select 1 from finance.receipts where payment_id=target_payment_id) then
    raise exception 'Un reçu existe déjà pour ce paiement.' using errcode = '23505';
  end if;
  insert into finance.receipt_counters(edition_id,last_number) values(payment_edition_id,1)
  on conflict(edition_id) do update set last_number=finance.receipt_counters.last_number+1
  returning last_number into next_number;
  receipt_number := 'REC-'||to_char(current_date,'YYYYMMDD')||'-'||lpad(next_number::text,6,'0');
  update finance.payments set status='rapproche' where id=target_payment_id;
  update finance.financial_transactions set status='rapproche' where id=financial_transaction_row.id;
  insert into finance.receipts(edition_id,payment_id,receipt_number,issued_by)
  values(payment_edition_id,target_payment_id,receipt_number,actor_profile_id)
  returning id into receipt_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    payment_edition_id,'payment',target_payment_id,actor_profile_id,'reconciled','Paiement rapproché et reçu officiel émis',
    jsonb_build_object('receipt_id',receipt_id,'receipt_number',receipt_number),target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.payment.reconciled','finance.payment',target_payment_id,target_idempotency_key,
    jsonb_build_object('edition_id',payment_edition_id,'receipt_number',receipt_number));
  return receipt_id;
end;
$$;

create or replace function finance.execute_approved_expense(
  target_expense_request_id uuid,
  target_amount_minor bigint,
  target_execution_evidence text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, projects, audit
as $$
declare
  actor_profile_id uuid;
  request_row finance.expense_requests%rowtype;
  transaction_id uuid;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.entity_type='expense' and existing_event.entity_id=target_expense_request_id
       and existing_event.action='executed'
       and existing_event.actor_profile_id=actor_profile_id
       and identity.has_role('TG','edition',existing_event.edition_id)
       and (existing_event.request_payload->>'amount_minor')::bigint=target_amount_minor
       and existing_event.request_payload->>'evidence'=btrim(coalesce(target_execution_evidence,'')) then
      select expenses.transaction_id into transaction_id from finance.expenses expenses
      where expenses.request_id=target_expense_request_id;
      return transaction_id;
    end if;
    raise exception 'Cette clé de dépense est déjà utilisée.' using errcode = '23505';
  end if;
  select * into request_row from finance.expense_requests
  where id=target_expense_request_id for update;
  if not found or request_row.edition_id is null
     or not identity.has_role('TG','edition',request_row.edition_id) then
    raise exception 'Demande de dépense hors périmètre.' using errcode = '42501';
  end if;
  if request_row.status<>'approuvee'
     or request_row.president_approved_at is null
     or request_row.secretary_approved_at is null
     or length(btrim(coalesce(request_row.president_approval_reference,'')))=0
     or length(btrim(coalesce(request_row.secretary_approval_reference,'')))=0
     or request_row.approved_amount_minor is null
     or target_amount_minor is distinct from request_row.approved_amount_minor
     or target_amount_minor<=0
     or length(btrim(coalesce(target_execution_evidence,''))) < 3 then
    raise exception 'Les deux accords écrits et le montant autorisé exact sont requis.' using errcode = '22023';
  end if;
  transaction_id := gen_random_uuid();
  insert into finance.financial_transactions(
    id,edition_id,transaction_reference,transaction_type,amount_minor,currency,status,recorded_by
  ) values (
    transaction_id,request_row.edition_id,'EXP-'||replace(target_idempotency_key::text,'-',''),
    'expense',target_amount_minor,'XOF','executed',actor_profile_id
  );
  insert into finance.expenses(request_id,transaction_id,executed_by,execution_evidence)
  values(target_expense_request_id,transaction_id,actor_profile_id,btrim(target_execution_evidence));
  update finance.expense_requests set status='executed' where id=target_expense_request_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    request_row.edition_id,'expense',target_expense_request_id,actor_profile_id,'executed',
    'Dépense exécutée conformément aux accords écrits',
    jsonb_build_object('amount_minor',target_amount_minor,'transaction_id',transaction_id,'evidence',btrim(target_execution_evidence)),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.expense.executed','finance.expense_request',target_expense_request_id,target_idempotency_key,
    jsonb_build_object('edition_id',request_row.edition_id,'amount_minor',target_amount_minor,'transaction_id',transaction_id));
  return transaction_id;
end;
$$;

create or replace function finance.approve_expense_request(
  target_expense_request_id uuid,
  target_approved_amount_minor bigint,
  target_reference text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, notifications, audit
as $$
declare
  actor_profile_id uuid;
  actor_role text;
  request_row finance.expense_requests%rowtype;
  event_row finance.treasury_events%rowtype;
  approved_by_other uuid;
  amount_approved_by_other bigint;
  president_actor uuid;
  secretary_actor uuid;
  next_status text;
  action_name text;
  payload jsonb;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  select case
    when identity.has_role('PRES','edition',request.edition_id) then 'PRES'
    when identity.has_role('SG','edition',request.edition_id) then 'SG'
    else null
  end into actor_role
  from finance.expense_requests request where request.id=target_expense_request_id;
  if actor_role is null then raise exception 'Accès refusé à cette demande.' using errcode = '42501'; end if;
  if coalesce(target_approved_amount_minor,0)<=0
     or length(btrim(coalesce(target_reference,''))) not between 2 and 120 then
    raise exception 'Montant approuvé ou référence écrite invalide.' using errcode = '22023';
  end if;
  payload := jsonb_build_object(
    'expense_request_id',target_expense_request_id,'approved_amount_minor',target_approved_amount_minor,
    'reference',btrim(target_reference),'role',actor_role
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into event_row from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if event_row.entity_type='expense' and event_row.entity_id=target_expense_request_id
       and event_row.actor_profile_id=actor_profile_id and event_row.action='approved_'||lower(actor_role)
       and event_row.request_payload=payload then return target_expense_request_id; end if;
    raise exception 'Cette clé d’accord a déjà été utilisée.' using errcode = '23505';
  end if;
  select * into request_row from finance.expense_requests
  where id=target_expense_request_id for update;
  if request_row.status not in ('soumise','attente_accords')
     or request_row.requested_amount_minor is null
     or request_row.supporting_document_id is null
     or target_approved_amount_minor>request_row.requested_amount_minor then
    raise exception 'La demande doit être soumise, justifiée et son montant ne peut pas dépasser le montant demandé.' using errcode = '22023';
  end if;
  if actor_role='PRES' then
    if request_row.president_approved_at is not null then
      raise exception 'L’accord du Président est déjà enregistré.' using errcode = '23505';
    end if;
    approved_by_other := request_row.secretary_approved_by;
    amount_approved_by_other := request_row.secretary_approved_amount_minor;
  else
    if request_row.secretary_approved_at is not null then
      raise exception 'L’accord du Secrétaire général est déjà enregistré.' using errcode = '23505';
    end if;
    approved_by_other := request_row.president_approved_by;
    amount_approved_by_other := request_row.president_approved_amount_minor;
  end if;
  if approved_by_other=actor_profile_id then
    raise exception 'Les deux accords doivent provenir de personnes distinctes.' using errcode = '42501';
  end if;
  if amount_approved_by_other is not null and amount_approved_by_other<>target_approved_amount_minor then
    raise exception 'Les deux approbateurs doivent confirmer le même montant.' using errcode = '22023';
  end if;

  if actor_role='PRES' then
    president_actor := actor_profile_id;
    secretary_actor := request_row.secretary_approved_by;
    update finance.expense_requests
    set president_approved_at=now(),president_approval_reference=btrim(target_reference),
        president_approved_by=actor_profile_id,president_approved_amount_minor=target_approved_amount_minor
    where id=target_expense_request_id;
    action_name := 'approved_pres';
  else
    president_actor := request_row.president_approved_by;
    secretary_actor := actor_profile_id;
    update finance.expense_requests
    set secretary_approved_at=now(),secretary_approval_reference=btrim(target_reference),
        secretary_approved_by=actor_profile_id,secretary_approved_amount_minor=target_approved_amount_minor
    where id=target_expense_request_id;
    action_name := 'approved_sg';
  end if;
  next_status := case when president_actor is not null and secretary_actor is not null then 'approuvee' else 'attente_accords' end;
  update finance.expense_requests set status=next_status,approved_amount_minor=
    case when next_status='approuvee' then target_approved_amount_minor else approved_amount_minor end
  where id=target_expense_request_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    request_row.edition_id,'expense',target_expense_request_id,actor_profile_id,action_name,
    btrim(target_reference),payload,target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,motive,payload_redacted)
  values(actor_profile_id,'finance.expense.'||action_name,'finance.expense_request',target_expense_request_id,
    target_idempotency_key,btrim(target_reference),
    jsonb_build_object('edition_id',request_row.edition_id,'approved_amount_minor',target_approved_amount_minor,'status',next_status));
  insert into notifications.notifications(recipient_profile_id,category,title,body)
  values(request_row.requested_by,'finance','Mise à jour de la demande de dépense',
    'Un accord écrit a été enregistré. Statut actuel : '||next_status||'.');
  return target_expense_request_id;
end;
$$;

create or replace function finance.disburse_authorized_advance(
  target_advance_id uuid,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, audit
as $$
declare
  actor_profile_id uuid;
  advance_row finance.cash_advances%rowtype;
  new_transaction_id uuid;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.entity_type='advance' and existing_event.entity_id=target_advance_id
       and existing_event.action='disbursed'
       and existing_event.actor_profile_id=actor_profile_id
       and identity.has_role('TG','edition',existing_event.edition_id) then
      select advance.transaction_id into new_transaction_id from finance.cash_advances advance where advance.id=target_advance_id;
      return new_transaction_id;
    end if;
    raise exception 'Cette clé d’avance est déjà utilisée.' using errcode = '23505';
  end if;
  select * into advance_row from finance.cash_advances where id=target_advance_id for update;
  if not found or advance_row.edition_id is null
     or not identity.has_role('TG','edition',advance_row.edition_id) then
    raise exception 'Avance hors périmètre.' using errcode = '42501';
  end if;
  if advance_row.status<>'autorisee' or advance_row.transaction_id is not null then
    raise exception 'Seule une avance autorisée non versée peut être exécutée.' using errcode = '22023';
  end if;
  new_transaction_id := gen_random_uuid();
  insert into finance.financial_transactions(
    id,edition_id,transaction_reference,transaction_type,amount_minor,currency,status,recorded_by
  ) values (
    new_transaction_id,advance_row.edition_id,'ADV-'||replace(target_idempotency_key::text,'-',''),
    'advance',advance_row.amount_minor,'XOF','executed',actor_profile_id
  );
  update finance.cash_advances set transaction_id=new_transaction_id,status='remise'
  where id=target_advance_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    advance_row.edition_id,'advance',target_advance_id,actor_profile_id,'disbursed',
    'Avance autorisée versée',    jsonb_build_object('amount_minor',advance_row.amount_minor,'transaction_id',new_transaction_id),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.advance.disbursed','finance.cash_advance',target_advance_id,target_idempotency_key,
    jsonb_build_object('edition_id',advance_row.edition_id,'amount_minor',advance_row.amount_minor,'transaction_id',new_transaction_id));
  return new_transaction_id;
end;
$$;

create or replace function finance.settle_cash_advance(
  target_advance_id uuid,
  target_expenses_minor bigint,
  target_returned_minor bigint,
  target_settlement_evidence text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, audit
as $$
declare
  actor_profile_id uuid;
  advance_row finance.cash_advances%rowtype;
  return_transaction_id uuid;
  settlement_id uuid;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.entity_type='advance' and existing_event.entity_id=target_advance_id
       and existing_event.action='settled'
       and existing_event.actor_profile_id=actor_profile_id
       and identity.has_role('TG','edition',existing_event.edition_id)
       and existing_event.request_payload=jsonb_build_object(
         'expenses_minor',target_expenses_minor,'returned_minor',target_returned_minor,
         'evidence',btrim(coalesce(target_settlement_evidence,''))
       ) then
      select settlement.id into settlement_id
      from finance.advance_settlements settlement where settlement.advance_id=target_advance_id;
      return settlement_id;
    end if;
    raise exception 'Cette clé de liquidation est déjà utilisée.' using errcode = '23505';
  end if;
  select * into advance_row from finance.cash_advances where id=target_advance_id for update;
  if not found or advance_row.edition_id is null
     or not identity.has_role('TG','edition',advance_row.edition_id) then
    raise exception 'Avance hors périmètre.' using errcode = '42501';
  end if;
  if advance_row.status<>'remise' or advance_row.transaction_id is null
     or coalesce(target_expenses_minor,-1)<0 or coalesce(target_returned_minor,-1)<0
     or target_expenses_minor+target_returned_minor<>advance_row.amount_minor
     or length(btrim(coalesce(target_settlement_evidence,''))) not between 3 and 2000 then
    raise exception 'Les dépenses justifiées et le reliquat doivent couvrir exactement l’avance.' using errcode = '22023';
  end if;
  if target_returned_minor>0 then
    return_transaction_id := gen_random_uuid();
    insert into finance.financial_transactions(
      id,edition_id,transaction_reference,transaction_type,amount_minor,currency,status,recorded_by
    ) values (
      return_transaction_id,advance_row.edition_id,'RET-'||replace(target_idempotency_key::text,'-',''),
      'advance_return',target_returned_minor,'XOF','executed',actor_profile_id
    );
  end if;
  insert into finance.advance_settlements(
    advance_id,edition_id,expenses_minor,returned_minor,return_transaction_id,evidence,settled_by,idempotency_key
  ) values (
    target_advance_id,advance_row.edition_id,target_expenses_minor,target_returned_minor,
    return_transaction_id,btrim(target_settlement_evidence),actor_profile_id,target_idempotency_key
  ) returning id into settlement_id;
  update finance.cash_advances
  set settled_amount_minor=target_expenses_minor,status='regularisee',liquidated_at=now()
  where id=target_advance_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    advance_row.edition_id,'advance',target_advance_id,actor_profile_id,'settled',
    'Avance rapprochée et régularisée',
    jsonb_build_object('expenses_minor',target_expenses_minor,'returned_minor',target_returned_minor,'evidence',btrim(target_settlement_evidence)),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,motive,payload_redacted)
  values(actor_profile_id,'finance.advance.settled','finance.cash_advance',target_advance_id,target_idempotency_key,
    btrim(target_settlement_evidence),jsonb_build_object(
      'edition_id',advance_row.edition_id,'expenses_minor',target_expenses_minor,
      'returned_minor',target_returned_minor,'return_transaction_id',return_transaction_id
    ));
  return settlement_id;
end;
$$;

create or replace function finance.manage_period_closure(
  target_closure_id uuid,
  target_edition_id uuid,
  target_action text,
  target_period_start date,
  target_period_end date,
  target_opening_balance_minor bigint,
  target_reference text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, audit
as $$
declare
  actor_profile_id uuid;
  closure_row finance.period_closures%rowtype;
  closure_id uuid;
  income_amount bigint;
  expense_amount bigint;
  advance_amount bigint;
  advance_return_amount bigint;
  refund_amount bigint;
  previous_status text;
  next_status text;
  event_action text;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null then
    raise exception 'Authentification et clé idempotence requises.' using errcode = '42501';
  end if;
  if target_action not in ('prepare','verify','inspect','review')
     or length(btrim(coalesce(target_reference,''))) not between 2 and 120 then
    raise exception 'Action ou référence de clôture invalide.' using errcode = '22023';
  end if;
  if (target_action='prepare' and not identity.has_role('TG','edition',target_edition_id))
     or (target_action='verify' and not identity.has_role('SG','edition',target_edition_id))
     or (target_action='inspect' and not identity.has_role('VP','edition',target_edition_id))
     or (target_action='review' and not identity.has_role('PRES','edition',target_edition_id)) then
    raise exception 'Rôle non habilité pour cette étape de clôture.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.entity_type='closure'
       and existing_event.edition_id=target_edition_id
       and existing_event.action=target_action
       and existing_event.actor_profile_id=actor_profile_id
       and (
         (target_action='prepare' and identity.has_role('TG','edition',target_edition_id))
         or (target_action='verify' and identity.has_role('SG','edition',target_edition_id))
         or (target_action='inspect' and identity.has_role('VP','edition',target_edition_id))
         or (target_action='review' and identity.has_role('PRES','edition',target_edition_id))
       )
       and existing_event.request_payload=jsonb_build_object(
         'closure_id',target_closure_id,'edition_id',target_edition_id,'action',target_action,
         'period_start',target_period_start,'period_end',target_period_end,
         'opening_balance_minor',target_opening_balance_minor,'reference',btrim(target_reference)
       ) then return existing_event.entity_id; end if;
    raise exception 'Cette clé de clôture est déjà utilisée.' using errcode = '23505';
  end if;
  if target_action='prepare' then
    if target_period_start is null or target_period_end is null or target_period_end<target_period_start
       or target_opening_balance_minor is null or target_opening_balance_minor<0
       or target_closure_id is not null then
      raise exception 'Période ou solde initial invalide.' using errcode = '22023';
    end if;
    select
      coalesce(sum(amount_minor) filter(where transaction_type in ('payment','contribution') and status in ('rapproche','executed')),0),
      coalesce(sum(amount_minor) filter(where transaction_type='expense' and status='executed'),0),
      coalesce(sum(amount_minor) filter(where transaction_type='advance' and status='executed'),0),
      coalesce(sum(amount_minor) filter(where transaction_type='advance_return' and status='executed'),0),
      coalesce(sum(amount_minor) filter(where transaction_type='refund' and status='executed'),0)
    into income_amount,expense_amount,advance_amount,advance_return_amount,refund_amount
    from finance.financial_transactions
    where edition_id=target_edition_id
      and created_at >= (target_period_start::timestamp at time zone 'Africa/Porto-Novo')
      and created_at < ((target_period_end+1)::timestamp at time zone 'Africa/Porto-Novo');
    closure_id := gen_random_uuid();
    insert into finance.period_closures(
      id,edition_id,period_start,period_end,opening_balance_minor,income_minor,expense_minor,
      advance_minor,advance_return_minor,refund_minor,closing_balance_minor,status,prepared_by,idempotency_key
    ) values (
      closure_id,target_edition_id,target_period_start,target_period_end,target_opening_balance_minor,
      income_amount,expense_amount,advance_amount,advance_return_amount,refund_amount,
      target_opening_balance_minor+income_amount-expense_amount-advance_amount+advance_return_amount-refund_amount,
      'preparee',actor_profile_id,target_idempotency_key
    );
    previous_status := null;
    next_status := 'preparee';
    event_action := 'prepared';
  else
    select * into closure_row from finance.period_closures
    where id=target_closure_id and edition_id=target_edition_id for update;
    if not found then raise exception 'Clôture introuvable dans cette édition.' using errcode = '42501'; end if;
    closure_id := closure_row.id;
    previous_status := closure_row.status;
    next_status := case target_action when 'verify' then 'verifiee' when 'inspect' then 'inspectee' else 'examinee' end;
    if (target_action='verify' and previous_status<>'preparee')
       or (target_action='inspect' and previous_status<>'verifiee')
       or (target_action='review' and previous_status<>'inspectee') then
      raise exception 'La clôture ne suit pas l’étape attendue.' using errcode = '22023';
    end if;
    if target_action='verify' then
      update finance.period_closures set status=next_status,secretary_reference=btrim(target_reference),
        secretary_profile_id=actor_profile_id,secretary_at=now() where id=closure_id;
    elsif target_action='inspect' then
      update finance.period_closures set status=next_status,vice_president_reference=btrim(target_reference),
        vice_president_profile_id=actor_profile_id,vice_president_at=now() where id=closure_id;
    else
      update finance.period_closures set status=next_status,president_reference=btrim(target_reference),
        president_profile_id=actor_profile_id,president_at=now() where id=closure_id;
    end if;
    event_action := target_action;
  end if;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    target_edition_id,'closure',closure_id,actor_profile_id,target_action,btrim(target_reference),
    jsonb_build_object(
      'closure_id',target_closure_id,'edition_id',target_edition_id,'action',target_action,
      'period_start',target_period_start,'period_end',target_period_end,
      'opening_balance_minor',target_opening_balance_minor,'reference',btrim(target_reference)
    ),
    target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,motive,payload_redacted)
  values(actor_profile_id,'finance.closure.'||event_action,'finance.period_closure',closure_id,target_idempotency_key,
    btrim(target_reference),jsonb_build_object('edition_id',target_edition_id,'previous_status',previous_status,'new_status',next_status));
  return closure_id;
end;
$$;

revoke all on function finance.record_treasury_payment(uuid,bigint,text,text,timestamptz,uuid) from public;
revoke all on function finance.reconcile_payment_and_issue_receipt(uuid,uuid) from public;
revoke all on function finance.execute_approved_expense(uuid,bigint,text,uuid) from public;
revoke all on function finance.approve_expense_request(uuid,bigint,text,uuid) from public;
revoke all on function finance.disburse_authorized_advance(uuid,uuid) from public;
revoke all on function finance.settle_cash_advance(uuid,bigint,bigint,text,uuid) from public;
revoke all on function finance.manage_period_closure(uuid,uuid,text,date,date,bigint,text,uuid) from public;
grant execute on function finance.record_treasury_payment(uuid,bigint,text,text,timestamptz,uuid) to authenticated;
grant execute on function finance.reconcile_payment_and_issue_receipt(uuid,uuid) to authenticated;
grant execute on function finance.execute_approved_expense(uuid,bigint,text,uuid) to authenticated;
grant execute on function finance.approve_expense_request(uuid,bigint,text,uuid) to authenticated;
grant execute on function finance.disburse_authorized_advance(uuid,uuid) to authenticated;
grant execute on function finance.settle_cash_advance(uuid,bigint,bigint,text,uuid) to authenticated;
grant execute on function finance.manage_period_closure(uuid,uuid,text,date,date,bigint,text,uuid) to authenticated;

commit;
