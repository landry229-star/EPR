import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261128102000_11_presidency_workflows.sql", import.meta.url);
const rollbackPath = new URL("../../../../supabase/rollback/20261128102000_11_presidency_workflows.down.sql", import.meta.url);

describe("presidency workflows migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const rollback = readFileSync(rollbackPath, "utf8");

  it("creates an organization-scoped arbitration register with immutable event history", () => {
    assert.match(migration, /create table governance\.arbitration_cases/);
    assert.match(migration, /create table governance\.arbitration_case_events/);
    assert.match(migration, /idempotency_key uuid not null unique/);
    assert.match(migration, /create policy arbitration_cases_president_or_secretary_read/);
    assert.match(migration, /create policy arbitration_case_events_president_or_secretary_read/);
  });

  it("routes case actions through security-definer procedures and audits transitions", () => {
    assert.match(migration, /create or replace function governance\.create_arbitration_case/);
    assert.match(migration, /create or replace function governance\.transition_arbitration_case/);
    assert.match(migration, /pg_advisory_xact_lock/);
    assert.match(migration, /initial_event\.assigned_to is not distinct from target_assigned_to/);
    assert.match(migration, /existing_event\.action = target_action/);
    assert.match(migration, /insert into audit\.audit_logs/);
    assert.match(migration, /insert into notifications\.notifications/);
  });

  it("blocks individual approval of a collective governance decision", () => {
    assert.match(migration, /source_type <> 'governance_decision' or requires_bureau_vote/);
    assert.match(migration, /previous_status <> 'en_examen' or target_case\.requires_bureau_vote/);
    assert.match(migration, /Ce dossier ne peut pas être approuvé individuellement/);
    assert.match(migration, /Le dossier collectif ne peut être clôturé avant la décision du bureau/);
  });

  it("grants Presidency financial reads only through its organization and edition lineage", () => {
    assert.match(migration, /create policy finance_transactions_president_read/);
    assert.match(migration, /identity\.has_role\('PRES', 'organization', p\.organization_id\)/);
    assert.match(migration, /create policy finance_advances_president_read/);
    assert.match(migration, /create policy finance_receipts_president_read/);
  });

  it("provides rollback for the local schema and policies", () => {
    assert.match(rollback, /drop table if exists governance\.arbitration_case_events/);
    assert.match(rollback, /drop table if exists governance\.arbitration_cases/);
    assert.match(rollback, /drop policy if exists finance_transactions_president_read/);
  });
});
