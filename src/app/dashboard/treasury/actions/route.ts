import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid, parseBeninLocalDateTime } from "@/modules/spaces/domain/presidency-utils";

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirect(request: NextRequest, path: string, editionId: string, error?: string, saved?: boolean) {
  const target = new URL(path, request.url);
  target.searchParams.set("editionId", editionId);
  if (error) target.searchParams.set("error", error);
  if (saved) target.searchParams.set("saved", "1");
  return NextResponse.redirect(target, 303);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const editionId = text(form, "editionId");
  const intent = text(form, "intent");
  const returnTo = text(form, "returnTo");
  const paths: Record<string, string> = {
    "payment-record": "/dashboard/treasury/payments",
    "payment-reconcile": "/dashboard/treasury/payments",
    "expense-execute": "/dashboard/treasury/expenses",
    "expense-approve": "/dashboard/treasury/expense-approvals",
    "advance-disburse": "/dashboard/treasury/advances",
    "advance-settle": "/dashboard/treasury/advances",
    "closure-manage": "/dashboard/treasury/closures",
  };
  const path = paths[intent] ?? (returnTo.startsWith("/dashboard/treasury/") ? returnTo : "/dashboard/treasury");
  if (!isUuid(editionId)) return NextResponse.redirect(new URL("/dashboard", request.url), 303);
  if (intent === "closure-manage" || intent === "expense-approve") {
    const spaces = await getAvailableSpaces();
    const requiredRole = intent === "expense-approve"
      ? text(form, "role")
      : { prepare: "TG", verify: "SG", inspect: "VP", review: "PRES" }[text(form, "action")];
    if (spaces.error || !requiredRole || !spaces.spaces.some((space) =>
      space.roleCode === requiredRole && space.scopeType === "edition" && space.scopeId === editionId,
    )) return redirect(request, path, editionId, "access");
  } else {
    const access = await getTreasurySpace(editionId);
    if (access.error || !access.space) return redirect(request, path, editionId, "access");
  }

  const supabase = await createSupabaseServerClient();
  const idempotencyKey = text(form, "idempotencyKey") || randomUUID();
  let errorCode: string | undefined;
  if (intent === "payment-record") {
    const registrationId = text(form, "registrationId");
    const amountText = text(form, "amountMinor");
    const amount = Number(amountText);
    const date = parseBeninLocalDateTime(text(form, "receivedAt"));
    if (!isUuid(registrationId) || !/^[1-9]\d*$/.test(amountText) || !Number.isSafeInteger(amount) || !date) {
      return redirect(request, path, editionId, "invalid");
    }
    const { error } = await supabase.schema("finance").rpc("record_treasury_payment", {
      target_registration_id: registrationId,
      target_amount_minor: amount,
      target_payment_method: text(form, "paymentMethod"),
      target_payment_reference: text(form, "paymentReference"),
      target_received_at: date.toISOString(),
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "duplicate" : "payment";
  } else if (intent === "payment-reconcile") {
    const paymentId = text(form, "paymentId");
    if (!isUuid(paymentId)) return redirect(request, path, editionId, "invalid");
    const { error } = await supabase.schema("finance").rpc("reconcile_payment_and_issue_receipt", {
      target_payment_id: paymentId,
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "reconcile";
  } else if (intent === "expense-execute") {
    const requestId = text(form, "requestId");
    const amount = Number(text(form, "amountMinor"));
    const evidence = text(form, "evidence");
    if (!isUuid(requestId) || !Number.isSafeInteger(amount) || amount <= 0 || evidence.length < 3 || evidence.length > 1000) return redirect(request, path, editionId, "invalid");
    const { error } = await supabase.schema("finance").rpc("execute_approved_expense", {
      target_expense_request_id: requestId,
      target_amount_minor: amount,
      target_execution_evidence: evidence,
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "expense";
  } else if (intent === "expense-approve") {
    const role = text(form, "role");
    const requestId = text(form, "requestId");
    const amount = Number(text(form, "amountMinor"));
    const reference = text(form, "reference");
    if (!["PRES", "SG"].includes(role) || !isUuid(requestId) ||
        !Number.isSafeInteger(amount) || amount <= 0 || reference.length < 2 || reference.length > 120) {
      return redirect(request, path, editionId, "invalid");
    }
    const { error } = await supabase.schema("finance").rpc("approve_expense_request", {
      target_expense_request_id: requestId,
      target_approved_amount_minor: amount,
      target_reference: reference,
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "approval";
  } else if (intent === "advance-disburse") {
    const advanceId = text(form, "advanceId");
    if (!isUuid(advanceId)) return redirect(request, path, editionId, "invalid");
    const { error } = await supabase.schema("finance").rpc("disburse_authorized_advance", {
      target_advance_id: advanceId,
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "advance";
  } else if (intent === "advance-settle") {
    const advanceId = text(form, "advanceId");
    const expensesMinor = Number(text(form, "expensesMinor"));
    const returnedMinor = Number(text(form, "returnedMinor"));
    const evidence = text(form, "evidence");
    if (!isUuid(advanceId) || !Number.isSafeInteger(expensesMinor) || expensesMinor < 0 ||
        !Number.isSafeInteger(returnedMinor) || returnedMinor < 0 || evidence.length < 3 || evidence.length > 2000) {
      return redirect(request, path, editionId, "invalid");
    }
    const { error } = await supabase.schema("finance").rpc("settle_cash_advance", {
      target_advance_id: advanceId,
      target_expenses_minor: expensesMinor,
      target_returned_minor: returnedMinor,
      target_settlement_evidence: evidence,
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "advance";
  } else if (intent === "closure-manage") {
    const action = text(form, "action");
    const closureId = text(form, "closureId");
    const start = text(form, "periodStart");
    const end = text(form, "periodEnd");
    const openingBalance = Number(text(form, "openingBalanceMinor"));
    if (!["prepare", "verify", "inspect", "review"].includes(action) ||
        (closureId && !isUuid(closureId)) ||
        (action === "prepare" && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || !Number.isSafeInteger(openingBalance) || openingBalance < 0))) {
      return redirect(request, path, editionId, "invalid");
    }
    const { error } = await supabase.schema("finance").rpc("manage_period_closure", {
      target_closure_id: closureId || null,
      target_edition_id: editionId,
      target_action: action,
      target_period_start: start || null,
      target_period_end: end || null,
      target_opening_balance_minor: action === "prepare" ? openingBalance : null,
      target_reference: text(form, "reference"),
      target_idempotency_key: idempotencyKey,
    });
    if (error) errorCode = error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "closure";
  } else {
    errorCode = "invalid";
  }
  return redirect(request, path, editionId, errorCode, !errorCode);
}
