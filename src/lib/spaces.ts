import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isSpaceRoleCode,
  spaceDefinitions,
  spaceRoleLabels,
  type SpaceScopeType,
  type SpaceRoleCode,
} from "@/modules/spaces/domain/spaces";

export type { SpaceScopeType } from "@/modules/spaces/domain/spaces";

export interface AvailableSpace {
  roleCode: SpaceRoleCode;
  roleLabel: string;
  title: string;
  summary: string;
  scopeType: SpaceScopeType;
  scopeId: string;
  scopeLabel: string;
  validFrom: string;
  validUntil: string | null;
}

interface ScopeRow {
  id: string;
  name: string;
  reference?: string | null;
}

interface RoleRow {
  role_code: string;
  scope_type: string;
  scope_id: string;
  valid_from: string;
  valid_until: string | null;
}

interface AvailableRoleRow extends RoleRow {
  role_code: SpaceRoleCode;
  scope_type: SpaceScopeType;
}

export interface SpacesResult {
  userEmail: string;
  displayName: string;
  spaces: AvailableSpace[];
  error: string | null;
}

const scopeTypes: readonly SpaceScopeType[] = ["organization", "project", "edition", "group"];

function isSpaceScopeType(value: string): value is SpaceScopeType {
  return scopeTypes.some((scopeType) => scopeType === value);
}

function isAvailableRoleRow(row: RoleRow): row is AvailableRoleRow {
  return isSpaceRoleCode(row.role_code) && isSpaceScopeType(row.scope_type);
}

function scopeLabel(row?: ScopeRow): string {
  const name = row?.name?.trim();
  const reference = row?.reference?.trim();
  if (name && reference) return `${name} (${reference})`;
  if (name) return name;
  return "Périmètre indisponible";
}

export async function getAvailableSpaces(): Promise<SpacesResult> {
  const supabase = await createSupabaseServerClient();
  const { data: userData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    return { userEmail: "", displayName: "", spaces: [], error: "session" };
  }
  if (!userData.user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .schema("identity")
    .from("profiles")
    .select("id, display_name, organization_id")
    .eq("auth_user_id", userData.user.id)
    .maybeSingle();

  if (profileError) {
    return { userEmail: userData.user.email ?? "", displayName: "", spaces: [], error: "profile" };
  }
  if (!profile) {
    return { userEmail: userData.user.email ?? "", displayName: "", spaces: [], error: "profile" };
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: roleRows, error: rolesError } = await supabase
    .schema("identity")
    .from("user_roles")
    .select("role_code, scope_type, scope_id, valid_from, valid_until")
    .eq("profile_id", profile.id)
    .is("deleted_at", null)
    .lte("valid_from", today)
    .or(`valid_until.is.null,valid_until.gte.${today}`)
    .order("role_code", { ascending: true });

  if (rolesError) {
    return { userEmail: userData.user.email ?? "", displayName: profile.display_name, spaces: [], error: "roles" };
  }

  const validRows: AvailableRoleRow[] = (roleRows ?? []).filter(isAvailableRoleRow);
  const idsByType = new Map<SpaceScopeType, string[]>();
  for (const scopeType of scopeTypes) {
    idsByType.set(
      scopeType,
      [...new Set(validRows.filter((row) => row.scope_type === scopeType).map((row) => row.scope_id))],
    );
  }

  const labelsByScope = new Map<string, ScopeRow>();
  const organizationIds = idsByType.get("organization") ?? [];
  const projectIds = idsByType.get("project") ?? [];
  const editionIds = idsByType.get("edition") ?? [];
  const groupIds = idsByType.get("group") ?? [];

  if (organizationIds.length) {
    const { data, error } = await supabase
      .schema("core")
      .from("organizations")
      .select("id, name")
      .in("id", organizationIds)
      .is("deleted_at", null);
    if (error) return { userEmail: userData.user.email ?? "", displayName: profile.display_name, spaces: [], error: "scopes" };
    for (const row of data ?? []) labelsByScope.set(`organization:${row.id}`, row);
  }

  if (projectIds.length) {
    const { data, error } = await supabase
      .schema("projects")
      .from("projects")
      .select("id, name, reference")
      .in("id", projectIds)
      .is("deleted_at", null);
    if (error) return { userEmail: userData.user.email ?? "", displayName: profile.display_name, spaces: [], error: "scopes" };
    for (const row of data ?? []) labelsByScope.set(`project:${row.id}`, row);
  }

  if (editionIds.length) {
    const { data, error } = await supabase
      .schema("projects")
      .from("editions")
      .select("id, name, reference")
      .in("id", editionIds)
      .is("deleted_at", null);
    if (error) return { userEmail: userData.user.email ?? "", displayName: profile.display_name, spaces: [], error: "scopes" };
    for (const row of data ?? []) labelsByScope.set(`edition:${row.id}`, row);
  }

  if (groupIds.length) {
    const { data, error } = await supabase
      .schema("projects")
      .from("groups")
      .select("id, name, reference")
      .in("id", groupIds)
      .is("deleted_at", null);
    if (error) return { userEmail: userData.user.email ?? "", displayName: profile.display_name, spaces: [], error: "scopes" };
    for (const row of data ?? []) labelsByScope.set(`group:${row.id}`, row);
  }

  const spaces = validRows.map((row) => {
    const roleCode = row.role_code;
    const scopeType = row.scope_type;
    const definition = spaceDefinitions[roleCode];
    return {
      roleCode,
      roleLabel: spaceRoleLabels[roleCode],
      title: definition.title,
      summary: definition.summary,
      scopeType,
      scopeId: row.scope_id,
      scopeLabel: scopeLabel(labelsByScope.get(`${scopeType}:${row.scope_id}`)),
      validFrom: row.valid_from,
      validUntil: row.valid_until,
    };
  });

  return {
    userEmail: userData.user.email ?? "",
    displayName: profile.display_name || userData.user.user_metadata?.display_name || "Utilisateur",
    spaces,
    error: null,
  };
}
