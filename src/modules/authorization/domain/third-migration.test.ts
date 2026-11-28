import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127180000_03_finance_communication_documents_notifications_audit_sync.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127180000_03_finance_communication_documents_notifications_audit_sync.down.sql", import.meta.url);

describe("third Supabase migration lot", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("creates the six final schemas", () => {
    for (const schema of ["finance", "communication", "documents", "notifications", "audit", "sync"] ) {
      assert.equal(migration.includes(`create schema if not exists ${schema};`), true);
    }
  });

  it("centralizes financial movements and protects direct mutations", () => {
    assert.equal(migration.includes("finance.financial_transactions"), true);
    assert.equal(migration.includes("finance_transactions_no_direct_update"), true);
    assert.equal(migration.includes("finance_transactions_no_direct_delete"), true);
  });

  it("keeps parent requests, documents and notifications scoped", () => {
    assert.equal(migration.includes("communication.parent_requests"), true);
    assert.equal(migration.includes("documents.documents"), true);
    assert.equal(migration.includes("recipient_profile_id = identity.auth_profile_id()"), true);
  });

  it("keeps audit and sync operations restrictive", () => {
    assert.equal(migration.includes("audit_logs_no_update"), true);
    assert.equal(migration.includes("audit_logs_no_delete"), true);
    assert.equal(migration.includes("sync_operations_owner_insert"), true);
  });

  it("is reversible and has no obvious SQL duplication typos", () => {
    assert.equal(downMigration.includes("drop schema if exists finance cascade;"), true);
    assert.equal(downMigration.includes("drop schema if exists sync cascade;"), true);
    assert.equal(migration.includes("not not null"), false);
  });

  it("qualifies the notification outbox index", () => {
    assert.equal(migration.includes("on notifications.notification_outbox(status, created_at)"), true);
  });
});
