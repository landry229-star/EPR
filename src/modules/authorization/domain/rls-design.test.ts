import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findRLSDenyRuleViolations,
  rlsPolicies,
  uniqueConstraints,
} from "./rls-design.ts";

describe("database constraints and RLS design", () => {
  it("defines unique constraints for critical references", () => {
    assert.ok(uniqueConstraints.length >= 15);

    const studentRegistration = uniqueConstraints.find(
      (constraint) => constraint.entity === "students.registration",
    );
    assert.deepEqual(studentRegistration?.columns, ["edition_id", "student_id"]);

    const receipt = uniqueConstraints.find(
      (constraint) => constraint.entity === "finance.receipt",
    );
    assert.deepEqual(receipt?.columns, ["edition_id", "receipt_number"]);
  });

  it("separates secret vote participation from the secret choice", () => {
    const constraint = uniqueConstraints.find(
      (constraint) => constraint.entity === "governance.vote_participation",
    );

    assert.ok(constraint);
    assert.equal(constraint.columns.includes("choice"), false);
  });

  it("keeps every RLS policy deny-by-default", () => {
    assert.deepEqual(findRLSDenyRuleViolations(rlsPolicies), []);
  });

  it("denies direct mutation and deletion of financial and audit data", () => {
    assert.equal(
      rlsPolicies.some(
        (policy) =>
          policy.entity === "finance.financial_transaction" &&
          policy.operation === "update",
      ),
      true,
    );
    assert.equal(
      rlsPolicies.some(
        (policy) =>
          policy.entity === "audit.audit_log" &&
          policy.operation === "delete",
      ),
      true,
    );
  });

  it("requires explicit parent and instructor relation checks", () => {
    assert.equal(
      rlsPolicies.some(
        (policy) =>
          policy.entity === "students.student" &&
          policy.rule.includes("verified responsible guardian"),
      ),
      true,
    );
    assert.equal(
      rlsPolicies.some(
        (policy) =>
          policy.entity === "hr.instructor_assignment" &&
          policy.rule.includes("own active bounded assignment"),
      ),
      true,
    );
  });

  it("requires offline sync ownership and idempotency", () => {
    assert.equal(
      rlsPolicies.some(
        (policy) =>
          policy.entity === "sync.sync_operation" &&
          policy.rule.includes("own authorized device") &&
          policy.rule.includes("valid offline command UUID"),
      ),
      true,
    );
  });
});
