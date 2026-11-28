begin;

drop policy if exists finance_payments_authorized_read on finance.payments;
drop function if exists finance.record_provisional_payment(uuid, bigint, uuid);

commit;
