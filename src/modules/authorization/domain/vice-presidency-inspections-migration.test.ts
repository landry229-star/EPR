import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261128103000_12_vice_presidency_inspections.sql", import.meta.url);
const rollbackPath = new URL("../../../../supabase/rollback/20261128103000_12_vice_presidency_inspections.down.sql", import.meta.url);

describe("Vice-presidency inspection migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const rollback = readFileSync(rollbackPath, "utf8");

  it("adds an edition-scoped budget read model without VP write access", () => {
    assert.match(migration, /create table finance\.edition_budget_snapshots/);
    assert.match(migration, /create policy finance_edition_budgets_vp_tg_read/);
    assert.match(migration, /create policy finance_payments_vp_edition_read/);
    assert.match(migration, /alter table finance\.cash_advances/);
    assert.match(migration, /beneficiary_name text/);
    assert.match(migration, /due_at timestamptz/);
    assert.doesNotMatch(migration, /grant (?:insert|update|delete).*edition_budget_snapshots/i);
  });

  it("scopes findings, event history and actions to VP or the transaction's recorder", () => {
    assert.match(migration, /create table finance\.inspection_findings/);
    assert.match(migration, /create table finance\.inspection_finding_events/);
    assert.match(migration, /identity\.has_role\('VP', 'edition', target_edition_id\)/);
    assert.match(migration, /transaction_row\.recorded_by/);
    assert.match(migration, /create policy finance_inspection_findings_scoped_read/);
  });

  it("limits supporting document access to versions linked to an authorized edition", () => {
    assert.match(migration, /create policy documents_vp_expense_read/);
    assert.match(migration, /create policy document_versions_vp_expense_read/);
    assert.match(migration, /create policy epr_documents_vp_expense_read/);
    assert.match(migration, /bucket_id = 'epr-documents'/);
  });

  it("uses idempotent audited RPC transitions and keeps accounting rows read-only", () => {
    assert.match(migration, /create or replace function finance\.create_inspection_finding/);
    assert.match(migration, /create or replace function finance\.transition_inspection_finding/);
    assert.match(migration, /pg_advisory_xact_lock/);
    assert.match(migration, /insert into audit\.audit_logs/);
    assert.match(migration, /insert into notifications\.notifications/);
    assert.match(migration, /dashboard\/inspection-response\?findingId=/);
    assert.match(migration, /grant execute on function finance\.transition_inspection_finding/);
    assert.doesNotMatch(migration, /create policy .*financial_transactions.*for update/i);
  });

  it("rolls back only the objects introduced by this migration", () => {
    assert.match(rollback, /drop table if exists finance\.inspection_finding_events/);
    assert.match(rollback, /drop table if exists finance\.inspection_findings/);
    assert.match(rollback, /drop table if exists finance\.edition_budget_snapshots/);
  });
});
