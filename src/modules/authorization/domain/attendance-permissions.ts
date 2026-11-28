import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const attendancePermissionCodes = {
  readAttendance: "attendance.records.read",
  recordAttendance: "attendance.records.record",
  submitJustification: "attendance.justifications.submit",
  reviewJustification: "attendance.justifications.review",
  correctAttendanceRecord: "attendance.records.correct",
  validateSessionAttendance: "attendance.sessions.validate",
} as const;

const bureauRoles = ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const satisfies
  readonly RoleCode[];
const instructorRoles = ["ENC_I", "ENC_E"] as const satisfies readonly RoleCode[];

function grant(
  role: RoleCode,
  permission: string,
  scope: PermissionScope,
): PermissionGrant {
  return {
    role,
    permission,
    scope,
    scopeMode: "exact",
    effect: "allow",
  };
}

export function getInitialAttendancePermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "edition" && scope.type !== "group") {
    return [];
  }

  const bureauGrants: PermissionGrant[] = bureauRoles.flatMap((role) =>
    [
      attendancePermissionCodes.readAttendance,
      attendancePermissionCodes.recordAttendance,
    ].map((permission) => grant(role, permission, scope)),
  );

  const instructorGrants: PermissionGrant[] =
    scope.type === "group"
      ? instructorRoles.map((role) =>
          grant(role, attendancePermissionCodes.readAttendance, scope),
        )
      : [];

  return [...bureauGrants, ...instructorGrants];
}
