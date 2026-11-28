import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findContradictoryPermissionGrants,
  getConsolidatedPermissionGrants,
  openPermissionDecisions,
} from "./permission-matrix.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const projectScope = { type: "project", id: "project-1" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;
const groupScope = { type: "group", id: "group-1" } as const;

describe("consolidated permission matrix", () => {
  it("deduplicates grants from all authorization modules", () => {
    const grants = getConsolidatedPermissionGrants([
      organizationScope,
      projectScope,
      editionScope,
      groupScope,
    ]);

    assert.ok(grants.length > 0);

    const keys = new Set<string>();
    for (const grant of grants) {
      const key = [
        grant.role,
        grant.permission,
        grant.scope.type,
        grant.scope.id,
        grant.scopeMode ?? "exact",
        grant.effect,
      ].join("|");
      assert.equal(keys.has(key), false);
      keys.add(key);
    }
  });

  it("has no unresolved permission matrix decisions after D0 consolidation", () => {
    assert.equal(openPermissionDecisions.length, 0);
  });

  it("detects contradictory allow and deny grants", () => {
    const contradictory = [
      {
        role: "ORG" as const,
        permission: "projects.editions.activate",
        scope: editionScope,
        scopeMode: "exact" as const,
        effect: "allow" as const,
      },
      {
        role: "ORG" as const,
        permission: "projects.editions.activate",
        scope: editionScope,
        scopeMode: "exact" as const,
        effect: "deny" as const,
      },
    ];

    assert.equal(findContradictoryPermissionGrants(contradictory).length, 1);
    assert.equal(
      findContradictoryPermissionGrants([
        {
          role: "ORG",
          permission: "projects.editions.activate",
          scope: editionScope,
          scopeMode: "exact",
          effect: "allow",
        },
      ]).length,
      0,
    );
  });

  it("does not create grants from an empty scope list", () => {
    assert.deepEqual(getConsolidatedPermissionGrants([]), []);
  });
});
