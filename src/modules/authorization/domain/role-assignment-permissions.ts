import type {
  PermissionGrant,
  PermissionScope,
  RoleCode,
} from "./permissions";

export const roleAssignmentPermissionCodes = {
  assignOperational: "identity.role_assignments.assign_operational",
  revokeOperational: "identity.role_assignments.revoke_operational",
  assignInstitutional: "identity.role_assignments.assign_institutional",
  revokeInstitutional: "identity.role_assignments.revoke_institutional",
  assignPrivileged: "identity.role_assignments.assign_privileged",
  revokePrivileged: "identity.role_assignments.revoke_privileged",
  approveMembership: "identity.membership.approve",
  rejectMembership: "identity.membership.reject",
} as const;

const operationalPermissions = [
  roleAssignmentPermissionCodes.assignOperational,
  roleAssignmentPermissionCodes.revokeOperational,
];

const institutionalPermissions = [
  roleAssignmentPermissionCodes.assignInstitutional,
  roleAssignmentPermissionCodes.revokeInstitutional,
  roleAssignmentPermissionCodes.assignPrivileged,
  roleAssignmentPermissionCodes.revokePrivileged,
];

const operationalRoleCodes = new Set<RoleCode>(["ENC_I", "ENC_E", "COL"]);
const institutionalRoleCodes = new Set<RoleCode>([
  "PRES",
  "SG",
  "TG",
  "VP",
  "ORG",
  "BUR",
]);

export function getRoleAssignmentPermissionCode(
  targetRole: RoleCode,
  operation: "assign" | "revoke",
): string | undefined {
  if (operationalRoleCodes.has(targetRole)) {
    return operation === "assign"
      ? roleAssignmentPermissionCodes.assignOperational
      : roleAssignmentPermissionCodes.revokeOperational;
  }

  if (institutionalRoleCodes.has(targetRole)) {
    return operation === "assign"
      ? roleAssignmentPermissionCodes.assignInstitutional
      : roleAssignmentPermissionCodes.revokeInstitutional;
  }

  if (targetRole === "ADMIN_TECH") {
    return operation === "assign"
      ? roleAssignmentPermissionCodes.assignPrivileged
      : roleAssignmentPermissionCodes.revokePrivileged;
  }

  return undefined;
}

export function getRoleAssignmentPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  const operationalGrants: PermissionGrant[] =
    scope.type === "project" || scope.type === "edition"
      ? operationalPermissions.map((permission) => ({
          role: "ORG",
          permission,
          scope,
          scopeMode: "exact",
          effect: "allow",
        }))
      : [];

  const institutionalGrants: PermissionGrant[] =
    scope.type === "organization"
      ? (["PRES", "SG"] as const).flatMap((role) =>
          institutionalPermissions.map((permission) => ({
            role,
            permission,
            scope,
            scopeMode: "exact" as const,
            effect: "allow" as const,
          })),
        )
      : [];

  const membershipGrants: PermissionGrant[] =
    scope.type === "organization"
      ? [
          {
            role: "ORG",
            permission: roleAssignmentPermissionCodes.approveMembership,
            scope,
            scopeMode: "exact",
            effect: "allow",
          },
          {
            role: "ORG",
            permission: roleAssignmentPermissionCodes.rejectMembership,
            scope,
            scopeMode: "exact",
            effect: "allow",
          },
        ]
      : [];

  return [...operationalGrants, ...institutionalGrants, ...membershipGrants];
}
