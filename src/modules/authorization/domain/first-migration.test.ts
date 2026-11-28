import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127170000_01_core_identity_projects_students.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127170000_01_core_identity_projects_students.down.sql", import.meta.url);

describe("first Supabase migration lot", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("creates the four first-lot schemas", () => {
    for (const schema of ["core", "identity", "projects", "students"] ) {
      assert.equal(migration.includes(`create schema if not exists ${schema};`), true);
    }
  });

  it("uses UUID primary keys and explicit uniqueness", () => {
    assert.equal(migration.includes("id uuid primary key default gen_random_uuid()"), true);
    assert.equal(migration.includes("students_registration_number_unique"), true);
    assert.equal(migration.includes("registrations_edition_student_unique"), true);
    assert.equal(migration.includes("student_guardians_one_active_idx"), true);
  });

  it("enables RLS and keeps sensitive tables protected", () => {
    assert.equal(migration.includes("alter table core.organizations enable row level security;"), true);
    assert.equal(migration.includes("alter table students.students enable row level security;"), true);
    assert.equal(migration.includes("alter table identity.user_roles enable row level security;"), true);
  });

  it("provides a down migration for the first lot", () => {
    assert.equal(downMigration.includes("drop schema if exists students cascade;"), true);
    assert.equal(downMigration.includes("drop schema if exists core cascade;"), true);
  });
});
