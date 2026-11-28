import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const hrPermissionCodes = {
  manageInstructorProfiles: "hr.instructors.manage_profiles",
  readInstructorAssignments: "hr.instructors.read_assignments",
  manageInstructorAssignments: "hr.instructors.manage_assignments",
  manageReplacements: "hr.instructors.manage_replacements",
  manageEvaluationCampaigns: "hr.instructors.manage_evaluation_campaigns",
  proposeExternalRemuneration: "hr.remuneration.propose",
  recordInstructorComplaint: "hr.cases.record_complaint",
  investigateInstructorComplaint: "hr.cases.investigate",
  reviewSeriousInstructorComplaint: "hr.cases.review_serious",
} as const;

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

export function getInitialHRPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type === "project") {
    return [
      grant("ORG", hrPermissionCodes.manageInstructorProfiles, scope),
      grant("ORG", hrPermissionCodes.manageEvaluationCampaigns, scope),
      grant("ORG", hrPermissionCodes.proposeExternalRemuneration, scope),
    ];
  }

  if (scope.type === "edition" || scope.type === "group") {
    return [
      grant("ORG", hrPermissionCodes.manageInstructorProfiles, scope),
      grant("ORG", hrPermissionCodes.manageInstructorAssignments, scope),
      grant("ORG", hrPermissionCodes.manageReplacements, scope),
      grant("ORG", hrPermissionCodes.manageEvaluationCampaigns, scope),
      grant("ORG", hrPermissionCodes.proposeExternalRemuneration, scope),
      ...instructorRoles.map((role) =>
        grant(role, hrPermissionCodes.readInstructorAssignments, scope),
      ),
    ];
  }

  return [];
}
