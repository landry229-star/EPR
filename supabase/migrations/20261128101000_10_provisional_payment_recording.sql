begin;

create or replace function finance.record_provisional_payment(
  target_registration_id uuid,
  target_amount_minor bigint,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, identity, students, projects
as $$
declare
  actor_profile_id uuid;
  target_edition_id uuid;
  existing_payment finance.payments%rowtype;
  payment_id uuid;
  transaction_id uuid;
begin
  actor_profile_id := identity.auth_profile_id();

  if actor_profile_id is null then
    raise exception 'Authentification requise.' using errcode = '42501';
  end if;

  if target_amount_minor is null or target_amount_minor <= 0 then
    raise exception 'Le montant doit être un entier positif.' using errcode = '22023';
  end if;

  if target_idempotency_key is null then
    raise exception 'Une clé idempotence est obligatoire.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text, 0));

  select *
  into existing_payment
  from finance.payments
  where idempotency_key = target_idempotency_key;

  if found then
    if existing_payment.recorded_by = actor_profile_id
       and existing_payment.registration_id = target_registration_id
       and existing_payment.amount_minor = target_amount_minor then
      return existing_payment.id;
    end if;

    raise exception 'La clé idempotence a déjà été utilisée.' using errcode = '23505';
  end if;

  select r.edition_id
  into target_edition_id
  from students.registrations r
  join students.students s on s.id = r.student_id
  where r.id = target_registration_id
    and r.status = 'inscrit'
    and r.deleted_at is null
    and s.deleted_at is null;

  if target_edition_id is null then
    raise exception 'Le dossier élève inscrit est introuvable.' using errcode = '22023';
  end if;

  if not (
    identity.has_role('TG', 'edition', target_edition_id)
    or identity.has_role('ORG', 'edition', target_edition_id)
  ) then
    raise exception 'Vous ne pouvez pas enregistrer un paiement dans cette édition.' using errcode = '42501';
  end if;

  transaction_id := gen_random_uuid();
  payment_id := gen_random_uuid();

  insert into finance.financial_transactions (
    id,
    edition_id,
    transaction_reference,
    transaction_type,
    amount_minor,
    currency,
    status,
    recorded_by
  )
  values (
    transaction_id,
    target_edition_id,
    'PAY-' || replace(target_idempotency_key::text, '-', ''),
    'payment',
    target_amount_minor,
    'XOF',
    'provisoire',
    actor_profile_id
  );

  insert into finance.payments (
    id,
    registration_id,
    transaction_id,
    amount_minor,
    status,
    idempotency_key,
    recorded_by
  )
  values (
    payment_id,
    target_registration_id,
    transaction_id,
    target_amount_minor,
    'en_attente_rapprochement',
    target_idempotency_key,
    actor_profile_id
  );

  return payment_id;
end;
$$;

revoke all on function finance.record_provisional_payment(uuid, bigint, uuid) from public;
grant execute on function finance.record_provisional_payment(uuid, bigint, uuid) to authenticated;

create policy finance_payments_authorized_read
on finance.payments
for select to authenticated
using (
  recorded_by = identity.auth_profile_id()
  or exists (
    select 1
    from students.registrations r
    where r.id = finance.payments.registration_id
      and (
        identity.has_role('TG', 'edition', r.edition_id)
        or identity.has_role('VP', 'edition', r.edition_id)
      )
  )
);

commit;
