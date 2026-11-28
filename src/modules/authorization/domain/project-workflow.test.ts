import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  transitionEdition,
  type EditionWorkflowState,
  type EditionDecision,
} from "./project-workflow.ts";

const initialState: EditionWorkflowState = {
  status: "brouillon",
  decisions: [],
  outstandingAdvances: 0,
  missingClosingDocuments: 0,
};

const decision = (type: EditionDecision["type"]): EditionDecision => ({
  actorRole: "PRES",
  type,
  votedAt: "2026-11-27T12:00:00.000Z",
});

describe("edition workflow", () => {
  it("requires a board vote to launch an edition", () => {
    const prepared = transitionEdition(initialState, "demarrer_preparation");
    assert.equal(prepared.accepted, true);

    const withoutVote = transitionEdition(prepared.state, "voter_lancement");
    assert.equal(withoutVote.accepted, false);

    const withVote = transitionEdition(prepared.state, "voter_lancement", [
      decision("lancement"),
    ]);
    assert.equal(withVote.accepted, true);
    assert.equal(withVote.state.status, "active");
  });

  it("blocks closure while advances or closing documents are missing", () => {
    const state: EditionWorkflowState = {
      status: "terminee_attente_cloture",
      decisions: [decision("cloture")],
      outstandingAdvances: 1,
      missingClosingDocuments: 0,
    };

    assert.equal(transitionEdition(state, "voter_cloture").accepted, false);

    assert.equal(
      transitionEdition(
        { ...state, outstandingAdvances: 0, missingClosingDocuments: 2 },
        "voter_cloture",
      ).accepted,
      false,
    );

    const ready = transitionEdition(
      { ...state, outstandingAdvances: 0, missingClosingDocuments: 0 },
      "voter_cloture",
    );
    assert.equal(ready.accepted, true);
    assert.equal(ready.state.status, "cloturee");
  });

  it("requires board approval before reopening a closed edition", () => {
    const closed: EditionWorkflowState = {
      status: "cloturee",
      decisions: [],
      outstandingAdvances: 0,
      missingClosingDocuments: 0,
    };

    assert.equal(transitionEdition(closed, "voter_reouverture").accepted, false);

    const reopened = transitionEdition(closed, "voter_reouverture", [
      decision("reouverture"),
    ]);
    assert.equal(reopened.accepted, true);
    assert.equal(reopened.state.status, "active");
  });

  it("only archives a closed edition", () => {
    assert.equal(
      transitionEdition(initialState, "archiver").accepted,
      false,
    );
    assert.equal(
      transitionEdition(
        { ...initialState, status: "cloturee" },
        "archiver",
      ).accepted,
      true,
    );
  });
});
