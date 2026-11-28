import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";

export async function getTreasurySpace(editionId: string | undefined) {
  const access = await getAvailableSpaces();
  const space = access.spaces.find(
    (candidate) =>
      candidate.roleCode === "TG" &&
      candidate.scopeType === "edition" &&
      candidate.scopeId === editionId,
  );
  return { error: access.error, space };
}

export function isTreasurySpace(
  space: AvailableSpace | undefined,
  editionId: string,
): space is AvailableSpace {
  return Boolean(space && space.roleCode === "TG" && space.scopeType === "edition" && space.scopeId === editionId);
}
