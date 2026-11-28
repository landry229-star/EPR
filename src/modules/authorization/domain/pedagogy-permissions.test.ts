import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getInitialPedagogyPermissionGrants,
  pedagogyPermissionCodes,
} from "./pedagogy-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const editionScope = { type: "edition", id: "edition-1" } as const;
const anotherEditionScope = { type: "edition", id: "edition-2" } as const;
const groupScope = { type: "group", id: "group-1" } as const;

function check(
  role: RoleCode,
  permission: string,
  scope: typeof editionScope | typeof groupScope,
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
    grants: getInitialPedagogyPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial pedagogy permissions", () => {
  it("limits instructors to content and students in their exact assigned group", () => {
    for (const role of ["ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, pedagogyPermissionCodes.readAssignedStudents, groupScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, pedagogyPermissionCodes.recordAssessmentResults, groupScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(check(role, pedagogyPermissionCodes.publishResults, groupScope)),
        false,
      );
      assert.equal(
        hasPermission(check(role, pedagogyPermissionCodes.manageProgram, groupScope)),
        false,
      );
    }

    assert.equal(
      hasPermission({
        ...check(
          "ENC_I",
          pedagogyPermissionCodes.readAssignedStudents,
          groupScope,
        ),
        scope: { type: "group", id: "group-2" },
      }),
      false,
    );
  });

  it("separates result entry from validation and publication", () => {
    assert.equal(
      hasPermission(
        check("ENC_I", pedagogyPermissionCodes.recordAssessmentResults, editionScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ENC_I", pedagogyPermissionCodes.validateAssessmentResults, editionScope),
      ),
      false,
    );
    assert.equal(
      hasPermission(
        check("ORG", pedagogyPermissionCodes.validateAssessmentResults, editionScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ENC_I", pedagogyPermissionCodes.publishResults, editionScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", pedagogyPermissionCodes.publishResults, editionScope),
      ),
      false,
    );
  });

  it("does not grant parents result access before publication", () => {
    assert.equal(
      hasPermission(
        check("PAR", pedagogyPermissionCodes.readPublishedResults, editionScope),
      ),
      false,
    );
  });

  it("does not grant broad access to sensitive student difficulties", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "BUR", "MEM", "PAR", "STU", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, pedagogyPermissionCodes.readStudentDifficulties, editionScope),
        ),
        false,
      );
    }
  });

  it("keeps edition permissions scoped to that edition", () => {
    assert.equal(
      hasPermission({
        ...check(
          "ORG",
          pedagogyPermissionCodes.publishResults,
          editionScope,
        ),
        scope: anotherEditionScope,
      }),
      false,
    );
  });
});
