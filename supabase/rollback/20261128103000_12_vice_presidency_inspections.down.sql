begin;

drop function if exists finance.transition_inspection_finding(uuid, text, text, uuid);
drop function if exists finance.create_inspection_finding(uuid, uuid, text, text, uuid);

drop policy if exists epr_documents_vp_expense_read on storage.objects;
drop policy if exists document_versions_vp_expense_read on documents.document_versions;
drop policy if exists documents_vp_expense_read on documents.documents;
drop policy if exists finance_inspection_events_scoped_read on finance.inspection_finding_events;
drop policy if exists finance_inspection_findings_scoped_read on finance.inspection_findings;
drop policy if exists finance_payments_vp_edition_read on finance.payments;
drop policy if exists finance_expenses_vp_read on finance.expenses;
drop policy if exists finance_expense_requests_vp_read on finance.expense_requests;
drop policy if exists finance_receipts_vp_read on finance.receipts;
drop policy if exists finance_advances_vp_read on finance.cash_advances;
drop policy if exists finance_edition_budgets_vp_tg_read on finance.edition_budget_snapshots;

drop table if exists finance.inspection_finding_events;
drop table if exists finance.inspection_findings;
drop table if exists finance.edition_budget_snapshots;

alter table finance.cash_advances
  drop constraint if exists finance_advance_settled_amount_check,
  drop column if exists settled_amount_minor,
  drop column if exists due_at,
  drop column if exists beneficiary_name;

commit;
