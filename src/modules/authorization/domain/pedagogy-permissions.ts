import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const pedagogyPermissionCodes = {
  readAssignedContent: "pedagogy.content.read_assigned",
  manageProgram: "pedagogy.programs.manage",
  manageExercises: "pedagogy.exercises.manage",
  manageCorrections: "pedagogy.corrections.manage",
  readAssignedStudents: "pedagogy.students.read_assigned",
  recordAssessmentResults: "pedagogy.assessments.record_results",
  validateAssessmentResults: "pedagogy.assessments.validate_results",
  authorizePublication: "pedagogy.results.authorize_publication",
  publishResults: "pedagogy.results.publish",
  readPublishedResults: "pedagogy.results.read_published",
  readStudentDifficulties: "pedagogy.student_difficulties.read",
  manageStudentDifficulties: "pedagogy.student_difficulties.manage",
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

export function getInitialPedagogyPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "edition" && scope.type !== "group") {
    return [];
  }

  const operationalGrants = [
    grant("ORG", pedagogyPermissionCodes.manageProgram, scope),
    ...instructorRoles.flatMap((role) =>
      [
        pedagogyPermissionCodes.readAssignedContent,
        pedagogyPermissionCodes.manageExercises,
        pedagogyPermissionCodes.manageCorrections,
        pedagogyPermissionCodes.readAssignedStudents,
        pedagogyPermissionCodes.recordAssessmentResults,
        pedagogyPermissionCodes.readStudentDifficulties,
        pedagogyPermissionCodes.manageStudentDifficulties,
      ].map((permission) => grant(role, permission, scope)),
    ),
  ];

  if (scope.type !== "edition") {
    return operationalGrants;
  }

  return [
    ...operationalGrants,
    grant("ORG", pedagogyPermissionCodes.validateAssessmentResults, scope),
    grant("ORG", pedagogyPermissionCodes.authorizePublication, scope),
    ...instructorRoles.map((role) =>
      grant(role, pedagogyPermissionCodes.publishResults, scope),
    ),
  ];
}
