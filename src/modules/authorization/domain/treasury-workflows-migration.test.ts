import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261128105000_14_treasury_workflows.sql", import.meta.url);
const rollbackPath = new URL("../../../../supabase/rollback/20261128105000_14_treasury_workflows.down.sql", import.meta.url);
const evidenceMigrationPath = new URL("../../../../supabase/migrations/20261128110000_15_treasury_evidence.sql", import.meta.url);
const evidenceRollbackPath = new URL("../../../../supabase/rollback/20261128110000_15_treasury_evidence.down.sql", import.meta.url);
const reconciliationFixPath = new URL("../../../../supabase/migrations/20261128111000_16_fix_treasury_reconciliation.sql", import.meta.url);
const reconciliationFixRollbackPath = new URL("../../../../supabase/rollback/20261128111000_16_fix_treasury_reconciliation.down.sql", import.meta.url);
const receiptScopeFixPath = new URL("../../../../supabase/migrations/20261128112000_17_fix_treasury_receipt_scope.sql", import.meta.url);
const receiptScopeFixRollbackPath = new URL("../../../../supabase/rollback/20261128112000_17_fix_treasury_receipt_scope.down.sql", import.meta.url);

describe("Treasury workflow migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const rollback = readFileSync(rollbackPath, "utf8");
  const evidenceMigration = readFileSync(evidenceMigrationPath, "utf8");
  const evidenceRollback = readFileSync(evidenceRollbackPath, "utf8");
  const reconciliationFix = readFileSync(reconciliationFixPath, "utf8");
  const reconciliationFixRollback = readFileSync(reconciliationFixRollbackPath, "utf8");
  const receiptScopeFix = readFileSync(receiptScopeFixPath, "utf8");
  const receiptScopeFixRollback = readFileSync(receiptScopeFixRollbackPath, "utf8");

  it("scopes payment recording and receipt issuance to the exact Treasurer edition", () => {
    assert.match(migration, /create or replace function finance\.record_treasury_payment/);
    assert.match(migration, /identity\.has_role\('TG','edition',target_edition_id\)/);
    assert.match(migration, /create or replace function finance\.reconcile_payment_and_issue_receipt/);
    assert.match(migration, /exists\(select 1 from finance\.receipts where payment_id=target_payment_id\)/);
    assert.match(migration, /finance\.receipts\(edition_id,payment_id,receipt_number,issued_by\)/);
  });

  it("requires both written approvals and the exact authorized amount to execute an expense", () => {
    assert.match(migration, /create or replace function finance\.approve_expense_request/);
    assert.match(migration, /president_approved_by=actor_profile_id/);
    assert.match(migration, /secretary_approved_by=actor_profile_id/);
    assert.match(migration, /amount_approved_by_other<>target_approved_amount_minor/);
    assert.match(migration, /request_row\.president_approved_at is null/);
    assert.match(migration, /request_row\.secretary_approved_at is null/);
    assert.match(migration, /target_amount_minor is distinct from request_row\.approved_amount_minor/);
    assert.match(migration, /target_execution_evidence/);
  });

  it("disburses only authorized advances and preserves budget snapshots as read-only", () => {
    assert.match(migration, /create or replace function finance\.disburse_authorized_advance/);
    assert.match(migration, /advance_row\.status<>'autorisee'/);
    assert.match(migration, /create or replace function finance\.settle_cash_advance/);
    assert.match(migration, /'advance_return',target_returned_minor/);
    assert.match(migration, /target_expenses_minor\+target_returned_minor<>advance_row\.amount_minor/);
    assert.doesNotMatch(migration, /create policy[^;]+on finance\.edition_budget_snapshots\s+for (insert|update|delete)/i);
  });

  it("uses the ordered closure review without silently locking financial periods", () => {
    assert.match(migration, /target_action='verify' and not identity\.has_role\('SG','edition',target_edition_id\)/);
    assert.match(migration, /target_action='inspect' and not identity\.has_role\('VP','edition',target_edition_id\)/);
    assert.match(migration, /target_action='review' and not identity\.has_role\('PRES','edition',target_edition_id\)/);
    assert.doesNotMatch(migration, /finance\.periods\.lock|status\s*=\s*'locked'/i);
    assert.doesNotMatch(migration, /create or replace function finance\.[^(]*refund/i);
  });

  it("provides a local rollback for Treasury data and RPCs", () => {
    assert.match(rollback, /drop table if exists finance\.period_closures/);
    assert.match(rollback, /drop function if exists finance\.reconcile_payment_and_issue_receipt/);
    assert.match(rollback, /drop function if exists finance\.approve_expense_request/);
    assert.match(rollback, /drop column if exists execution_evidence/);
    assert.match(rollback, /Cannot roll back Treasury workflows while advance-return transactions exist/);
  });

  it("keeps uploaded evidence private and scoped to the exact Treasury edition", () => {
    assert.match(evidenceMigration, /create table finance\.evidence_documents/);
    assert.match(evidenceMigration, /create policy finance_evidence_storage_insert/);
    assert.match(evidenceMigration, /identity\.has_role\('TG','edition',target_edition_id\)/);
    assert.match(evidenceMigration, /create or replace function finance\.create_financial_evidence_document/);
    assert.match(evidenceMigration, /create or replace function finance\.add_financial_evidence_version/);
    assert.match(evidenceMigration, /target_size_bytes,0\) not between 1 and 10485760/);
    assert.match(evidenceMigration, /confidentiality='finance'/);
    assert.doesNotMatch(evidenceMigration, /grant (insert|update|delete) on finance\.evidence_documents/i);
    assert.match(evidenceRollback, /Cannot roll back Treasury evidence while linked documents exist/);
  });

  it("avoids PL/pgSQL name ambiguity in payment reconciliation", () => {
    assert.match(reconciliationFix, /financial_transaction_row finance\.financial_transactions%rowtype/);
    assert.match(reconciliationFix, /join finance\.financial_transactions transaction_row/);
    assert.match(reconciliationFixRollback, /Cannot roll back the Treasury reconciliation fix/);
    assert.match(receiptScopeFix, /payment_edition_id uuid/);
    assert.match(receiptScopeFix, /values\(payment_edition_id,1\)/);
    assert.match(receiptScopeFixRollback, /Cannot roll back the Treasury receipt-scope fix/);
  });
});
