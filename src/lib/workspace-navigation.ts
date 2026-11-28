import type { SpaceRoleCode, SpaceScopeType } from "@/modules/spaces/domain/spaces";

type WorkspaceTarget = {
  roleCode: SpaceRoleCode;
  scopeType: SpaceScopeType;
  scopeId: string;
};

export function getWorkspaceDashboardPath(
  roleCode: SpaceRoleCode,
  scopeType: SpaceScopeType,
): string | null {
  if (roleCode === "PRES" && scopeType === "organization") return "/dashboard/presidency";
  if (roleCode === "VP" && scopeType === "edition") return "/dashboard/vice-presidency";
  if (roleCode === "SG" && scopeType === "organization") return "/dashboard/secretariat";
  if (roleCode === "TG" && scopeType === "edition") return "/dashboard/treasury";
  return null;
}

export function getWorkspaceDashboardHref(space: WorkspaceTarget): string {
  const dashboardPath = getWorkspaceDashboardPath(space.roleCode, space.scopeType);
  const query = new URLSearchParams();

  if (!dashboardPath) {
    query.set("role", space.roleCode);
    query.set("scope", space.scopeType);
    query.set("id", space.scopeId);
    return `/dashboard/space?${query.toString()}`;
  }

  query.set(space.scopeType === "organization" ? "organizationId" : "editionId", space.scopeId);
  query.set("workspaceRole", space.roleCode);
  return `${dashboardPath}?${query.toString()}`;
}
