import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127171000_02_governance_pedagogy_hr_attendance.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127171000_02_governance_pedagogy_hr_attendance.down.sql", import.meta.url);

describe("second Supabase migration lot", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("creates the four second-lot schemas", () => {
    for (const schema of ["governance", "pedagogy", "hr", "attendance"] ) {
      assert.equal(migration.includes(`create schema if not exists ${schema};`), true);
    }
  });

  it("includes versioned governance, pedagogical and attendance history", () => {
    assert.equal(migration.includes("governance.minutes_versions"), true);
    assert.equal(migration.includes("pedagogy.assessment_results"), true);
    assert.equal(migration.includes("hr.instructor_assignment_history"), true);
    assert.equal(migration.includes("attendance.record_history"), true);
  });

  it("keeps secret ballot participation separate from vote choice", () => {
    assert.equal(migration.includes("governance.vote_participations"), true);
    assert.equal(migration.includes("participated_at"), true);
  });

  it("defines RLS for sensitive and assigned data", () => {
    assert.equal(migration.includes("alter table pedagogy.assessment_results enable row level security;"), true);
    assert.equal(migration.includes("alter table hr.instructor_assignments enable row level security;"), true);
    assert.equal(migration.includes("alter table attendance.attendance_records enable row level security;"), true);
    assert.equal(migration.includes("disciplinary_cases_no_default_select"), true);
  });

  it("contains a reversible down migration", () => {
    assert.equal(downMigration.includes("drop table if exists attendance.record_history cascade;"), true);
    assert.equal(downMigration.includes("drop schema if exists governance cascade;"), true);
  });

  it("does not contain obvious SQL syntax typos", () => {
    assert.equal(migration.includes("not not null"), false);
  });
});
