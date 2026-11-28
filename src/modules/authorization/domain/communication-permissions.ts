import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const communicationPermissionCodes = {
  readThreads: "communication.threads.read",
  createThreads: "communication.threads.create",
  replyToThreads: "communication.threads.reply",
  editOwnMessages: "communication.messages.edit_own",
  moderateMessages: "communication.messages.moderate",
  manageThreads: "communication.threads.manage",
  createAnnouncements: "communication.announcements.create",
  publishAnnouncements: "communication.announcements.publish",
  submitParentRequest: "communication.parent_requests.submit",
  readOwnParentRequests: "communication.parent_requests.read_own",
  manageParentRequests: "communication.parent_requests.manage_assigned",
  respondToParentRequests: "communication.parent_requests.respond_assigned",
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

export function getInitialCommunicationPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "project" && scope.type !== "edition") {
    return [];
  }

  const internalGrants: PermissionGrant[] = [
    ...bureauRoles.flatMap((role) =>
      [
        communicationPermissionCodes.readThreads,
        communicationPermissionCodes.createThreads,
        communicationPermissionCodes.createAnnouncements,
        communicationPermissionCodes.publishAnnouncements,
      ].map((permission) => grant(role, permission, scope)),
    ),
    ...instructorRoles.flatMap((role) =>
      [
        communicationPermissionCodes.readThreads,
        communicationPermissionCodes.replyToThreads,
        communicationPermissionCodes.editOwnMessages,
      ].map((permission) => grant(role, permission, scope)),
    ),
    ...(["ORG", "PRES", "SG"] as const).flatMap((role) =>
      [
        communicationPermissionCodes.moderateMessages,
        communicationPermissionCodes.manageThreads,
      ].map((permission) => grant(role, permission, scope)),
    ),
  ];

  return internalGrants;
}

export function getParentCommunicationPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "organization") {
    return [];
  }

  return [
    grant("PAR", communicationPermissionCodes.submitParentRequest, scope),
    grant("PAR", communicationPermissionCodes.readOwnParentRequests, scope),
  ];
}
