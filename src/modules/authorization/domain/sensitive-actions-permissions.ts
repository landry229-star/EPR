import type { PermissionGrant, PermissionScope } from "./permissions";

export const sensitiveActionPermissionCodes = {
  validateRoutine: "sensitive.validate_routine",
  validateInstitutional: "sensitive.validate_institutional",
  authorizePedagogicalPublication: "pedagogy.results.authorize_publication",
  publishPedagogicalResult: "pedagogy.results.publish",
  exportSensitiveData: "sensitive.export",
  administerPlatform: "sensitive.administer_platform",
  performTemporaryIncidentElevation: "security.temporary_incident_elevation",
} as const;

function grant(role: "ORG" | "PRES" | "SG" | "ENC_I" | "ENC_E" | "ADMIN_TECH", permission: string, scope: PermissionScope): PermissionGrant {
  return {
    role,
    permission,
    scope,
    scopeMode: "exact",
    effect: "allow",
  };
}

export function getSensitiveActionPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type === "edition") {
    return [
      grant("ORG", sensitiveActionPermissionCodes.validateRoutine, scope),
      grant("ORG", sensitiveActionPermissionCodes.authorizePedagogicalPublication, scope),
      grant("ENC_I", sensitiveActionPermissionCodes.publishPedagogicalResult, scope),
      grant("ENC_E", sensitiveActionPermissionCodes.publishPedagogicalResult, scope),
      grant("ORG", sensitiveActionPermissionCodes.exportSensitiveData, scope),
      grant("PRES", sensitiveActionPermissionCodes.exportSensitiveData, scope),
      grant("SG", sensitiveActionPermissionCodes.exportSensitiveData, scope),
    ];
  }

  if (scope.type === "organization") {
    return [
      grant("PRES", sensitiveActionPermissionCodes.validateInstitutional, scope),
      grant("SG", sensitiveActionPermissionCodes.validateInstitutional, scope),
      grant("PRES", sensitiveActionPermissionCodes.exportSensitiveData, scope),
      grant("SG", sensitiveActionPermissionCodes.exportSensitiveData, scope),
    ];
  }

  return [];
}

export function hasTemporaryTechnicalElevation(
  actorRole: "ADMIN_TECH",
  incidentApprovedBy: readonly ("PRES" | "SG")[],
  elevationExpiresAt: string,
  now: Date,
): boolean {
  if (
    incidentApprovedBy.indexOf("PRES") < 0 &&
    incidentApprovedBy.indexOf("SG") < 0
  ) {
    return false;
  }

  const expiresAt = new Date(elevationExpiresAt);
  return (
    Number.isFinite(expiresAt.getTime()) &&
    expiresAt.getTime() > now.getTime()
  );
}
