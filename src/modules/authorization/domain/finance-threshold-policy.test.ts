import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  financeThresholdPolicy,
  mayExecuteEmergencyExpense,
  mayRequireCollectiveVote,
  proposedFinanceThresholds,
} from "./finance-threshold-policy.ts";

describe("finance threshold policy", () => {
  it("proposes defaults while keeping runtime thresholds undefined", () => {
    assert.equal(proposedFinanceThresholds.ordinaryLimitMinor, 100000);
    assert.equal(proposedFinanceThresholds.urgentLimitMinor, 50000);
    assert.equal(proposedFinanceThresholds.refundLimitMinor, 100000);
    assert.equal(proposedFinanceThresholds.discountLimitMinor, 10000);
    assert.equal(proposedFinanceThresholds.collectiveVoteThresholdMinor, 500000);

    assert.equal(financeThresholdPolicy.ordinaryLimitMinor, null);
    assert.equal(financeThresholdPolicy.urgentLimitMinor, null);
    assert.equal(financeThresholdPolicy.refundLimitMinor, null);
    assert.equal(financeThresholdPolicy.discountLimitMinor, null);
    assert.equal(financeThresholdPolicy.collectiveVoteThresholdMinor, null);
  });

  it("requires President and Secretary General approval before urgent execution", () => {
    assert.equal(
      mayExecuteEmergencyExpense({
        presidentApproved: true,
        secretaryGeneralApproved: true,
        treasurerActor: true,
      }),
      true,
    );
    assert.equal(
      mayExecuteEmergencyExpense({
        presidentApproved: true,
        secretaryGeneralApproved: false,
        treasurerActor: true,
      }),
      false,
    );
  });

  it("blocks collective-vote determination when thresholds are undefined", () => {
    assert.equal(mayRequireCollectiveVote(100000), true);
    assert.equal(mayRequireCollectiveVote(-1), true);
  });

  it("does not give the Organizer finance approval, execution or closure authority", () => {
    assert.equal(financeThresholdPolicy.organizerCanApproveExpense, false);
    assert.equal(financeThresholdPolicy.organizerCanExecuteExpense, false);
    assert.equal(financeThresholdPolicy.organizerCanCloseExpensePeriod, false);
  });
});
