export const permissionActions = [
  "read",
  "create",
  "update",
  "validate",
  "validate_provisional",
  "publish",
  "export",
  "admin",
  "execute",
  "record_provisional",
  "delete",
] as const;

export type PermissionAction = (typeof permissionActions)[number];
export type RoleCode =
  | "PRES"
  | "SG"
  | "TG"
  | "VP"
  | "ORG"
  | "BUR"
  | "MEM"
  | "ENC_I"
  | "ENC_E"
  | "COL"
  | "PAR"
  | "STU"
  | "ADMIN_TECH";
export type PermissionScopeType = "organization" | "project" | "edition" | "group";
export type ScopeMode = "exact" | "descendants";

export interface PermissionScope {
  type: PermissionScopeType;
  id: string;
}

export interface RoleAssignment {
  userId: string;
  role: RoleCode;
  scope: PermissionScope;
  scopeMode?: ScopeMode;
  validFrom?: string | null;
  validUntil?: string | null;
}

export interface PermissionGrant {
  role: RoleCode;
  permission: string;
  scope: PermissionScope;
  scopeMode?: ScopeMode;
  effect: "allow" | "deny";
}

export interface PermissionCheck {
  userId: string;
  permission: string;
  scope: PermissionScope;
  assignments: readonly RoleAssignment[];
  grants: readonly PermissionGrant[];
  trustedScopePath?: readonly PermissionScope[];
  at?: Date;
}

const scopeOrder: readonly PermissionScopeType[] = [
  "organization",
  "project",
  "edition",
  "group",
];

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed) &&
    new Date(parsed).toISOString().slice(0, 10) === value
  );
}

function isAssignmentActive(assignment: RoleAssignment, date: string): boolean {
  if (
    ((assignment.role === "ENC_I" ||
      assignment.role === "ENC_E" ||
      assignment.role === "COL") &&
      !assignment.validUntil) ||
    (assignment.validFrom && !isValidDateOnly(assignment.validFrom)) ||
    (assignment.validUntil && !isValidDateOnly(assignment.validUntil)) ||
    (assignment.validFrom &&
      assignment.validUntil &&
      assignment.validFrom > assignment.validUntil)
  ) {
    return false;
  }

  return (
    (!assignment.validFrom || assignment.validFrom <= date) &&
    (!assignment.validUntil || assignment.validUntil >= date)
  );
}

function sameScope(left: PermissionScope, right: PermissionScope): boolean {
  return left.type === right.type && left.id === right.id;
}

function hasValidScopePath(
  path: readonly PermissionScope[] | undefined,
  target: PermissionScope,
): path is readonly PermissionScope[] {
  if (!path || path.length === 0 || !sameScope(path[path.length - 1], target)) {
    return false;
  }

  return path.every(
    (scope, index) =>
      scope.type === scopeOrder[index] &&
      scope.id.trim().length > 0 &&
      scopeOrder[index] !== undefined,
  ) && path.length === scopeOrder.indexOf(target.type) + 1;
}

function scopeCovers(
  scope: PermissionScope,
  mode: ScopeMode | undefined,
  target: PermissionScope,
  trustedScopePath: readonly PermissionScope[] | undefined,
): boolean {
  if (sameScope(scope, target)) {
    return true;
  }

  if (
    mode !== "descendants" ||
    !hasValidScopePath(trustedScopePath, target)
  ) {
    return false;
  }

  const targetIndex = trustedScopePath.length - 1;
  const scopeIndex = trustedScopePath.findIndex((entry) =>
    sameScope(entry, scope),
  );

  return scopeIndex >= 0 && scopeIndex < targetIndex;
}

export function hasPermission(check: PermissionCheck): boolean {
  if (
    !check.userId.trim() ||
    !check.permission.trim() ||
    !check.scope.id.trim() ||
    !scopeOrder.includes(check.scope.type)
  ) {
    return false;
  }

  const evaluatedAt = check.at ?? new Date();
  if (!Number.isFinite(evaluatedAt.getTime())) {
    return false;
  }

  const date = evaluatedAt.toISOString().slice(0, 10);
  const applicableRoles = new Set(
    check.assignments
      .filter(
        (assignment) =>
          assignment.userId === check.userId &&
          scopeCovers(
            assignment.scope,
            assignment.scopeMode,
            check.scope,
            check.trustedScopePath,
          ) &&
          isAssignmentActive(assignment, date),
      )
      .map((assignment) => assignment.role),
  );

  const applicableGrants = check.grants.filter(
    (grant) =>
      applicableRoles.has(grant.role) &&
      grant.permission === check.permission &&
      scopeCovers(
        grant.scope,
        grant.scopeMode,
        check.scope,
        check.trustedScopePath,
      ),
  );

  return (
    applicableGrants.some((grant) => grant.effect === "allow") &&
    !applicableGrants.some((grant) => grant.effect === "deny")
  );
}
