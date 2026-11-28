begin;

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
  select * into financial_transaction_row from finance.financial_transactions
  where id=payment_row.transaction_id for update;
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

commit;
