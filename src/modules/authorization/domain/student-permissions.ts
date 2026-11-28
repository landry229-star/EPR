import type { PermissionGrant, PermissionScope } from "./permissions";

export const studentPermissionCodes = {
  readRegistration: "students.registrations.read",
  createRegistration: "students.registrations.create",
  updateRegistration: "students.registrations.update",
  requestGuardianLink: "students.guardian_links.request",
  readLinkedStudentRecord: "students.records.read_linked",
} as const;

export function getInitialStudentPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type === "edition") {
    return [
      studentPermissionCodes.readRegistration,
      studentPermissionCodes.createRegistration,
      studentPermissionCodes.updateRegistration,
    ].map((permission) => ({
      role: "ORG",
      permission,
      scope,
      scopeMode: "exact",
      effect: "allow",
    }));
  }

  if (scope.type === "organization") {
    return [
      {
        role: "PAR",
        permission: studentPermissionCodes.requestGuardianLink,
        scope,
        scopeMode: "exact",
        effect: "allow",
      },
    ];
  }

  return [];
}
