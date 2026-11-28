begin;

drop function if exists governance.transition_arbitration_case(uuid, text, text, uuid, timestamptz, uuid);
drop function if exists governance.create_arbitration_case(uuid, text, text, uuid, text, text, text, uuid, timestamptz, uuid);

drop policy if exists finance_refunds_president_read on finance.refunds;
drop policy if exists finance_advances_president_read on finance.cash_advances;
drop policy if exists finance_expenses_president_read on finance.expenses;
drop policy if exists finance_expense_requests_president_read on finance.expense_requests;
drop policy if exists finance_receipts_president_read on finance.receipts;
drop policy if exists finance_payments_president_read on finance.payments;
drop policy if exists finance_transactions_president_read on finance.financial_transactions;
drop policy if exists governance_minutes_versions_president_read on governance.minutes_versions;
drop policy if exists governance_decisions_president_read on governance.decisions;
drop policy if exists arbitration_case_events_president_or_secretary_read on governance.arbitration_case_events;
drop policy if exists arbitration_cases_president_or_secretary_read on governance.arbitration_cases;

drop table if exists governance.arbitration_case_events;
drop table if exists governance.arbitration_cases;

commit;
