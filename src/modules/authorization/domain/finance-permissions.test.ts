import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  financePermissionCodes,
  getInitialFinancePermissionGrants,
} from "./finance-permissions.ts";
import { hasPermission, type PermissionCheck } from "./permissions.ts";

const scope = { type: "edition", id: "edition-1" } as const;

function check(
  role: "ORG" | "TG" | "PRES" | "SG" | "VP",
  permission: string,
): PermissionCheck {
  return {
    userId: "user-1",
    permission,
    scope,
    assignments: [
      {
        userId: "user-1",
        role,
        scope,
      },
    ],
    grants: getInitialFinancePermissionGrants(scope),
    at: new Date("2026-11-27T12:00:00.000Z"),
  };
}

describe("initial financial permissions", () => {
  it("allows the organizer to record a provisional payment but not validate it or issue a receipt", () => {
    assert.equal(
      hasPermission(
        check("ORG", financePermissionCodes.recordProvisionalPayment),
      ),
      true,
    );
    assert.equal(
      hasPermission(check("ORG", financePermissionCodes.recordPayment)),
      false,
    );
    assert.equal(
      hasPermission(
        check("ORG", financePermissionCodes.validateProvisionalPayment),
      ),
      false,
    );
    assert.equal(
      hasPermission(check("ORG", financePermissionCodes.issueOfficialReceipt)),
      false,
    );
  });

  it("reserves payment validation and official receipts for the treasurer", () => {
    assert.equal(
      hasPermission(
        check("TG", financePermissionCodes.validateProvisionalPayment),
      ),
      true,
    );
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.issueOfficialReceipt)),
      true,
    );
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.recordPayment)),
      true,
    );
    assert.equal(
      hasPermission(
        check("ORG", financePermissionCodes.validateProvisionalPayment),
      ),
      false,
    );
  });

  it("limits financial grants to the exact edition", () => {
    assert.equal(
      hasPermission({
        ...check("TG", financePermissionCodes.issueOfficialReceipt),
        scope: { type: "edition", id: "edition-2" },
      }),
      false,
    );
  });

  it("requires separate President and Secretary General approvals before the Treasurer executes an expense", () => {
    assert.equal(
      hasPermission(check("PRES", financePermissionCodes.approveExpense)),
      true,
    );
    assert.equal(
      hasPermission(check("SG", financePermissionCodes.approveExpense)),
      true,
    );
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.approveExpense)),
      false,
    );
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.executeApprovedExpense)),
      true,
    );
    assert.equal(
      hasPermission(check("PRES", financePermissionCodes.executeApprovedExpense)),
      false,
    );
  });

  it("gives the Vice-president read-only inspection access", () => {
    assert.equal(
      hasPermission(check("VP", financePermissionCodes.readFinance)),
      true,
    );
    for (const permission of [
      financePermissionCodes.recordPayment,
      financePermissionCodes.approveExpense,
      financePermissionCodes.executeApprovedExpense,
      financePermissionCodes.prepareClosure,
    ]) {
      assert.equal(hasPermission(check("VP", permission)), false);
    }
    assert.equal(
      hasPermission(check("VP", financePermissionCodes.verifyClosure)),
      false,
    );
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.inspectClosure)),
      false,
    );
  });

  it("assigns the financial closure workflow to the specified roles", () => {
    assert.equal(
      hasPermission(check("TG", financePermissionCodes.prepareClosure)),
      true,
    );
    assert.equal(
      hasPermission(check("SG", financePermissionCodes.verifyClosure)),
      true,
    );
    assert.equal(
      hasPermission(check("VP", financePermissionCodes.inspectClosure)),
      true,
    );
    assert.equal(
      hasPermission(check("PRES", financePermissionCodes.reviewClosure)),
      true,
    );
  });

  it("does not grant expense refunds or period locking before their rules are confirmed", () => {
    assert.equal(hasPermission(check("TG", "finance.refunds.approve")), false);
    assert.equal(hasPermission(check("TG", "finance.periods.lock")), false);
  });

  it("does not enable finance grants outside edition scope", () => {
    assert.deepEqual(
      getInitialFinancePermissionGrants({
        type: "organization",
        id: "epr",
      }),
      [],
    );
  });
});
