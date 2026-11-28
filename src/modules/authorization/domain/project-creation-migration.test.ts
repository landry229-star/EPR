import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261127184000_06_project_creation_policies.sql", import.meta.url);
const downMigrationPath = new URL("../../../../supabase/rollback/20261127184000_06_project_creation_policies.down.sql", import.meta.url);

describe("project creation migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const downMigration = readFileSync(downMigrationPath, "utf8");

  it("only lets an organization-scoped organizer create a project", () => {
    assert.match(migration, /create policy projects_insert_organizer/);
    assert.match(migration, /identity\.has_role\('ORG', 'organization', projects\.projects\.organization_id\)/);
    assert.match(migration, /grant insert on projects\.projects to authenticated/);
  });

  it("only lets a project-scoped organizer create an edition", () => {
    assert.match(migration, /create policy editions_insert_organizer/);
    assert.match(migration, /identity\.has_role\('ORG', 'project', p\.id\)/);
    assert.match(migration, /grant insert on projects\.editions to authenticated/);
  });

  it("scopes project reads to the authenticated user's organization", () => {
    assert.match(migration, /p\.organization_id = projects\.projects\.organization_id/);
    assert.match(migration, /r\.scope_id = projects\.projects\.organization_id/);
  });

  it("provides a rollback for policies and grants", () => {
    assert.match(downMigration, /drop policy if exists projects_insert_organizer/);
    assert.match(downMigration, /revoke insert on projects\.projects from authenticated/);
    assert.match(downMigration, /drop policy if exists editions_insert_organizer/);
    assert.match(downMigration, /revoke insert on projects\.editions from authenticated/);
  });
});
