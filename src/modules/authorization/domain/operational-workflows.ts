export type RegistrationStatus = "brouillon" | "pieces_attendues" | "validation" | "inscrit" | "rejetee" | "annulee";

export interface RegistrationWorkflowState {
  status: RegistrationStatus;
  duplicateConfirmed: boolean;
  requiredDocumentsPresent: boolean;
  groupCompatible: boolean;
}

export interface WorkflowTransitionResult<T> {
  accepted: boolean;
  state: T;
  reason?: string;
}

export function submitRegistration(state: RegistrationWorkflowState): WorkflowTransitionResult<RegistrationWorkflowState> {
  if (state.status !== "brouillon") {
    return { accepted: false, state, reason: "Une inscription ne peut être soumise qu’en brouillon." };
  }
  if (state.duplicateConfirmed) {
    return { accepted: false, state, reason: "Un doublon de dossier doit être résolu avant inscription." };
  }
  return {
    accepted: true,
    state: {
      ...state,
      status: state.requiredDocumentsPresent ? "validation" : "pieces_attendues",
    },
  };
}

export function validateRegistration(state: RegistrationWorkflowState): WorkflowTransitionResult<RegistrationWorkflowState> {
  if (state.status !== "validation") {
    return { accepted: false, state, reason: "La validation exige une inscription à l’étape validation." };
  }
  if (!state.requiredDocumentsPresent) {
    return { accepted: false, state, reason: "Toutes les pièces requises doivent être présentes." };
  }
  if (!state.groupCompatible) {
    return { accepted: false, state, reason: "Le groupe sélectionné est incompatible avec l’inscription." };
  }
  return { accepted: true, state: { ...state, status: "inscrit" } };
}

export type GuardianLinkStatus = "demande" | "verification" | "verifie" | "rejete" | "revoque";

export interface GuardianLinkWorkflowState {
  status: GuardianLinkStatus;
  activeGuardianCount?: number;
  disagreementDetected?: boolean;
  officialProofVerified?: boolean;
  secureInvitationApproved?: boolean;
  administrationVerified: boolean;
  secretariatGeneralNoticeReceived?: boolean;
  invitationOrReferenceVerified: boolean;
}

export function submitGuardianLink(state: GuardianLinkWorkflowState): WorkflowTransitionResult<GuardianLinkWorkflowState> {
  if (state.status !== "demande") {
    return { accepted: false, state, reason: "Une demande de rattachement est déjà hors du statut demande." };
  }
  return { accepted: true, state: { ...state, status: "verification" } };
}

export function verifyGuardianLink(state: GuardianLinkWorkflowState): WorkflowTransitionResult<GuardianLinkWorkflowState> {
  if (state.status !== "verification") {
    return { accepted: false, state, reason: "Le lien doit être à l’étape de vérification." };
  }
  if (state.disagreementDetected) {
    return { accepted: false, state, reason: "Aucune modification n’est autorisée tant que le désaccord n’est pas résolu avec une preuve officielle." };
  }
  if ((state.activeGuardianCount ?? 0) >= 1 && !(state.officialProofVerified || state.secureInvitationApproved)) {
    return { accepted: false, state, reason: "Un responsable actif est déjà lié : remplacement interdit sans preuve officielle ou invitation approuvée." };
  }
  if (!state.invitationOrReferenceVerified || !state.administrationVerified) {
    return { accepted: false, state, reason: "Le lien exige une vérification sécurisée et l’accord administratif." };
  }
  return { accepted: true, state: { ...state, status: "verifie", activeGuardianCount: 1 } };
}

export function revokeGuardianLink(state: GuardianLinkWorkflowState): WorkflowTransitionResult<GuardianLinkWorkflowState> {
  if (state.status !== "verifie") {
    return { accepted: false, state, reason: "Seul un lien vérifié peut être révoqué." };
  }
  if (!state.secretariatGeneralNoticeReceived) {
    return { accepted: false, state, reason: "La révocation exige un avis du Secrétariat général." };
  }
  return {
    accepted: true,
    state: { ...state, status: "revoque", activeGuardianCount: 0 },
  };
}

export type PaymentStatus = "saisi" | "en_attente_rapprochement" | "rapproche" | "annule";

export interface PaymentWorkflowState {
  status: PaymentStatus;
  amountMinor: number;
  allocatedMinor: number;
  idempotencyKeyPresent: boolean;
  officialReceiptIssued: boolean;
}

export function recordProvisionalPayment(state: PaymentWorkflowState): WorkflowTransitionResult<PaymentWorkflowState> {
  if (state.status !== "saisi") {
    return { accepted: false, state, reason: "Un paiement ne peut être enregistré qu’une seule fois depuis l’état saisi." };
  }
  if (!Number.isSafeInteger(state.amountMinor) || state.amountMinor <= 0) {
    return { accepted: false, state, reason: "Le montant doit être positif et entier en unité monétaire minimale." };
  }
  if (!state.idempotencyKeyPresent) {
    return { accepted: false, state, reason: "Une clé d’idempotence est obligatoire." };
  }
  return {
    accepted: true,
    state: { ...state, status: "en_attente_rapprochement", officialReceiptIssued: false },
  };
}

export function allocateAndIssuePayment(state: PaymentWorkflowState): WorkflowTransitionResult<PaymentWorkflowState> {
  if (state.status !== "en_attente_rapprochement") {
    return { accepted: false, state, reason: "Le paiement doit être provisoire et en attente de rapprochement." };
  }
  if (!Number.isSafeInteger(state.allocatedMinor) || state.allocatedMinor < 0 || state.allocatedMinor > state.amountMinor) {
    return { accepted: false, state, reason: "Le montant rapproché est invalide." };
  }
  return {
    accepted: true,
    state: { ...state, status: "rapproche", officialReceiptIssued: true },
  };
}

export type JustificationStatus = "soumis" | "examen" | "accepte" | "rejete";

export interface JustificationWorkflowState {
  status: JustificationStatus;
  submittedByVerifiedGuardian: boolean;
  actorAuthorizedToReview: boolean;
  motivatedDecision: boolean;
}

export function submitJustification(state: JustificationWorkflowState): WorkflowTransitionResult<JustificationWorkflowState> {
  if (state.status !== "soumis") {
    return { accepted: false, state, reason: "Le justificatif doit être soumis une première fois." };
  }
  if (!state.submittedByVerifiedGuardian) {
    return { accepted: false, state, reason: "Le lien responsable-enfant doit être vérifié." };
  }
  return { accepted: true, state: { ...state, status: "examen" } };
}

export function decideJustification(
  state: JustificationWorkflowState,
  accepted: boolean,
): WorkflowTransitionResult<JustificationWorkflowState> {
  if (state.status !== "examen") {
    return { accepted: false, state, reason: "Une décision exige un justificatif en examen." };
  }
  if (!state.actorAuthorizedToReview) {
    return { accepted: false, state, reason: "L’acteur n’est pas habilité à examiner le justificatif." };
  }
  if (!state.motivatedDecision) {
    return { accepted: false, state, reason: "Une décision motivée est obligatoire." };
  }
  return {
    accepted: true,
    state: { ...state, status: accepted ? "accepte" : "rejete" },
  };
}
