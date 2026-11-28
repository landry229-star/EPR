import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getInitialStudentPermissionGrants,
  studentPermissionCodes,
} from "./student-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const organizationScope = { type: "organization", id: "epr" } as const;
const editionScope = { type: "edition", id: "edition-1" } as const;

function check(
  role: RoleCode,
  permission: string,
  scope: typeof organizationScope | typeof editionScope,
): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [{ userId: "user-1", role, scope }],
    grants: getInitialStudentPermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial student permissions", () => {
  it("allows the organizer to manage registrations only in the exact edition", () => {
    for (const permission of [
      studentPermissionCodes.readRegistration,
      studentPermissionCodes.createRegistration,
      studentPermissionCodes.updateRegistration,
    ]) {
      assert.equal(hasPermission(check("ORG", permission, editionScope)), true);
    }

    assert.equal(
      hasPermission({
        ...check("ORG", studentPermissionCodes.readRegistration, editionScope),
        scope: { type: "edition", id: "edition-2" },
      }),
      false,
    );
    assert.equal(
      hasPermission(
        check("ORG", studentPermissionCodes.readRegistration, organizationScope),
      ),
      false,
    );
  });

  it("allows parents to request a verified link without revealing student records", () => {
    assert.equal(
      hasPermission(
        check("PAR", studentPermissionCodes.requestGuardianLink, organizationScope),
      ),
      true,
    );
    assert.equal(
      hasPermission(
        check("PAR", studentPermissionCodes.readLinkedStudentRecord, editionScope),
      ),
      false,
    );
  });

  it("does not grant student-record access to roles without a confirmed assignment rule", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "BUR", "MEM", "ENC_I", "ENC_E", "COL", "PAR", "STU", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, studentPermissionCodes.readRegistration, editionScope),
        ),
        false,
      );
    }
  });

  it("does not enable broad student lookup by registration number", () => {
    assert.equal(
      hasPermission(
        check("PAR", "students.records.lookup_by_registration_number", organizationScope),
      ),
      false,
    );
  });
});
