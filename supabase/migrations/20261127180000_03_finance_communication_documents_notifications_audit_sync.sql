begin;

create schema if not exists finance;
create schema if not exists communication;
create schema if not exists documents;
create schema if not exists notifications;
create schema if not exists audit;
create schema if not exists sync;

create table finance.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid references projects.editions(id),
  transaction_reference text not null,
  transaction_type text not null,
  amount_minor bigint not null,
  currency text not null default 'XOF',
  status text not null default 'provisoire',
  recorded_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_transaction_type_check check (transaction_type in ('payment','expense','refund','advance','contribution')),
  constraint finance_transaction_status_check check (status in ('provisoire','rapproche','annule','executed','archive')),
  constraint finance_transaction_amount_check check (amount_minor >= 0),
  constraint finance_transaction_reference_unique unique (edition_id, transaction_reference)
);
create trigger finance_transactions_set_updated_at before update on finance.financial_transactions for each row execute function core.set_updated_at();

create table finance.payments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid references students.registrations(id),
  transaction_id uuid references finance.financial_transactions(id),
  amount_minor bigint not null,
  status text not null default 'saisi',
  idempotency_key uuid,
  recorded_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_payment_status_check check (status in ('saisi','en_attente_rapprochement','rapproche','annule')),
  constraint finance_payment_amount_check check (amount_minor > 0),
  constraint finance_payment_idempotency_unique unique (idempotency_key)
);
create trigger finance_payments_set_updated_at before update on finance.payments for each row execute function core.set_updated_at();

create table finance.receipts (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  payment_id uuid not null references finance.payments(id),
  receipt_number text not null,
  issued_by uuid not null references identity.profiles(id),
  issued_at timestamptz not null default now(),
  cancelled_at timestamptz,
  constraint finance_receipt_number_unique unique (edition_id, receipt_number),
  constraint finance_receipt_payment_unique unique (payment_id)
);

create table finance.expense_requests (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid references projects.editions(id),
  requested_by uuid not null references identity.profiles(id),
  motive text not null,
  supporting_document_id uuid,
  status text not null default 'brouillon',
  president_approved_at timestamptz,
  president_approval_reference text,
  secretary_approved_at timestamptz,
  secretary_approval_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_expense_request_status_check check (status in ('brouillon','soumise','attente_accords','approuvee','executed','rejetee'))
);
create trigger finance_expense_requests_set_updated_at before update on finance.expense_requests for each row execute function core.set_updated_at();

create table finance.expenses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references finance.expense_requests(id),
  transaction_id uuid references finance.financial_transactions(id),
  executed_by uuid not null references identity.profiles(id),
  executed_at timestamptz not null default now(),
  constraint finance_expense_request_unique unique (request_id)
);

create table finance.cash_advances (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid references projects.editions(id),
  transaction_id uuid references finance.financial_transactions(id),
  amount_minor bigint not null,
  status text not null default 'demandee',
  liquidated_at timestamptz,
  created_at timestamptz not null default now(),
  constraint finance_advance_amount_check check (amount_minor > 0),
  constraint finance_advance_status_check check (status in ('demandee','autorisee','remise','liquidee','regularisee'))
);

create table finance.refunds (
  id uuid primary key default gen_random_uuid(),
  original_payment_id uuid not null references finance.payments(id),
  inverse_transaction_id uuid references finance.financial_transactions(id),
  amount_minor bigint not null,
  motive text not null,
  status text not null default 'demande',
  created_at timestamptz not null default now(),
  constraint finance_refund_amount_check check (amount_minor > 0),
  constraint finance_refund_status_check check (status in ('demande','approuve','execute','rejetee'))
);

create table communication.spaces (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references core.organizations(id),
  project_id uuid references projects.projects(id),
  edition_id uuid references projects.editions(id),
  name text not null,
  audience text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table communication.threads (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references communication.spaces(id),
  title text not null,
  status text not null default 'ouvert',
  created_by uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint communication_thread_status_check check (status in ('ouvert','ferme','archive'))
);

create table communication.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references communication.threads(id),
  author_id uuid not null references identity.profiles(id),
  body text not null,
  status text not null default 'visible',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint communication_message_status_check check (status in ('visible','modere','supprime'))
);
create trigger communication_messages_set_updated_at before update on communication.messages for each row execute function core.set_updated_at();

create table communication.message_versions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references communication.messages(id),
  version integer not null,
  body text not null,
  edited_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  constraint communication_message_versions_unique unique (message_id, version)
);

create table communication.parent_requests (
  id uuid primary key default gen_random_uuid(),
  requester_profile_id uuid not null references identity.profiles(id),
  student_id uuid references students.students(id),
  status text not null default 'recu',
  category text,
  subject text not null,
  body text not null,
  idempotency_key uuid,
  assigned_to uuid references identity.profiles(id),
  motive text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint communication_parent_request_status_check check (status in ('recu','en_traitement','traite','rejete')),
  constraint communication_parent_request_idempotency_unique unique (idempotency_key)
);
create trigger communication_parent_requests_set_updated_at before update on communication.parent_requests for each row execute function core.set_updated_at();

create table documents.documents (
  id uuid primary key default gen_random_uuid(),
  category text,
  name text not null,
  status text not null default 'brouillon',
  owner_profile_id uuid not null references identity.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_status_check check (status in ('brouillon','validation','valide','rejete','archive','quarantaine'))
);
create trigger documents_set_updated_at before update on documents.documents for each row execute function core.set_updated_at();

create table documents.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents.documents(id),
  version integer not null,
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  sha256 char(64),
  uploaded_by uuid not null references identity.profiles(id),
  created_at timestamptz not null default now(),
  constraint document_versions_unique unique (document_id, version)
);

create table documents.validation_requests (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents.documents(id),
  requested_by uuid not null references identity.profiles(id),
  approver_profile_id uuid,
  status text not null default 'demande',
  motive text,
  created_at timestamptz not null default now(),
  constraint documents_validation_status_check check (status in ('demande','en_cours','valide','rejete'))
);

create table notifications.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references identity.profiles(id),
  category text not null,
  title text not null,
  body text,
  urgent boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table notifications.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  recipient_profile_id uuid not null references identity.profiles(id),
  channel text not null,
  status text not null default 'pending',
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  constraint notification_outbox_channel_check check (channel in ('in_app','push','sms','whatsapp','email')),
  constraint notification_outbox_status_check check (status in ('pending','processing','delivered','failed','cancelled')),
  constraint notification_outbox_idempotency_unique unique (event_id, recipient_profile_id, channel)
);

create table audit.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references identity.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  correlation_id uuid,
  motive text,
  payload_redacted jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table sync.devices (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references identity.profiles(id),
  label text,
  authorized boolean not null default true,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table sync.sync_operations (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references sync.devices(id),
  client_operation_id uuid not null,
  permission text not null,
  scope_type text not null,
  scope_id uuid not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  result_entity_id uuid,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sync_operations_scope_check check (scope_type in ('organization','project','edition','group')),
  constraint sync_operations_status_check check (status in ('pending','accepted','rejected','conflict')),
  constraint sync_operations_idempotency_unique unique (device_id, client_operation_id)
);

create table sync.sync_conflicts (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references sync.sync_operations(id),
  conflict_type text not null,
  resolution text,
  resolved_by uuid references identity.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint sync_conflicts_resolution_check check (resolution is null or resolution in ('accepted','rejected','manual'))
);

create index finance_transactions_edition_idx on finance.financial_transactions(edition_id, created_at);
create index finance_payments_registration_idx on finance.payments(registration_id, status);
create index communication_parent_requests_profile_idx on communication.parent_requests(requester_profile_id, status);
create index documents_owner_status_idx on documents.documents(owner_profile_id, status);
create index notifications_recipient_idx on notifications.notifications(recipient_profile_id, read_at);
create index notification_outbox_status_idx on notifications.notification_outbox(status, created_at);
create index audit_logs_actor_created_idx on audit.audit_logs(actor_profile_id, created_at);
create index sync_operations_device_status_idx on sync.sync_operations(device_id, status, created_at);

alter table finance.financial_transactions enable row level security;
alter table finance.payments enable row level security;
alter table finance.receipts enable row level security;
alter table finance.expense_requests enable row level security;
alter table finance.expenses enable row level security;
alter table finance.cash_advances enable row level security;
alter table finance.refunds enable row level security;
alter table communication.spaces enable row level security;
alter table communication.threads enable row level security;
alter table communication.messages enable row level security;
alter table communication.message_versions enable row level security;
alter table communication.parent_requests enable row level security;
alter table documents.documents enable row level security;
alter table documents.document_versions enable row level security;
alter table documents.validation_requests enable row level security;
alter table notifications.notifications enable row level security;
alter table notifications.notification_outbox enable row level security;
alter table audit.audit_logs enable row level security;
alter table sync.devices enable row level security;
alter table sync.sync_operations enable row level security;
alter table sync.sync_conflicts enable row level security;

create policy finance_transactions_tg_vp_read on finance.financial_transactions
for select to authenticated using (
  identity.has_role('TG','edition',finance.financial_transactions.edition_id)
  or identity.has_role('VP','edition',finance.financial_transactions.edition_id)
);

create policy finance_transactions_no_direct_update on finance.financial_transactions
for update to authenticated using (false) with check (false);

create policy finance_transactions_no_direct_delete on finance.financial_transactions
for delete to authenticated using (false);

create policy finance_expenses_treasurer_insert on finance.expense_requests
for insert to authenticated
with check (
  president_approved_at is not null
  and secretary_approved_at is not null
  and identity.has_role('TG','edition',finance.expense_requests.edition_id)
);

create policy communication_threads_member_select on communication.threads
for select to authenticated using (
  exists (
    select 1 from communication.spaces s
    join identity.user_roles r on r.profile_id = identity.auth_profile_id()
    where s.id = communication.threads.space_id
      and r.deleted_at is null
      and r.valid_from <= current_date
      and (r.valid_until is null or r.valid_until >= current_date)
  )
);

create policy parent_requests_own_or_assigned on communication.parent_requests
for select to authenticated using (
  requester_profile_id = identity.auth_profile_id()
  or assigned_to = identity.auth_profile_id()
);

create policy documents_linked_access on documents.documents
for select to authenticated using (
  owner_profile_id = identity.auth_profile_id()
);

create policy notifications_own_select on notifications.notifications
for select to authenticated using (recipient_profile_id = identity.auth_profile_id());

create policy audit_logs_no_update on audit.audit_logs
for update to authenticated using (false) with check (false);

create policy audit_logs_no_delete on audit.audit_logs
for delete to authenticated using (false);

create policy devices_owner_select on sync.devices
for select to authenticated using (owner_profile_id = identity.auth_profile_id());

create policy sync_operations_owner_insert on sync.sync_operations
for insert to authenticated
with check (
  exists (
    select 1 from sync.devices d
    where d.id = sync.sync_operations.device_id
      and d.owner_profile_id = identity.auth_profile_id()
      and d.authorized = true
      and d.revoked_at is null
  )
);

create policy sync_operations_owner_select on sync.sync_operations
for select to authenticated using (
  exists (
    select 1 from sync.devices d
    where d.id = sync.sync_operations.device_id
      and d.owner_profile_id = identity.auth_profile_id()
  )
);

grant usage on schema finance, communication, documents, notifications, audit, sync to authenticated;
grant select on finance.financial_transactions, finance.payments, finance.receipts, finance.expense_requests, finance.expenses, finance.cash_advances, finance.refunds to authenticated;
grant select on communication.spaces, communication.threads, communication.messages, communication.message_versions, communication.parent_requests to authenticated;
grant select on documents.documents, documents.document_versions, documents.validation_requests to authenticated;
grant select on notifications.notifications, notifications.notification_outbox to authenticated;
grant select on audit.audit_logs to authenticated;
grant select on sync.devices, sync.sync_operations, sync.sync_conflicts to authenticated;
grant insert on sync.sync_operations to authenticated;

grant usage on schema finance, communication, documents, notifications, audit, sync to anon;

commit;
