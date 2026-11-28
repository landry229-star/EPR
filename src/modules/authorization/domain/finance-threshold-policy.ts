export interface FinanceThresholdProposal {
  ordinaryLimitMinor: number;
  urgentLimitMinor: number;
  refundLimitMinor: number;
  discountLimitMinor: number;
  collectiveVoteThresholdMinor: number;
}

export const proposedFinanceThresholds: FinanceThresholdProposal = {
  ordinaryLimitMinor: 100000,
  urgentLimitMinor: 50000,
  refundLimitMinor: 100000,
  discountLimitMinor: 10000,
  collectiveVoteThresholdMinor: 500000,
};

export interface FinanceThresholdPolicy {
  ordinaryLimitMinor: number | null;
  urgentLimitMinor: number | null;
  refundLimitMinor: number | null;
  discountLimitMinor: number | null;
  collectiveVoteThresholdMinor: number | null;
  urgentProcess: "president_sg_then_treasurer_then_board_notice";
  organizerCanApproveExpense: false;
  organizerCanExecuteExpense: false;
  organizerCanCloseExpensePeriod: false;
}

export const financeThresholdPolicy: FinanceThresholdPolicy = {
  ordinaryLimitMinor: null,
  urgentLimitMinor: null,
  refundLimitMinor: null,
  discountLimitMinor: null,
  collectiveVoteThresholdMinor: null,
  urgentProcess: "president_sg_then_treasurer_then_board_notice",
  organizerCanApproveExpense: false,
  organizerCanExecuteExpense: false,
  organizerCanCloseExpensePeriod: false,
};

export interface EmergencyExpenseApproval {
  presidentApproved: boolean;
  secretaryGeneralApproved: boolean;
  treasurerActor: boolean;
}

export function mayExecuteEmergencyExpense(
  approval: EmergencyExpenseApproval,
): boolean {
  return (
    approval.presidentApproved &&
    approval.secretaryGeneralApproved &&
    approval.treasurerActor
  );
}

export function mayRequireCollectiveVote(amountMinor: number): boolean {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    return true;
  }

  const threshold = financeThresholdPolicy.collectiveVoteThresholdMinor;
  return threshold === null || amountMinor >= threshold;
}
