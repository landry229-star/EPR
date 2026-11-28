export type MinorAccessRole = "PRES" | "SG" | "TG" | "VP" | "ORG" | "BUR" | "ENC_I" | "ENC_E" | "PAR";

export interface MinorDataRetentionPolicy {
  activeRetentionYears: number;
  archiveRetentionYears: number;
  anonymizationRequiredAfterVerification: boolean;
  physicalDeletionForbiddenDomains: readonly string[];
  allowedActorRoles: readonly MinorAccessRole[];
  legalReviewRequired: boolean;
}

export const minorDataRetentionPolicy: MinorDataRetentionPolicy = {
  activeRetentionYears: 1,
  archiveRetentionYears: 3,
  anonymizationRequiredAfterVerification: true,
  physicalDeletionForbiddenDomains: ["finance", "governance", "audit"],
  allowedActorRoles: ["PRES", "SG", "TG", "VP", "ORG", "BUR", "ENC_I", "ENC_E", "PAR"],
  legalReviewRequired: true,
};

export function isPhysicalDeletionAllowed(domain: string): boolean {
  if (minorDataRetentionPolicy.physicalDeletionForbiddenDomains.includes(domain)) {
    return false;
  }
  return !minorDataRetentionPolicy.legalReviewRequired;
}

export function canAccessMinorData(
  role: MinorAccessRole,
  verifiedGuardianLink: boolean,
  affectedInstructor: boolean,
): boolean {
  if (
    role === "PRES" || role === "SG" || role === "TG" ||
    role === "VP" || role === "ORG" || role === "BUR"
  ) {
    return true;
  }

  if (role === "ENC_I" || role === "ENC_E") {
    return affectedInstructor;
  }

  return role === "PAR" && verifiedGuardianLink;
}
