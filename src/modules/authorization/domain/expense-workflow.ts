export type ExpenseStatus =
  | "brouillon"
  | "soumise"
  | "attente_accords"
  | "approuvee"
  | "executed"
  | "rejetee";

export interface WrittenApproval {
  role: "PRES" | "SG";
  approvedAt: string;
  reference: string;
}

export interface ExpenseWorkflowState {
  status: ExpenseStatus;
  approvals: readonly WrittenApproval[];
  motivePresent: boolean;
  supportingDocumentPresent: boolean;
}

export interface ExpenseTransitionResult {
  accepted: boolean;
  state: ExpenseWorkflowState;
  reason?: string;
}

export function submitExpense(state: ExpenseWorkflowState): ExpenseTransitionResult {
  if (state.status !== "brouillon") {
    return { accepted: false, state, reason: "Une demande ne peut être soumise qu’en brouillon." };
  }
  if (!state.motivePresent) {
    return { accepted: false, state, reason: "Un motif motivé est obligatoire." };
  }
  if (!state.supportingDocumentPresent) {
    return { accepted: false, state, reason: "Une pièce justificative est obligatoire." };
  }
  return {
    accepted: true,
    state: { ...state, status: "attente_accords" },
  };
}

export function recordExpenseApproval(
  state: ExpenseWorkflowState,
  approval: WrittenApproval,
): ExpenseTransitionResult {
  if (state.status !== "attente_accords") {
    return { accepted: false, state, reason: "L’accord ne peut être enregistré qu’avant approbation." };
  }

  const alreadyRecorded = state.approvals.some((entry) => entry.role === approval.role);
  if (alreadyRecorded) {
    return { accepted: false, state, reason: "Cet accord écrit est déjà enregistré." };
  }

  if (!approval.approvedAt || !approval.reference) {
    return { accepted: false, state, reason: "La date et la référence de l’accord sont obligatoires." };
  }

  const approvals = [...state.approvals, approval];
  const presidentApproved = approvals.some((entry) => entry.role === "PRES");
  const secretaryApproved = approvals.some((entry) => entry.role === "SG");

  return {
    accepted: true,
    state: {
      ...state,
      approvals,
      status: presidentApproved && secretaryApproved ? "approuvee" : "attente_accords",
    },
  };
}

export function executeApprovedExpense(state: ExpenseWorkflowState): ExpenseTransitionResult {
  if (state.status !== "approuvee") {
    return { accepted: false, state, reason: "La dépense doit être approuvée par le Président et le Secrétaire général." };
  }

  return {
    accepted: true,
    state: { ...state, status: "executed" },
  };
}
