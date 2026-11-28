import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127185000_07_student_registration_creation.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127185000_07_student_registration_creation.down.sql", import.meta.url);

describe("student registration creation migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("creates only draft registrations", () => {
    assert.match(migration, /status = 'brouillon'/);
    assert.match(migration, /duplicate_confirmed = false/);
    assert.match(migration, /required_documents_present = false/);
    assert.match(migration, /group_compatible = false/);
  });

  it("requires an active edition organizer from the matching organization", () => {
    assert.match(migration, /r\.role_code = 'ORG'/);
    assert.match(migration, /r\.scope_type = 'edition'/);
    assert.match(migration, /student\.organization_id = project\.organization_id/);
  });

  it("contains a rollback", () => {
    assert.match(downMigration, /drop policy if exists registration_insert_organizer_draft/);
    assert.match(downMigration, /revoke insert on students\.registrations/);
  });
});
