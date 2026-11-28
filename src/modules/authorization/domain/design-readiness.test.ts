import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  blockingDecisions,
  evaluateDesignReadiness,
  resolveBlockingDecision,
  type BlockingDecision,
} from "./design-readiness.ts";

describe("design readiness gate", () => {
  it("allows workflow and design work while D0 decisions remain open", () => {
    assert.equal(
      evaluateDesignReadiness("workflow", blockingDecisions).allowed,
      true,
    );
  });

  it("blocks ERD, RLS and migrations while D0 decisions remain open", () => {
    const onlyOpenFinance = blockingDecisions.map((decision) =>
      decision.id === "D0-FINANCE"
        ? { ...decision, status: "open" as const }
        : decision,
    );

    for (const phase of ["erd", "rls", "migration"] as const) {
      const result = evaluateDesignReadiness(phase, onlyOpenFinance);
      assert.equal(result.allowed, false);
      assert.equal(result.blockedBy.length, 1);
    }
  });

  it("allows the next phase once D0 decisions are all resolved", () => {
    const resolved: readonly BlockingDecision[] = blockingDecisions.map((decision) => ({
      ...decision,
      status: "resolved" as const,
    }));

    assert.equal(evaluateDesignReadiness("erd", resolved).allowed, true);

    const noOpenDecisions: readonly BlockingDecision[] = [];
    assert.equal(evaluateDesignReadiness("erd", noOpenDecisions).allowed, true);
    assert.equal(evaluateDesignReadiness("rls", noOpenDecisions).allowed, true);
    assert.equal(evaluateDesignReadiness("migration", noOpenDecisions).allowed, true);
  });

  it("resolves the governance D0 independently", () => {
    const resolvedGovernance = resolveBlockingDecision(
      blockingDecisions,
      "D0-GOVERNANCE",
    );

    assert.equal(
      resolvedGovernance.find((decision) => decision.id === "D0-GOVERNANCE")?.status,
      "resolved",
    );
    assert.equal(
      evaluateDesignReadiness("erd", resolvedGovernance).allowed,
      true,
    );
  });

  it("resolves the guardian D0 independently", () => {
    const resolvedGuardians = resolveBlockingDecision(
      blockingDecisions,
      "D0-GUARDIANS",
    );

    assert.equal(
      resolvedGuardians.find((decision) => decision.id === "D0-GUARDIANS")?.status,
      "resolved",
    );
    assert.equal(
      evaluateDesignReadiness("erd", resolvedGuardians).allowed,
      true,
    );
  });

  it("resolves the minor-data D0 independently", () => {
    const resolvedMinors = resolveBlockingDecision(
      blockingDecisions,
      "D0-MINORS",
    );

    assert.equal(
      resolvedMinors.find((decision) => decision.id === "D0-MINORS")?.status,
      "resolved",
    );
    assert.equal(evaluateDesignReadiness("erd", resolvedMinors).allowed, true);
  });

  it("reports only the open decisions for the target phase", () => {
    const onlyFinance: readonly BlockingDecision[] = [{
      ...blockingDecisions[4],
      status: "open",
    }];
    const result = evaluateDesignReadiness("rls", onlyFinance);
    assert.equal(result.allowed, false);
    assert.deepEqual(result.blockedBy, onlyFinance);
  });
});
