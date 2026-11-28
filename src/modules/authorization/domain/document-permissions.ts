import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const documentPermissionCodes = {
  readLinkedDocument: "documents.read_linked",
  uploadDocument: "documents.upload",
  createVersion: "documents.versions.create",
  requestValidation: "documents.validation.request",
  validateDocument: "documents.validation.approve",
  rejectDocument: "documents.validation.reject",
  manageAccess: "documents.access.manage",
  archiveDocument: "documents.archive",
  createSignedUrl: "documents.signed_urls.create",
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

export function getInitialDocumentPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "project" && scope.type !== "edition") {
    return [];
  }

  const grants: PermissionGrant[] = [
    ...bureauRoles.map((role) =>
      grant(role, documentPermissionCodes.readLinkedDocument, scope),
    ),
    ...(["SG", "ORG"] as const).flatMap((role) =>
      [
        documentPermissionCodes.uploadDocument,
        documentPermissionCodes.createVersion,
        documentPermissionCodes.requestValidation,
        documentPermissionCodes.manageAccess,
      ].map((permission) => grant(role, permission, scope)),
    ),
    ...instructorRoles.flatMap((role) =>
      [
        documentPermissionCodes.uploadDocument,
        documentPermissionCodes.createVersion,
        documentPermissionCodes.requestValidation,
      ].map((permission) => grant(role, permission, scope)),
    ),
    ...(["SG", "PRES"] as const).flatMap((role) =>
      [
        documentPermissionCodes.validateDocument,
        documentPermissionCodes.rejectDocument,
      ].map((permission) => grant(role, permission, scope)),
    ),
    grant("SG", documentPermissionCodes.archiveDocument, scope),
  ];

  return grants;
}

export function getFinancialDocumentPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "edition") {
    return [];
  }

  return (["TG", "VP", "PRES", "SG"] as const).map((role) =>
    grant(role, documentPermissionCodes.readLinkedDocument, scope),
  );
}
