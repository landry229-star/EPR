import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attendancePermissionCodes,
  getInitialAttendancePermissionGrants,
} from "./attendance-permissions.ts";
import { hasPermission, type PermissionCheck, type RoleCode } from "./permissions.ts";

const editionScope = { type: "edition", id: "edition-1" } as const;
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
    grants: getInitialAttendancePermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial attendance permissions", () => {
  it("allows current bureau roles to read and record attendance in the exact session scope", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const) {
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.readAttendance, editionScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.recordAttendance, editionScope),
        ),
        true,
      );
    }

    assert.equal(
      hasPermission({
        ...check("ORG", attendancePermissionCodes.recordAttendance, groupScope),
        scope: { type: "group", id: "group-2" },
      }),
      false,
    );
  });

  it("allows instructors to read attendance only in their assigned group", () => {
    for (const role of ["ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.readAttendance, groupScope),
        ),
        true,
      );
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.recordAttendance, groupScope),
        ),
        false,
      );
    }

    assert.equal(
      hasPermission({
        ...check("ENC_I", attendancePermissionCodes.readAttendance, groupScope),
        scope: { type: "group", id: "group-2" },
      }),
      false,
    );
  });

  it("does not grant validation or correction until their rules are confirmed", () => {
    for (const role of ["PRES", "SG", "TG", "VP", "ORG", "BUR", "ENC_I", "ENC_E"] as const) {
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.reviewJustification, groupScope),
        ),
        false,
      );
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.correctAttendanceRecord, groupScope),
        ),
        false,
      );
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.validateSessionAttendance, groupScope),
        ),
        false,
      );
    }
  });

  it("does not grant parents justification access without a verified guardian relationship", () => {
    assert.equal(
      hasPermission(
        check("PAR", attendancePermissionCodes.submitJustification, editionScope),
      ),
      false,
    );
  });

  it("does not grant attendance access to unrelated roles or broader scopes", () => {
    for (const role of ["MEM", "COL", "PAR", "STU", "ADMIN_TECH"] as const) {
      assert.equal(
        hasPermission(
          check(role, attendancePermissionCodes.readAttendance, groupScope),
        ),
        false,
      );
    }

    assert.deepEqual(
      getInitialAttendancePermissionGrants({
        type: "organization",
        id: "epr",
      }),
      [],
    );
  });
});
