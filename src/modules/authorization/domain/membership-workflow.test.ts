import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approveMembershipRequest,
  rejectMembershipRequest,
  startMembershipVerification,
  submitMembershipRequest,
  type MembershipRequestState,
} from "./membership-workflow.ts";

const draft: MembershipRequestState = {
  status: "brouillon",
  identityVerified: false,
  mandatoryFieldsPresent: true,
  consentAccepted: true,
};

describe("membership request workflow", () => {
  it("requires mandatory fields and consent before submission", () => {
    assert.equal(submitMembershipRequest(draft).accepted, true);
    assert.equal(
      submitMembershipRequest({ ...draft, mandatoryFieldsPresent: false }).accepted,
      false,
    );
    assert.equal(
      submitMembershipRequest({ ...draft, consentAccepted: false }).accepted,
      false,
    );
  });

  it("requires identity verification before assigning member role", () => {
    const submitted = submitMembershipRequest(draft);
    const verification = startMembershipVerification(submitted.state);
    assert.equal(verification.accepted, true);

    assert.equal(approveMembershipRequest(verification.state).accepted, false);
    assert.equal(
      approveMembershipRequest({ ...verification.state, identityVerified: true }).accepted,
      true,
    );
  });

  it("requires an explicit motive for rejection", () => {
    const submitted = submitMembershipRequest(draft);
    assert.equal(rejectMembershipRequest(submitted.state, "").accepted, false);
    assert.equal(
      rejectMembershipRequest(submitted.state, "Dossier incomplet").accepted,
      true,
    );
  });
});
