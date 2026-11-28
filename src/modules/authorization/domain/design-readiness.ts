export type DesignPhase = "workflow" | "erd" | "rls" | "migration";

export interface BlockingDecision {
  id: "D0-GOVERNANCE" | "D0-GUARDIANS" | "D0-MINORS" | "D0-MATRIX" | "D0-FINANCE";
  priority: "D0";
  domain: string;
  question: string;
  status: "open" | "resolved";
}

export const blockingDecisions: readonly BlockingDecision[] = [
  {
    id: "D0-GOVERNANCE",
    priority: "D0",
    domain: "Governance",
    question: "Confirmer quorum, majorités, abstentions, voix prépondérante et procédure disciplinaire.",
    status: "resolved",
  },
  {
    id: "D0-GUARDIANS",
    priority: "D0",
    domain: "Students",
    question: "Confirmer le nombre de responsables légaux actifs par enfant et la procédure de désaccord.",
    status: "resolved",
  },
  {
    id: "D0-MINORS",
    priority: "D0",
    domain: "Students/Audit/Documents",
    question: "Confirmer conservation, suppression, anonymisation et accès aux données des mineurs.",
    status: "resolved",
  },
  {
    id: "D0-MATRIX",
    priority: "D0",
    domain: "Permissions",
    question: "Confirmer les actions finales de validation, publication, export et administration.",
    status: "resolved",
  },
  {
    id: "D0-FINANCE",
    priority: "D0",
    domain: "Finance",
    question: "Confirmer seuils de dépense, urgences, remises exceptionnelles et niveau de vote collectif.",
    status: "resolved",
  },
];

export interface DesignReadinessResult {
  allowed: boolean;
  nextPhase: DesignPhase;
  blockedBy: readonly BlockingDecision[];
}

export function resolveBlockingDecision(
  decisions: readonly BlockingDecision[],
  id: BlockingDecision["id"],
): readonly BlockingDecision[] {
  return decisions.map((decision) =>
    decision.id === id
      ? { ...decision, status: "resolved" as const }
      : decision,
  );
}

export function evaluateDesignReadiness(
  target: DesignPhase,
  openDecisions: readonly BlockingDecision[] = blockingDecisions,
): DesignReadinessResult {
  const blockedBy = openDecisions.filter((decision) => decision.status === "open");

  if (target === "workflow") {
    return { allowed: true, nextPhase: target, blockedBy };
  }

  if (blockedBy.length > 0) {
    return { allowed: false, nextPhase: target, blockedBy };
  }

  return { allowed: true, nextPhase: target, blockedBy: [] };
}
