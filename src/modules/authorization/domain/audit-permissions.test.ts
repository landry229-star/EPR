import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditPermissionCodes,
  getInitialAuditPermissionGrants,
} from "./audit-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const projectScope = { type: "project", id: "project-1" } as const;

function check(role: RoleCode, permission: string): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope: organizationScope,
    assignments: [{ userId: "user-1", role, scope: organizationScope }],
    grants: getInitialAuditPermissionGrants(organizationScope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial audit permissions", () => {
  it("limits audit review to designated oversight roles", () => {
    for (const role of ["PRES", "SG", "VP"] as const) {
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.readAuditLogs)),
        true,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.readSecurityEvents)),
        true,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.reviewAuditEvents)),
        true,
      );
    }

    for (const role of ["TG", "ORG", "BUR", "MEM", "ENC_I", "ENC_E", "COL", "PAR", "STU", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.readAuditLogs)),
        false,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.readSecurityEvents)),
        false,
      );
    }
  });

  it("does not allow reviewers to export, modify, delete, or change retention policies", () => {
    for (const role of ["PRES", "SG", "VP"] as const) {
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.exportAuditEvidence)),
        false,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.deleteAuditEvents)),
        false,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.updateAuditEvents)),
        false,
      );
      assert.equal(
        hasPermission(check(role, auditPermissionCodes.manageRetentionPolicies)),
        false,
      );
    }
  });

  it("keeps audit grants at the organization scope", () => {
    assert.deepEqual(getInitialAuditPermissionGrants(projectScope), []);
    assert.equal(
      hasPermission({
        ...check("PRES", auditPermissionCodes.readAuditLogs),
        scope: projectScope,
      }),
      false,
    );
  });
});
