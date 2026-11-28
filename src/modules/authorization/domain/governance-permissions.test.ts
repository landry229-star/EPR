import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getInitialGovernancePermissionGrants,
  governancePermissionCodes,
} from "./governance-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;

function check(role: RoleCode, permission: string): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope: organizationScope,
    assignments: [{ userId: "user-1", role, scope: organizationScope }],
    grants: getInitialGovernancePermissionGrants(organizationScope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial governance permissions", () => {
  it("limits meeting administration and minute preparation to the secretary general", () => {
    assert.equal(
      hasPermission(check("SG", governancePermissionCodes.createMeetings)),
      true,
    );
    assert.equal(
      hasPermission(check("SG", governancePermissionCodes.sendConvocations)),
      true,
    );
    assert.equal(
      hasPermission(check("SG", governancePermissionCodes.draftMinutes)),
      true,
    );
    assert.equal(
      hasPermission(check("PRES", governancePermissionCodes.createMeetings)),
      false,
    );
    assert.equal(
      hasPermission(check("ORG", governancePermissionCodes.draftMinutes)),
      false,
    );
  });

  it("allows bureau deliberation but withholds vote and minute-validation authority", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const) {
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.proposeDecisions)),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, governancePermissionCodes.participateInDeliberations),
        ),
        true,
      );
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.castVote)),
        false,
      );
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.validateMinutes)),
        false,
      );
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.manageVotes)),
        false,
      );
    }
  });

  it("does not grant access to disciplinary cases or individual vote results by default", () => {
    for (const role of ["PRES", "SG", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.readDisciplinaryCases)),
        false,
      );
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.readVoteResults)),
        false,
      );
    }
  });

  it("keeps governance grants at the exact organization scope", () => {
    assert.deepEqual(getInitialGovernancePermissionGrants({
      type: "project",
      id: "project-1",
    }), []);
    assert.equal(
      hasPermission({
        ...check("SG", governancePermissionCodes.createMeetings),
        scope: { type: "project", id: "project-1" },
      }),
      false,
    );
  });

  it("does not give non-bureau roles governance privileges", () => {
    for (const role of ["MEM", "ENC_I", "ENC_E", "COL", "PAR", "STU", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(check(role, governancePermissionCodes.readMeetings)),
        false,
      );
    }
  });
});
