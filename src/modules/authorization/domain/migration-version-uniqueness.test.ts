import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { describe, it } from "node:test";

const migrationDirectory = new URL("../../../../supabase/migrations/", import.meta.url);

describe("Supabase migration versions", () => {
  const sqlFiles = readdirSync(migrationDirectory).filter((file) => file.endsWith(".sql"));
  const versions = sqlFiles.map((file) => file.match(/^(\d{14})_.+\.sql$/)?.[1]);

  it("contains only uniquely versioned forward migrations", () => {
    assert.equal(versions.every((version) => version !== undefined), true);
    assert.equal(new Set(versions).size, versions.length);
    assert.equal(sqlFiles.some((file) => file.endsWith(".down.sql")), false);
  });
});
