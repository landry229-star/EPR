import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const auditPermissionCodes = {
  readAuditLogs: "audit.logs.read",
  readSecurityEvents: "audit.security_events.read",
  reviewAuditEvents: "audit.reviews.create",
  exportAuditEvidence: "audit.evidence.export",
  manageRetentionPolicies: "audit.retention.manage",
  deleteAuditEvents: "audit.events.delete",
  updateAuditEvents: "audit.events.update",
} as const;

const reviewRoles = ["PRES", "SG", "VP"] as const satisfies readonly RoleCode[];

export function getInitialAuditPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "organization") {
    return [];
  }

  return reviewRoles.flatMap((role) =>
    [
      auditPermissionCodes.readAuditLogs,
      auditPermissionCodes.readSecurityEvents,
      auditPermissionCodes.reviewAuditEvents,
    ].map((permission) => ({
      role,
      permission,
      scope,
      scopeMode: "exact" as const,
      effect: "allow" as const,
    })),
  );
}
