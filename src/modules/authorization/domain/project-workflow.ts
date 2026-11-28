export type EditionStatus =
  | "brouillon"
  | "preparation"
  | "active"
  | "suspendue"
  | "terminee_attente_cloture"
  | "cloturee"
  | "archivee";

export type EditionTransition =
  | "demarrer_preparation"
  | "voter_lancement"
  | "suspendre"
  | "reprendre"
  | "terminer"
  | "preparer_cloture"
  | "voter_cloture"
  | "archiver"
  | "demander_reouverture"
  | "voter_reouverture";

export interface EditionDecision {
  actorRole: "PRES" | "SG" | "TG" | "VP" | "ORG" | "BUR";
  type: "lancement" | "suspension" | "resumption" | "cloture" | "reouverture";
  votedAt: string;
}

export interface EditionWorkflowState {
  status: EditionStatus;
  decisions: readonly EditionDecision[];
  outstandingAdvances: number;
  missingClosingDocuments: number;
}

export interface EditionTransitionResult {
  accepted: boolean;
  state: EditionWorkflowState;
  reason?: string;
}

function transition(
  state: EditionWorkflowState,
  status: EditionStatus,
  reason?: string,
): EditionTransitionResult {
  return {
    accepted: !reason,
    state: reason
      ? state
      : { ...state, status },
    reason,
  };
}

export function transitionEdition(
  state: EditionWorkflowState,
  action: EditionTransition,
  boardVotes: readonly EditionDecision[] = state.decisions,
): EditionTransitionResult {
  switch (action) {
    case "demarrer_preparation":
      return state.status === "brouillon"
        ? transition(state, "preparation")
        : transition(state, state.status, "La préparation ne peut commencer que depuis brouillon.");

    case "voter_lancement":
      if (state.status !== "preparation") {
        return transition(state, state.status, "Le lancement exige une édition en préparation.");
      }
      if (!boardVotes.some((vote) => vote.type === "lancement")) {
        return transition(state, state.status, "Le lancement collectif n’est pas voté.");
      }
      return transition(state, "active");

    case "suspendre":
      if (state.status !== "active") {
        return transition(state, state.status, "Seule une édition active peut être suspendue.");
      }
      if (!boardVotes.some((vote) => vote.type === "suspension")) {
        return transition(state, state.status, "La suspension collective n’est pas votée.");
      }
      return transition(state, "suspendue");

    case "reprendre":
      if (state.status !== "suspendue") {
        return transition(state, state.status, "Seule une édition suspendue peut reprendre.");
      }
      if (!boardVotes.some((vote) => vote.type === "resumption")) {
        return transition(state, state.status, "La reprise collective n’est pas votée.");
      }
      return transition(state, "active");

    case "terminer":
      return state.status === "active"
        ? transition(state, "terminee_attente_cloture")
        : transition(state, state.status, "Seule une édition active peut être terminée.");

    case "preparer_cloture":
      return state.status === "terminee_attente_cloture"
        ? transition(state, state.status)
        : transition(state, state.status, "La clôture exige une édition terminée en attente.");

    case "voter_cloture":
      if (state.status !== "terminee_attente_cloture") {
        return transition(state, state.status, "La clôture exige une édition terminée en attente.");
      }
      if (state.outstandingAdvances > 0) {
        return transition(state, state.status, "Une clôture est bloquée tant qu’une avance n’est pas liquidée.");
      }
      if (state.missingClosingDocuments > 0) {
        return transition(state, state.status, "Une clôture est bloquée tant que des documents de clôture manquent.");
      }
      if (!boardVotes.some((vote) => vote.type === "cloture")) {
        return transition(state, state.status, "La clôture collective n’est pas votée.");
      }
      return transition(state, "cloturee");

    case "archiver":
      return state.status === "cloturee"
        ? transition(state, "archivee")
        : transition(state, state.status, "Seule une édition clôturée peut être archivée.");

    case "demander_reouverture":
      return state.status === "cloturee"
        ? transition(state, state.status)
        : transition(state, state.status, "Seule une édition clôturée peut faire l’objet d’une réouverture.");

    case "voter_reouverture":
      if (state.status !== "cloturee") {
        return transition(state, state.status, "La réouverture exige une édition clôturée.");
      }
      if (!boardVotes.some((vote) => vote.type === "reouverture")) {
        return transition(state, state.status, "La réouverture collective n’est pas votée.");
      }
      return transition(state, "active");

    default:
      return transition(state, state.status, "Transition inconnue.");
  }
}
