import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getRoleAssignmentPermissionCode,
  getRoleAssignmentPermissionGrants,
  roleAssignmentPermissionCodes,
} from "./role-assignment-permissions.ts";
import { hasPermission, type PermissionCheck } from "./permissions.ts";

const projectScope = { type: "project", id: "project-1" } as const;
const organizationScope = { type: "organization", id: "epr" } as const;

function check(
  role: "ORG" | "PRES" | "SG" | "TG",
  scope: typeof projectScope | typeof organizationScope,
  permission: string,
): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [{ userId: "user-1", role, scope }],
    grants: getRoleAssignmentPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("role assignment permissions", () => {
  it("maps operational roles separately from institutional roles", () => {
    assert.equal(
      getRoleAssignmentPermissionCode("ENC_E", "assign"),
      roleAssignmentPermissionCodes.assignOperational,
    );
    assert.equal(
      getRoleAssignmentPermissionCode("PRES", "assign"),
      roleAssignmentPermissionCodes.assignInstitutional,
    );
    assert.equal(
      getRoleAssignmentPermissionCode("ADMIN_TECH", "revoke"),
      roleAssignmentPermissionCodes.revokePrivileged,
    );
    assert.equal(getRoleAssignmentPermissionCode("PAR", "assign"), undefined);
    assert.equal(getRoleAssignmentPermissionCode("MEM", "assign"), undefined);
  });

  it("allows the organizer to approve or reject membership requests", () => {
    assert.equal(
      hasPermission(
        check("ORG", organizationScope, roleAssignmentPermissionCodes.approveMembership),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", organizationScope, roleAssignmentPermissionCodes.rejectMembership),
      ),
      true,
    );
  });

  it("allows the organizer to manage operational roles within a project", () => {
    assert.equal(
      hasPermission(
        check("ORG", projectScope, roleAssignmentPermissionCodes.assignOperational),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", projectScope, roleAssignmentPermissionCodes.assignPrivileged),
      ),
      false,
    );
  });

  it("reserves institutional and privileged role assignments for the president and secretary general", () => {
    assert.equal(
      hasPermission(
        check(
          "PRES",
          organizationScope,
          roleAssignmentPermissionCodes.assignPrivileged,
        ),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check(
          "SG",
          organizationScope,
          roleAssignmentPermissionCodes.revokeInstitutional,
        ),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check(
          "TG",
          organizationScope,
          roleAssignmentPermissionCodes.assignInstitutional,
        ),
      ),
      false,
    );
  });
});
