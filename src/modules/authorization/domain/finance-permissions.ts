import type { PermissionGrant, PermissionScope } from "./permissions";

export const financePermissionCodes = {
  readFinance: "finance.records.read",
  recordProvisionalPayment: "finance.payments.record_provisional",
  recordPayment: "finance.payments.record",
  validateProvisionalPayment: "finance.payments.validate_provisional",
  issueOfficialReceipt: "finance.receipts.issue",
  approveExpense: "finance.expenses.approve",
  executeApprovedExpense: "finance.expenses.execute_approved",
  prepareClosure: "finance.closures.prepare",
  verifyClosure: "finance.closures.verify",
  inspectClosure: "finance.closures.inspect",
  reviewClosure: "finance.closures.review",
  recordApprovedRemuneration: "finance.remuneration.record_approved",
} as const;

export function getInitialFinancePermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "edition") {
    return [];
  }

  return [
    ...(["TG", "VP"] as const).map((role) => ({
      role,
      permission: financePermissionCodes.readFinance,
      scope,
      scopeMode: "exact" as const,
      effect: "allow" as const,
    })),
    {
      role: "ORG",
      permission: financePermissionCodes.recordProvisionalPayment,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "TG",
      permission: financePermissionCodes.recordPayment,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "TG",
      permission: financePermissionCodes.validateProvisionalPayment,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "TG",
      permission: financePermissionCodes.issueOfficialReceipt,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    ...(["PRES", "SG"] as const).map((role) => ({
      role,
      permission: financePermissionCodes.approveExpense,
      scope,
      scopeMode: "exact" as const,
      effect: "allow" as const,
    })),
    {
      role: "TG",
      permission: financePermissionCodes.executeApprovedExpense,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "TG",
      permission: financePermissionCodes.prepareClosure,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "SG",
      permission: financePermissionCodes.verifyClosure,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "VP",
      permission: financePermissionCodes.inspectClosure,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "PRES",
      permission: financePermissionCodes.reviewClosure,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
    {
      role: "TG",
      permission: financePermissionCodes.recordApprovedRemuneration,
      scope,
      scopeMode: "exact",
      effect: "allow",
    },
  ];
}
