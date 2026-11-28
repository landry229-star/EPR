export type FinancialTransactionType =
  | "payment"
  | "expense"
  | "refund"
  | "advance"
  | "advance_return"
  | "contribution";

export interface InspectionTransaction {
  id: string;
  transaction_reference: string;
  transaction_type: FinancialTransactionType;
  amount_minor: number | string;
  currency: string;
  status: string;
  created_at: string;
}

export interface InspectionPayment {
  id: string;
  transaction_id: string | null;
  amount_minor: number | string;
  status: string;
  created_at: string;
}

export interface InspectionMetrics {
  transactionCount: number;
  paymentCount: number;
  provisionalCount: number;
  reconciledCount: number;
  totalReceivedMinor: bigint;
  hasMoreTransactions: boolean;
}

export function getInspectionMetrics(
  transactions: readonly InspectionTransaction[],
  payments: readonly InspectionPayment[],
  hasMoreTransactions = false,
): InspectionMetrics {
  const paymentTransactions = transactions.filter(
    (transaction) => transaction.transaction_type === "payment" && transaction.status !== "annule",
  );
  const totalReceivedMinor = paymentTransactions.reduce(
    (total, transaction) => total + BigInt(transaction.amount_minor),
    BigInt(0),
  );

  return {
    transactionCount: transactions.length,
    paymentCount: payments.length,
    provisionalCount: transactions.filter((transaction) => transaction.status === "provisoire").length,
    reconciledCount: transactions.filter((transaction) => transaction.status === "rapproche").length,
    totalReceivedMinor,
    hasMoreTransactions,
  };
}

export function formatXofMinorAmount(amount: bigint): string {
  return `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
}
