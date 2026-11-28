import type { PermissionGrant, PermissionScope } from "./permissions";
import { getInitialAttendancePermissionGrants } from "./attendance-permissions";
import { getInitialAuditPermissionGrants } from "./audit-permissions";
import {
  getInitialCommunicationPermissionGrants,
  getParentCommunicationPermissionGrants,
} from "./communication-permissions";
import {
  getFinancialDocumentPermissionGrants,
  getInitialDocumentPermissionGrants,
} from "./document-permissions";
import { getInitialFinancePermissionGrants } from "./finance-permissions";
import { getInitialGovernancePermissionGrants } from "./governance-permissions";
import { getInitialHRPermissionGrants } from "./hr-permissions";
import { getInitialNotificationPermissionGrants } from "./notification-permissions";
import { getInitialPedagogyPermissionGrants } from "./pedagogy-permissions";
import { getInitialProjectPermissionGrants } from "./project-permissions";
import { getRoleAssignmentPermissionGrants } from "./role-assignment-permissions";
import { getInitialStudentPermissionGrants } from "./student-permissions";
import { getSensitiveActionPermissionGrants } from "./sensitive-actions-permissions";

export interface OpenPermissionDecision {
  priority: "D0" | "D1" | "D2";
  domain: string;
  question: string;
  status: "open";
}

export const openPermissionDecisions: readonly OpenPermissionDecision[] = [];

function grantKey(grant: PermissionGrant): string {
  return [
    grant.role,
    grant.permission,
    grant.scope.type,
    grant.scope.id,
    grant.scopeMode ?? "exact",
    grant.effect,
  ].join("|");
}

export function getConsolidatedPermissionGrants(
  scopes: readonly PermissionScope[],
): readonly PermissionGrant[] {
  const grants = scopes.flatMap((scope) => [
    ...getInitialProjectPermissionGrants(scope),
    ...getInitialGovernancePermissionGrants(scope),
    ...getInitialStudentPermissionGrants(scope),
    ...getInitialPedagogyPermissionGrants(scope),
    ...getInitialHRPermissionGrants(scope),
    ...getInitialAttendancePermissionGrants(scope),
    ...getInitialFinancePermissionGrants(scope),
    ...getInitialCommunicationPermissionGrants(scope),
    ...getParentCommunicationPermissionGrants(scope),
    ...getInitialDocumentPermissionGrants(scope),
    ...getFinancialDocumentPermissionGrants(scope),
    ...getInitialNotificationPermissionGrants(scope),
    ...getInitialAuditPermissionGrants(scope),
    ...getRoleAssignmentPermissionGrants(scope),
    ...getSensitiveActionPermissionGrants(scope),
  ]);

  const deduplicated = new Map<string, PermissionGrant>();
  for (const grant of grants) {
    deduplicated.set(grantKey(grant), grant);
  }

  return [...deduplicated.values()];
}

export function findContradictoryPermissionGrants(
  grants: readonly PermissionGrant[],
): readonly string[] {
  const conflicts = new Set<string>();

  for (const grant of grants) {
    if (grant.effect !== "allow") {
      continue;
    }

    const matchingDeny = grants.find(
      (candidate) =>
        candidate.effect === "deny" &&
        candidate.role === grant.role &&
        candidate.permission === grant.permission &&
        candidate.scope.type === grant.scope.type &&
        candidate.scope.id === grant.scope.id,
    );

    if (matchingDeny) {
      conflicts.add(grantKey(grant));
    }
  }

  return [...conflicts];
}
