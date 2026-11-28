import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const projectPermissionCodes = {
  createProject: "projects.projects.create",
  createEdition: "projects.editions.create",
  manageRoutine: "projects.editions.manage_routine",
  prepareLaunch: "projects.editions.prepare_launch",
  requestSuspension: "projects.editions.request_suspension",
  prepareClosure: "projects.editions.prepare_closure",
  requestReopen: "projects.editions.request_reopen",
  voteMajorChange: "projects.projects.vote_major_change",
  voteLaunch: "projects.editions.vote_launch",
  voteSuspension: "projects.editions.vote_suspension",
  voteResumption: "projects.editions.vote_resumption",
  voteClosure: "projects.editions.vote_closure",
  voteReopen: "projects.editions.vote_reopen",
} as const;

const bureauRoles = ["PRES", "SG", "TG", "VP", "ORG", "BUR"] as const satisfies
  readonly RoleCode[];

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

export function getInitialProjectPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type === "organization") {
    return [grant("ORG", projectPermissionCodes.createProject, scope)];
  }

  if (scope.type === "project") {
    return [
      grant("ORG", projectPermissionCodes.createEdition, scope),
      grant("ORG", projectPermissionCodes.manageRoutine, scope),
      ...bureauRoles.map((role) =>
        grant(role, projectPermissionCodes.voteMajorChange, scope),
      ),
    ];
  }

  if (scope.type === "edition") {
    return [
      grant("ORG", projectPermissionCodes.manageRoutine, scope),
      grant("ORG", projectPermissionCodes.prepareLaunch, scope),
      grant("ORG", projectPermissionCodes.requestSuspension, scope),
      grant("ORG", projectPermissionCodes.prepareClosure, scope),
      grant("ORG", projectPermissionCodes.requestReopen, scope),
      ...bureauRoles.flatMap((role) =>
        [
          projectPermissionCodes.voteLaunch,
          projectPermissionCodes.voteSuspension,
          projectPermissionCodes.voteResumption,
          projectPermissionCodes.voteClosure,
          projectPermissionCodes.voteReopen,
        ].map((permission) => grant(role, permission, scope)),
      ),
    ];
  }

  return [];
}
