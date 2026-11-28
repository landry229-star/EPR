import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127186000_08_pedagogy_assessment_creation.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127186000_08_pedagogy_assessment_creation.down.sql", import.meta.url);

describe("pedagogy assessment migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("allows only an organizer to create a draft assessment", () => {
    assert.match(migration, /create policy pedagogy_assessments_org_insert/);
    assert.match(migration, /status = 'brouillon'/);
    assert.match(migration, /identity\.has_role\('ORG', 'edition'/);
  });

  it("limits result entry to assigned instructors and the creating profile", () => {
    assert.match(migration, /create policy pedagogy_assessment_results_instructor_insert/);
    assert.match(migration, /identity\.has_role\('ENC_I', 'group'/);
    assert.match(migration, /created_by = identity\.auth_profile_id\(\)/);
  });

  it("contains a rollback", () => {
    assert.match(downMigration, /drop policy if exists pedagogy_assessment_results_instructor_insert/);
    assert.match(downMigration, /drop policy if exists pedagogy_assessments_org_insert/);
  });
});
