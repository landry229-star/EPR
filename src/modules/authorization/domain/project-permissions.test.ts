import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getInitialProjectPermissionGrants,
  projectPermissionCodes,
} from "./project-permissions.ts";
import { hasPermission, type PermissionCheck } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const projectScope = { type: "project", id: "project-1" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;

function check(
  role: "ORG" | "PRES" | "SG" | "TG" | "VP" | "BUR" | "MEM",
  scope: typeof organizationScope | typeof projectScope | typeof editionScope,
  permission: string,
): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [{ userId: "user-1", role, scope }],
    grants: getInitialProjectPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial project permissions", () => {
  it("limits project creation to the organizer at the organization scope", () => {
    assert.equal(
      hasPermission(
        check("ORG", organizationScope, projectPermissionCodes.createProject),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("PRES", organizationScope, projectPermissionCodes.createProject),
      ),
      false,
    );
  });

  it("allows the organizer to prepare and manage an edition without bypassing board decisions", () => {
    assert.equal(
      hasPermission(
        check("ORG", editionScope, projectPermissionCodes.prepareLaunch),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", editionScope, projectPermissionCodes.voteLaunch),
      ),
      true,
    );
    assert.equal(
      hasPermission(check("ORG", editionScope, "projects.editions.activate")),
      false,
    );
  });

  it("gives bureau roles voting permissions without granting unilateral transitions", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const) {
      assert.equal(
        hasPermission(
          check(role, editionScope, projectPermissionCodes.voteClosure),
        ),
        true,
      );
      assert.equal(
        hasPermission(check(role, editionScope, "projects.editions.close")),
        false,
      );
    }

    assert.equal(
      hasPermission(
        check("MEM", editionScope, projectPermissionCodes.voteClosure),
      ),
      false,
    );
  });

  it("keeps project and edition decisions in their exact scope", () => {
    assert.equal(
      hasPermission(
        check("ORG", projectScope, projectPermissionCodes.createEdition),
      ),
      true,
    );
    assert.equal(
      hasPermission({
        ...check("ORG", projectScope, projectPermissionCodes.createEdition),
        scope: { type: "project", id: "project-2" },
      }),
      false,
    );
    assert.equal(
      hasPermission(
        check("PRES", projectScope, projectPermissionCodes.voteMajorChange),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("PRES", editionScope, projectPermissionCodes.voteMajorChange),
      ),
      false,
    );
  });
});
