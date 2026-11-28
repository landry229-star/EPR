import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  executeApprovedExpense,
  recordExpenseApproval,
  submitExpense,
  type ExpenseWorkflowState,
} from "./expense-workflow.ts";

const validState: ExpenseWorkflowState = {
  status: "brouillon",
  approvals: [],
  motivePresent: true,
  supportingDocumentPresent: true,
};

describe("expense workflow", () => {
  it("requires a motive and supporting document before submission", () => {
    assert.equal(submitExpense(validState).accepted, true);

    assert.equal(
      submitExpense({ ...validState, motivePresent: false }).accepted,
      false,
    );
    assert.equal(
      submitExpense({ ...validState, supportingDocumentPresent: false }).accepted,
      false,
    );
  });

  it("requires both written approvals before execution", () => {
    const submitted = submitExpense(validState);
    assert.equal(submitted.accepted, true);

    const president = recordExpenseApproval(submitted.state, {
      role: "PRES",
      approvedAt: "2026-11-27T12:00:00.000Z",
      reference: "PRES-2026-001",
    });
    assert.equal(president.accepted, true);
    assert.equal(president.state.status, "attente_accords");
    assert.equal(executeApprovedExpense(president.state).accepted, false);

    const secretary = recordExpenseApproval(president.state, {
      role: "SG",
      approvedAt: "2026-11-27T12:30:00.000Z",
      reference: "SG-2026-001",
    });
    assert.equal(secretary.accepted, true);
    assert.equal(secretary.state.status, "approuvee");

    const duplicate = recordExpenseApproval(secretary.state, {
      role: "SG",
      approvedAt: "2026-11-27T13:00:00.000Z",
      reference: "SG-2026-002",
    });
    assert.equal(duplicate.accepted, false);

    assert.equal(executeApprovedExpense(secretary.state).accepted, true);
  });

  it("rejects incomplete written approval metadata", () => {
    const submitted = submitExpense(validState);
    const result = recordExpenseApproval(submitted.state, {
      role: "PRES",
      approvedAt: "",
      reference: "",
    });

    assert.equal(result.accepted, false);
    assert.equal(result.reason?.includes("date"), true);
  });
});
