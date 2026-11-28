export type GovernanceDecisionType = "ordinary" | "reinforced" | "removal" | "discipline";

export interface GovernanceVoteTally {
  presentMemberCount: number;
  totalMemberCount: number;
  forCount: number;
  againstCount: number;
  abstentionCount: number;
  presidentVotesForTie?: boolean;
}

export interface GovernanceVoteResult {
  adopted: boolean;
  reason: string;
}

export const governanceVotingRules = {
  quorumNumerator: 2,
  quorumDenominator: 3,
  removalSuperMajorityNumerator: 2,
  removalSuperMajorityDenominator: 3,
  abstentionsCountInQuorum: true,
  abstentionsCountInExpressedVotes: false,
  presidentBreaksTie: true,
} as const;

function hasQuorum(tally: GovernanceVoteTally): boolean {
  if (tally.totalMemberCount <= 0) return false;
  return tally.presentMemberCount * governanceVotingRules.quorumDenominator >=
    tally.totalMemberCount * governanceVotingRules.quorumNumerator;
}

export function evaluateGovernanceDecision(
  type: GovernanceDecisionType,
  tally: GovernanceVoteTally,
): GovernanceVoteResult {
  if (!hasQuorum(tally)) {
    return { adopted: false, reason: "Quorum des deux tiers non atteint." };
  }

  if (
    !Number.isSafeInteger(tally.presentMemberCount) ||
    !Number.isSafeInteger(tally.totalMemberCount) ||
    !Number.isSafeInteger(tally.forCount) ||
    !Number.isSafeInteger(tally.againstCount) ||
    !Number.isSafeInteger(tally.abstentionCount) ||
    tally.presentMemberCount < 0 ||
    tally.totalMemberCount < 0 ||
    tally.forCount < 0 ||
    tally.againstCount < 0 ||
    tally.abstentionCount < 0
  ) {
    return { adopted: false, reason: "Les résultats du vote sont invalides." };
  }

  if (tally.forCount + tally.againstCount + tally.abstentionCount !== tally.presentMemberCount) {
    return { adopted: false, reason: "Les catégories de votes ne correspondent pas aux membres présents." };
  }

  if (type === "removal") {
    const expressed = tally.forCount + tally.againstCount;
    const adopted = expressed > 0 &&
      tally.forCount * governanceVotingRules.removalSuperMajorityDenominator >=
      expressed * governanceVotingRules.removalSuperMajorityNumerator;
    return {
      adopted,
      reason: adopted
        ? "Destitution adoptée à la majorité des deux tiers des voix exprimées."
        : "Destitution non adoptée : seuil des deux tiers non atteint.",
    };
  }

  if (type === "discipline") {
    if (tally.forCount === tally.againstCount && tally.presidentVotesForTie === undefined) {
      return { adopted: false, reason: "Une égalité disciplinaire exige la voix prépondérante du Président." };
    }
  }

  if (tally.forCount * 2 > tally.presentMemberCount) {
    return { adopted: true, reason: "Décision adoptée à la majorité des membres présents." };
  }

  if (tally.forCount === tally.againstCount) {
    const adopted = tally.presidentVotesForTie === true;
    return {
      adopted,
      reason: adopted
        ? "Décision adoptée grâce à la voix prépondérante du Président."
        : "Décision rejetée ou sans voix prépondérante explicite.",
    };
  }

  return { adopted: false, reason: "Décision rejetée : majorité des membres présents non atteinte." };
}
