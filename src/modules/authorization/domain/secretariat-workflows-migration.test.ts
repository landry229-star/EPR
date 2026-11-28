import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migrationPath = new URL("../../../../supabase/migrations/20261128104000_13_secretariat_workflows.sql", import.meta.url);
const rollbackPath = new URL("../../../../supabase/rollback/20261128104000_13_secretariat_workflows.down.sql", import.meta.url);

describe("Secretariat General workflow migration", () => {
  const migration = readFileSync(migrationPath, "utf8");
  const rollback = readFileSync(rollbackPath, "utf8");

  it("adds organization-scoped meeting management with append-only history", () => {
    assert.match(migration, /create table governance\.meeting_events/);
    assert.match(migration, /create or replace function governance\.manage_meeting/);
    assert.match(migration, /identity\.has_role\('SG','organization',target_organization_id\)/);
    assert.match(migration, /create policy governance_meeting_participants_sg_read/);
  });

  it("versions meeting minutes and prevents editing validated records", () => {
    assert.match(migration, /create or replace function governance\.save_minutes/);
    assert.match(migration, /Un procès-verbal validé est immuable/);
    assert.match(migration, /governance\.minutes_versions/);
    assert.match(migration, /'submit'/);
  });

  it("tracks decision execution, assigned owners and evidence in a separate event log", () => {
    assert.match(migration, /create table governance\.decision_events/);
    assert.match(migration, /create or replace function governance\.manage_decision/);
    assert.match(migration, /execution_evidence/);
    assert.match(migration, /Une décision adoptée et une preuve d’exécution sont requises/);
  });

  it("scopes administrative request handling to the requester's organization", () => {
    assert.match(migration, /create policy communication_parent_requests_sg_read/);
    assert.match(migration, /create or replace function communication\.manage_parent_request/);
    assert.match(migration, /where id=target_request_id and organization_id=target_organization_id/);
    assert.match(migration, /create table communication\.parent_request_events/);
  });

  it("keeps confidential archive classes outside Secretariat General access", () => {
    assert.match(migration, /confidentiality in \('internal','restricted'\)/);
    assert.match(migration, /create policy epr_documents_sg_organization_read/);
    assert.match(migration, /create or replace function documents\.manage_archive_document/);
    assert.match(migration, /create or replace function documents\.create_archive_document/);
    assert.match(migration, /create or replace function documents\.add_archive_version/);
    assert.match(migration, /and confidentiality in \('internal','restricted'\)\s+and identity\.has_role\('SG'/);
  });

  it("provides a rollback for the local workflow schema", () => {
    assert.match(rollback, /drop table if exists communication\.parent_request_events/);
    assert.match(rollback, /drop function if exists governance\.manage_meeting/);
    assert.match(rollback, /drop column if exists execution_evidence/);
  });
});
