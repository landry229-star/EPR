import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allocateAndIssuePayment,
  decideJustification,
  recordProvisionalPayment,
  submitGuardianLink,
  submitJustification,
  revokeGuardianLink,
  submitRegistration,
  validateRegistration,
  verifyGuardianLink,
  type JustificationWorkflowState,
  type PaymentWorkflowState,
  type RegistrationWorkflowState,
  type GuardianLinkWorkflowState,
} from "./operational-workflows.ts";

describe("operational workflows", () => {
  it("blocks registration until documents and group compatibility are valid", () => {
    const draft: RegistrationWorkflowState = {
      status: "brouillon",
      duplicateConfirmed: false,
      requiredDocumentsPresent: false,
      groupCompatible: true,
    };

    const submitted = submitRegistration(draft);
    assert.equal(submitted.accepted, true);
    assert.equal(submitted.state.status, "pieces_attendues");

    assert.equal(
      validateRegistration(submitted.state).accepted,
      false,
    );

    const ready = submitRegistration({
      ...draft,
      requiredDocumentsPresent: true,
    });
    assert.equal(ready.state.status, "validation");

    assert.equal(validateRegistration(ready.state).accepted, true);
    assert.equal(
      validateRegistration({ ...ready.state, groupCompatible: false }).accepted,
      false,
    );
    assert.equal(
      submitRegistration({ ...draft, duplicateConfirmed: true }).accepted,
      false,
    );
  });

  it("requires guardian verification before opening parent access", () => {
    const request: GuardianLinkWorkflowState = {
      status: "demande",
      invitationOrReferenceVerified: false,
      administrationVerified: false,
    };

    const submitted = submitGuardianLink(request);
    assert.equal(submitted.accepted, true);

    assert.equal(
      verifyGuardianLink(submitted.state).accepted,
      false,
    );

    const verified = verifyGuardianLink({
      ...submitted.state,
      activeGuardianCount: 0,
      invitationOrReferenceVerified: true,
      administrationVerified: true,
    });
    assert.equal(verified.accepted, true);
    assert.equal(verified.state.status, "verifie");

    assert.equal(
      verifyGuardianLink({
        ...submitted.state,
        activeGuardianCount: 1,
        disagreementDetected: true,
        invitationOrReferenceVerified: true,
        administrationVerified: true,
      }).accepted,
      false,
    );

    const replacement = verifyGuardianLink({
      ...submitted.state,
      activeGuardianCount: 1,
      officialProofVerified: true,
      invitationOrReferenceVerified: true,
      administrationVerified: true,
    });
    assert.equal(replacement.accepted, true);

    assert.equal(
      revokeGuardianLink(replacement.state).accepted,
      false,
    );
    assert.equal(
      revokeGuardianLink({
        ...replacement.state,
        secretariatGeneralNoticeReceived: true,
      }).accepted,
      true,
    );
  });

  it("keeps a payment provisional until server reconciliation and receipt issuance", () => {
    const draft: PaymentWorkflowState = {
      status: "saisi",
      amountMinor: 15000,
      allocatedMinor: 15000,
      idempotencyKeyPresent: true,
      officialReceiptIssued: false,
    };

    const provisional = recordProvisionalPayment(draft);
    assert.equal(provisional.accepted, true);
    assert.equal(provisional.state.status, "en_attente_rapprochement");
    assert.equal(provisional.state.officialReceiptIssued, false);

    const reconciled = allocateAndIssuePayment(provisional.state);
    assert.equal(reconciled.accepted, true);
    assert.equal(reconciled.state.status, "rapproche");
    assert.equal(reconciled.state.officialReceiptIssued, true);

    assert.equal(
      recordProvisionalPayment({ ...draft, amountMinor: 0 }).accepted,
      false,
    );
    assert.equal(
      recordProvisionalPayment({ ...draft, idempotencyKeyPresent: false }).accepted,
      false,
    );
  });

  it("requires verified guardian and authorized motivated review for justification", () => {
    const draft: JustificationWorkflowState = {
      status: "soumis",
      submittedByVerifiedGuardian: false,
      actorAuthorizedToReview: true,
      motivatedDecision: true,
    };

    assert.equal(submitJustification(draft).accepted, false);

    const submitted = submitJustification({
      ...draft,
      submittedByVerifiedGuardian: true,
    });
    assert.equal(submitted.accepted, true);

    assert.equal(decideJustification(submitted.state, true).accepted, true);
    assert.equal(
      decideJustification(
        { ...submitted.state, actorAuthorizedToReview: false },
        true,
      ).accepted,
      false,
    );
    assert.equal(
      decideJustification(
        { ...submitted.state, motivatedDecision: false },
        false,
      ).accepted,
      false,
    );
  });
});
