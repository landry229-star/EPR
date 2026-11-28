import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";

export async function getSecretariatSpace(organizationId: string | undefined) {
  const access = await getAvailableSpaces();
  const space = access.spaces.find(
    (candidate) =>
      candidate.roleCode === "SG" &&
      candidate.scopeType === "organization" &&
      candidate.scopeId === organizationId,
  );
  return { error: access.error, space };
}

export function isSecretariatSpace(
  space: AvailableSpace | undefined,
  organizationId: string,
): space is AvailableSpace {
  return Boolean(space && space.roleCode === "SG" && space.scopeType === "organization" && space.scopeId === organizationId);
}
