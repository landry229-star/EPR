export type MembershipRequestStatus =
  | "brouillon"
  | "soumise"
  | "en_verification"
  | "approuvee"
  | "rejetee"
  | "annulee";

export interface MembershipRequestState {
  status: MembershipRequestStatus;
  identityVerified: boolean;
  mandatoryFieldsPresent: boolean;
  consentAccepted: boolean;
  reviewerMotive?: string;
}

export interface MembershipTransitionResult {
  accepted: boolean;
  state: MembershipRequestState;
  reason?: string;
}

export function submitMembershipRequest(
  state: MembershipRequestState,
): MembershipTransitionResult {
  if (state.status !== "brouillon") {
    return { accepted: false, state, reason: "Une demande ne peut être soumise qu’en brouillon." };
  }
  if (!state.mandatoryFieldsPresent) {
    return { accepted: false, state, reason: "Les informations obligatoires doivent être complètes." };
  }
  if (!state.consentAccepted) {
    return { accepted: false, state, reason: "Le consentement est obligatoire." };
  }

  return {
    accepted: true,
    state: { ...state, status: "soumise" },
  };
}

export function startMembershipVerification(
  state: MembershipRequestState,
): MembershipTransitionResult {
  if (state.status !== "soumise") {
    return { accepted: false, state, reason: "La vérification exige une demande soumise." };
  }

  return {
    accepted: true,
    state: { ...state, status: "en_verification" },
  };
}

export function approveMembershipRequest(
  state: MembershipRequestState,
): MembershipTransitionResult {
  if (state.status !== "en_verification") {
    return { accepted: false, state, reason: "L’approbation exige une demande en vérification." };
  }
  if (!state.identityVerified) {
    return { accepted: false, state, reason: "L’identité doit être vérifiée avant l’attribution du rôle membre." };
  }

  return {
    accepted: true,
    state: { ...state, status: "approuvee" },
  };
}

export function rejectMembershipRequest(
  state: MembershipRequestState,
  motive: string,
): MembershipTransitionResult {
  if (state.status !== "soumise" && state.status !== "en_verification") {
    return { accepted: false, state, reason: "Cette demande ne peut plus être rejetée." };
  }
  if (!motive.trim()) {
    return { accepted: false, state, reason: "Un motif de rejet explicite est obligatoire." };
  }

  return {
    accepted: true,
    state: { ...state, status: "rejetee", reviewerMotive: motive.trim() },
  };
}
