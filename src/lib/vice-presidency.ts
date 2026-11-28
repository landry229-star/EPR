import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";

export async function getVicePresidencySpace(editionId: string | undefined) {
  const access = await getAvailableSpaces();
  const selectedSpace = access.spaces.find(
    (space) =>
      space.roleCode === "VP" &&
      space.scopeType === "edition" &&
      space.scopeId === editionId,
  );

  return {
    error: access.error,
    space: selectedSpace,
  };
}

export function isVicePresidencySpace(
  space: AvailableSpace | undefined,
  editionId: string,
): space is AvailableSpace {
  return Boolean(
    space &&
      space.roleCode === "VP" &&
      space.scopeType === "edition" &&
      space.scopeId === editionId,
  );
}
