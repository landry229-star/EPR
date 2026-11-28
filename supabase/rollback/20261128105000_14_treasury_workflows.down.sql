begin;

do $$
begin
  if exists (
    select 1
    from finance.financial_transactions
    where transaction_type='advance_return'
  ) then
    raise exception 'Cannot roll back Treasury workflows while advance-return transactions exist';
  end if;
end;
$$;

drop function if exists finance.manage_period_closure(uuid,uuid,text,date,date,bigint,text,uuid);
drop function if exists finance.disburse_authorized_advance(uuid,uuid);
drop function if exists finance.settle_cash_advance(uuid,bigint,bigint,text,uuid);
drop function if exists finance.execute_approved_expense(uuid,bigint,text,uuid);
drop function if exists finance.approve_expense_request(uuid,bigint,text,uuid);
drop function if exists finance.reconcile_payment_and_issue_receipt(uuid,uuid);
drop function if exists finance.record_treasury_payment(uuid,bigint,text,text,timestamptz,uuid);

drop policy if exists finance_payments_tg_read on finance.payments;
drop policy if exists finance_receipts_tg_read on finance.receipts;
drop policy if exists finance_expense_requests_tg_read on finance.expense_requests;
drop policy if exists finance_expense_requests_secretary_read on finance.expense_requests;
drop policy if exists finance_expenses_tg_read on finance.expenses;
drop policy if exists finance_advances_tg_read on finance.cash_advances;
drop policy if exists finance_advance_settlements_tg_read on finance.advance_settlements;
drop policy if exists finance_treasury_events_tg_read on finance.treasury_events;
drop policy if exists finance_period_closures_scoped_read on finance.period_closures;
drop policy if exists finance_supporting_documents_read on documents.documents;
drop policy if exists finance_supporting_document_versions_read on documents.document_versions;
drop policy if exists finance_supporting_document_storage_read on storage.objects;

drop table if exists finance.period_closures;
drop table if exists finance.advance_settlements;
drop table if exists finance.treasury_events;
drop table if exists finance.receipt_counters;

alter table finance.expense_requests drop constraint if exists finance_expense_amounts_check;
alter table finance.expense_requests drop column if exists requested_amount_minor,
  drop column if exists approved_amount_minor,
  drop column if exists beneficiary_name,
  drop column if exists president_approved_by,
  drop column if exists secretary_approved_by,
  drop column if exists president_approved_amount_minor,
  drop column if exists secretary_approved_amount_minor;
alter table finance.expenses drop column if exists execution_evidence;
alter table finance.financial_transactions drop constraint if exists finance_transaction_type_check;
alter table finance.financial_transactions add constraint finance_transaction_type_check
  check (transaction_type in ('payment','expense','refund','advance','contribution'));
alter table finance.payments drop constraint if exists finance_payment_method_check;
alter table finance.payments drop column if exists payment_method,
  drop column if exists payment_reference,
  drop column if exists received_at;

commit;
