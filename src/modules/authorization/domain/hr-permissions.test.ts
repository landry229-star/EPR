import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getInitialHRPermissionGrants,
  hrPermissionCodes,
} from "./hr-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const projectScope = { type: "project", id: "project-1" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;
const groupScope = { type: "group", id: "group-1" } as const;

function check(
  role: RoleCode,
  permission: string,
  scope: typeof projectScope | typeof editionScope | typeof groupScope,
): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [
      {
        userId: "user-1",
        role,
        scope,
        ...(role === "ENC_I" || role === "ENC_E"
          ? { validUntil: "2026-12-31" }
          : {}),
      },
    ],
    grants: getInitialHRPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial HR permissions", () => {
  it("allows the organizer to manage instructor profiles and assignments in project scopes", () => {
    assert.equal(
      hasPermission(
        check("ORG", hrPermissionCodes.manageInstructorProfiles, projectScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", hrPermissionCodes.manageInstructorAssignments, editionScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", hrPermissionCodes.manageReplacements, groupScope),
      ),
      true,
    );
  });

  it("limits instructors to reading assignments within their assigned scope", () => {
    for (const role of ["ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, hrPermissionCodes.readInstructorAssignments, groupScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, hrPermissionCodes.manageInstructorAssignments, groupScope),
        ),
        false,
      );
    }

    assert.equal(
      hasPermission({
        ...check(
          "ENC_I",
          hrPermissionCodes.readInstructorAssignments,
          groupScope,
        ),
        scope: { type: "group", id: "group-2" },
      }),
      false,
    );
  });

  it("requires a bounded assignment for internal and external instructors", () => {
    for (const role of ["ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission({
          ...check(role, hrPermissionCodes.readInstructorAssignments, editionScope),
          assignments: [
            {
              userId: "user-1",
              role,
              scope: editionScope,
            },
          ],
        }),
        false,
      );
    }
  });

  it("allows remuneration proposals but never approves or records their payment", () => {
    assert.equal(
      hasPermission(
        check("ORG", hrPermissionCodes.proposeExternalRemuneration, editionScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", "hr.remuneration.approve", editionScope),
      ),
      false,
    );
    assert.equal(
      hasPermission(
        check("ORG", "hr.remuneration.record_payment", editionScope),
      ),
      false,
    );
    assert.equal(
      hasPermission(
        check("TG", "hr.remuneration.record_payment", editionScope),
      ),
      false,
    );
  });

  it("leaves confidential complaint access and review disabled pending case-level controls", () => {
    for (const role of ["SG", "ORG", "PRES", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, hrPermissionCodes.recordInstructorComplaint, projectScope),
        ),
        false,
      );
      assert.equal(
        hasPermission(
          check(role, hrPermissionCodes.investigateInstructorComplaint, projectScope),
        ),
        false,
      );
      assert.equal(
        hasPermission(
          check(role, hrPermissionCodes.reviewSeriousInstructorComplaint, projectScope),
        ),
        false,
      );
    }
  });
});
