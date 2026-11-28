import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const testPath = new URL("../../../../supabase/tests/rls_first_lot.test.sql", import.meta.url);
const seedPath = new URL("../../../../supabase/seed.sql", import.meta.url);

describe("RLS test specification", () => {
  const testSql = readFileSync(testPath, "utf8");
  const seedSql = readFileSync(seedPath, "utf8");

  it("covers positive and negative first-lot RLS cases", () => {
    assert.equal(testSql.includes("Ordinary member cannot read student dossiers"), true);
    assert.equal(testSql.includes("Parent verified for one child"), true);
    assert.equal(testSql.includes("President can read profiles"), true);
  });

  it("provides deterministic demo identities and guardian seed", () => {
    assert.equal(seedSql.includes("EPR-2026-0001"), true);
    assert.equal(seedSql.includes("34111111-1111-4111-8111-111111111111"), true);
    assert.equal(seedSql.includes("'verifie', now()"), true);
  });

  it("uses pgTAP plan and finish", () => {
    assert.equal(testSql.includes("create extension if not exists pgtap"), true);
    assert.equal(testSql.includes("select plan(8)"), true);
    assert.equal(testSql.includes("select * from finish()"), true);
  });
});
