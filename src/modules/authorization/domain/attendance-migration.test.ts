import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127187000_09_attendance_recording.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127187000_09_attendance_recording.down.sql", import.meta.url);

describe("attendance recording migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("allows bureau roles to create planned sessions in the exact edition", () => {
    assert.match(migration, /create policy attendance_sessions_bureau_insert/);
    assert.match(migration, /status = 'planifiee'/);
    assert.match(migration, /r\.role_code in \('PRES','SG','TG','VP','ORG','BUR'\)/);
  });

  it("allows attendance records only while the session is open", () => {
    assert.match(migration, /create policy attendance_records_bureau_insert_exact/);
    assert.match(migration, /s\.status = 'ouverte'/);
    assert.match(migration, /recorded_by = identity\.auth_profile_id\(\)/);
  });

  it("contains a rollback", () => {
    assert.match(downMigration, /drop policy if exists attendance_sessions_bureau_insert/);
    assert.match(downMigration, /drop policy if exists attendance_records_bureau_insert_exact/);
  });
});
