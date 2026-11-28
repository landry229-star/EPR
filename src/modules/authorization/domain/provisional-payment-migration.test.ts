import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261128101000_10_provisional_payment_recording.sql", import.meta.url);
const rollbackPath = new URL("../../../../supabase/rollback/20261128101000_10_provisional_payment_recording.down.sql", import.meta.url);

describe("provisional payment migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const rollback = readFileSync(rollbackPath, "utf8");

  it("uses an atomic server-side function with an idempotency key", () => {
    assert.match(migration, /create or replace function finance\.record_provisional_payment/);
    assert.match(migration, /pg_advisory_xact_lock/);
    assert.match(migration, /target_idempotency_key/);
    assert.match(migration, /insert into finance\.financial_transactions/);
    assert.match(migration, /insert into finance\.payments/);
  });

  it("limits recording to the Treasurer or Organizer in the exact edition", () => {
    assert.match(migration, /identity\.has_role\('TG', 'edition', target_edition_id\)/);
    assert.match(migration, /identity\.has_role\('ORG', 'edition', target_edition_id\)/);
    assert.match(migration, /r\.status = 'inscrit'/);
  });

  it("does not issue an official receipt during provisional recording", () => {
    assert.equal(migration.includes("insert into finance.receipts"), false);
    assert.match(migration, /'en_attente_rapprochement'/);
  });

  it("provides a rollback", () => {
    assert.match(rollback, /drop function if exists finance\.record_provisional_payment/);
    assert.match(rollback, /drop policy if exists finance_payments_authorized_read/);
  });
});
