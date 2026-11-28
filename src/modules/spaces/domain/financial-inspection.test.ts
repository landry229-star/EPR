import assert from "node:assert/strict";
import test from "node:test";
import {
  formatXofMinorAmount,
  getInspectionMetrics,
  type InspectionPayment,
  type InspectionTransaction,
} from "./financial-inspection.ts";

test("inspection totals exclude cancelled payment transactions", () => {
  const transactions: InspectionTransaction[] = [
    { id: "t1", transaction_reference: "PAY-1", transaction_type: "payment", amount_minor: "15000", currency: "XOF", status: "provisoire", created_at: "2026-11-28" },
    { id: "t2", transaction_reference: "PAY-2", transaction_type: "payment", amount_minor: 5000, currency: "XOF", status: "rapproche", created_at: "2026-11-28" },
    { id: "t3", transaction_reference: "PAY-3", transaction_type: "payment", amount_minor: 800, currency: "XOF", status: "annule", created_at: "2026-11-28" },
    { id: "t4", transaction_reference: "EXP-1", transaction_type: "expense", amount_minor: "3000", currency: "XOF", status: "executed", created_at: "2026-11-28" },
  ];
  const payments: InspectionPayment[] = [
    { id: "p1", transaction_id: "t1", amount_minor: "15000", status: "en_attente_rapprochement", created_at: "2026-11-28" },
    { id: "p2", transaction_id: "t2", amount_minor: "5000", status: "rapproche", created_at: "2026-11-28" },
  ];

  assert.deepEqual(getInspectionMetrics(transactions, payments), {
    transactionCount: 4,
    paymentCount: 2,
    provisionalCount: 1,
    reconciledCount: 1,
    totalReceivedMinor: BigInt(20000),
    hasMoreTransactions: false,
  });
  assert.equal(formatXofMinorAmount(BigInt(20000)), "20 000 FCFA");
});
