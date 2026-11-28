import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const governancePermissionCodes = {
  readMeetings: "governance.meetings.read",
  createMeetings: "governance.meetings.create",
  manageMeetings: "governance.meetings.manage",
  manageParticipants: "governance.meetings.manage_participants",
  sendConvocations: "governance.meetings.send_convocations",
  readMinutes: "governance.minutes.read",
  draftMinutes: "governance.minutes.draft",
  updateDraftMinutes: "governance.minutes.update_draft",
  submitMinutesForValidation: "governance.minutes.submit_for_validation",
  validateMinutes: "governance.minutes.validate",
  archiveMinutes: "governance.minutes.archive",
  readDecisions: "governance.decisions.read",
  proposeDecisions: "governance.decisions.propose",
  participateInDeliberations: "governance.decisions.participate_in_deliberations",
  castVote: "governance.votes.cast",
  manageVotes: "governance.votes.manage",
  readVoteResults: "governance.votes.read_results",
  readDisciplinaryCases: "governance.discipline.read",
  manageDisciplinaryCases: "governance.discipline.manage",
  decideDisciplinaryCases: "governance.discipline.decide",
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

export function getInitialGovernancePermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "organization") {
    return [];
  }

  const bureauGrants: PermissionGrant[] = bureauRoles.flatMap((role) =>
    [
      governancePermissionCodes.readMeetings,
      governancePermissionCodes.readMinutes,
      governancePermissionCodes.readDecisions,
      governancePermissionCodes.proposeDecisions,
      governancePermissionCodes.participateInDeliberations,
    ].map((permission) => grant(role, permission, scope)),
  );

  const secretaryGeneralGrants = [
    governancePermissionCodes.createMeetings,
    governancePermissionCodes.manageMeetings,
    governancePermissionCodes.manageParticipants,
    governancePermissionCodes.sendConvocations,
    governancePermissionCodes.draftMinutes,
    governancePermissionCodes.updateDraftMinutes,
    governancePermissionCodes.submitMinutesForValidation,
    governancePermissionCodes.archiveMinutes,
  ].map((permission) => grant("SG", permission, scope));

  return [...bureauGrants, ...secretaryGeneralGrants];
}
