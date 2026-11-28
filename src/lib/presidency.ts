import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

export async function getPresidencySpace(organizationId: string | undefined) {
  const access = await getAvailableSpaces();
  const selectedSpace = organizationId && isUuid(organizationId)
    ? access.spaces.find(
        (space) =>
          space.roleCode === "PRES" &&
          space.scopeType === "organization" &&
          space.scopeId === organizationId,
      )
    : undefined;

  return {
    error: access.error,
    space: selectedSpace,
  };
}

export function getPresidencyHref(path: string, organizationId: string): string {
  return `${path}?organizationId=${encodeURIComponent(organizationId)}`;
}

export function isPresidencySpace(
  space: AvailableSpace | undefined,
  organizationId: string,
): space is AvailableSpace {
  return Boolean(
    space &&
      space.roleCode === "PRES" &&
      space.scopeType === "organization" &&
      space.scopeId === organizationId,
  );
}
