import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateGovernanceDecision,
  governanceVotingRules,
} from "./governance-voting.ts";

describe("governance voting rules", () => {
  it("requires two thirds of members present for quorum", () => {
    assert.equal(governanceVotingRules.quorumNumerator, 2);
    assert.equal(governanceVotingRules.quorumDenominator, 3);

    assert.equal(
      evaluateGovernanceDecision("ordinary", {
        presentMemberCount: 4,
        totalMemberCount: 6,
        forCount: 3,
        againstCount: 1,
        abstentionCount: 0,
      }).adopted,
      true,
    );
    assert.equal(
      evaluateGovernanceDecision("ordinary", {
        presentMemberCount: 3,
        totalMemberCount: 6,
        forCount: 2,
        againstCount: 1,
        abstentionCount: 0,
      }).adopted,
      false,
    );
  });

  it("uses an absolute majority of present members for ordinary decisions", () => {
    assert.equal(
      evaluateGovernanceDecision("ordinary", {
        presentMemberCount: 6,
        totalMemberCount: 6,
        forCount: 4,
        againstCount: 0,
        abstentionCount: 2,
      }).adopted,
      true,
    );
    assert.equal(
      evaluateGovernanceDecision("ordinary", {
        presentMemberCount: 6,
        totalMemberCount: 6,
        forCount: 3,
        againstCount: 1,
        abstentionCount: 2,
      }).adopted,
      false,
    );
  });

  it("lets the president break a tied vote", () => {
    assert.equal(
      evaluateGovernanceDecision("reinforced", {
        presentMemberCount: 6,
        totalMemberCount: 6,
        forCount: 3,
        againstCount: 3,
        abstentionCount: 0,
        presidentVotesForTie: true,
      }).adopted,
      true,
    );
  });

  it("requires two thirds of expressed votes for removal", () => {
    assert.equal(
      evaluateGovernanceDecision("removal", {
        presentMemberCount: 6,
        totalMemberCount: 6,
        forCount: 4,
        againstCount: 2,
        abstentionCount: 0,
      }).adopted,
      true,
    );
    assert.equal(
      evaluateGovernanceDecision("removal", {
        presentMemberCount: 6,
        totalMemberCount: 6,
        forCount: 3,
        againstCount: 3,
        abstentionCount: 0,
      }).adopted,
      false,
    );
  });
});
