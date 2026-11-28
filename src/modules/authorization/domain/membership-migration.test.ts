import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127182000_04_membership_requests.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127182000_04_membership_requests.down.sql", import.meta.url);
const activationMigrationPath = new URL("../../../../supabase/migrations/20261127183000_05_membership_account_activation.sql", import.meta.url);

describe("membership request migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");
  const activationMigration = readFileSync(activationMigrationPath, "utf8");

  it("creates a public-to-organizer membership request workflow", () => {
    assert.equal(migration.includes("create table identity.membership_requests"), true);
    assert.equal(migration.includes("membership_requests_public_insert"), true);
    assert.equal(migration.includes("membership_requests_organizer_select"), true);
    assert.equal(migration.includes("membership_requests_organizer_update"), true);
  });

  it("defaults and constrains the assigned role to member", () => {
    assert.equal(migration.includes("requested_role text not null default 'MEM'"), true);
    assert.equal(migration.includes("membership_requests_role_check"), true);
  });

  it("contains a reversible down migration", () => {
    assert.equal(downMigration.includes("drop table if exists identity.membership_requests cascade;"), true);
  });

  it("only creates the member profile and role after the approved account is confirmed", () => {
    assert.match(activationMigration, /new\.status = 'approuvee'/);
    assert.match(activationMigration, /new\.account_user_id is not null/);
    assert.match(activationMigration, /new\.activated_at is not null/);
    assert.match(activationMigration, /'MEM'/);
    assert.match(activationMigration, /on conflict \(auth_user_id\) do nothing/);
  });
});
