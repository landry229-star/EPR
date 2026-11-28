import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import { isUuid, parseBeninLocalDateTime } from "@/modules/spaces/domain/presidency-utils";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function formText(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectTo(request: NextRequest, path: string, organizationId: string, error?: string) {
  const target = new URL(path, request.url);
  target.searchParams.set("organizationId", organizationId);
  if (error) target.searchParams.set("error", error);
  return NextResponse.redirect(target);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const organizationId = formText(form, "organizationId");
  const returnPath = formText(form, "returnPath") || "/dashboard/presidency/cases";

  if (!isUuid(organizationId) || !returnPath.startsWith("/dashboard/presidency")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const access = await getAvailableSpaces();
  const authorized = access.spaces.some(
    (space) =>
      space.roleCode === "PRES" &&
      space.scopeType === "organization" &&
      space.scopeId === organizationId,
  );
  if (access.error || !authorized) {
    return redirectTo(request, returnPath, organizationId, "access");
  }

  const supabase = await createSupabaseServerClient();
  const intent = formText(form, "intent");
  let errorCode: string | undefined;

  if (intent === "create") {
    const category = formText(form, "category");
    const sourceType = formText(form, "sourceType");
    const rawSourceId = formText(form, "sourceId");
    const sourceId = rawSourceId || null;
    const title = formText(form, "title");
    const summary = formText(form, "summary");
    const urgency = formText(form, "urgency");
    const assignedToInput = formText(form, "assignedTo");
    const dueAtInput = formText(form, "dueAt");
    const dueAt = dueAtInput ? parseBeninLocalDateTime(dueAtInput) : null;

    if (
      (sourceId && !isUuid(sourceId)) ||
      (assignedToInput && !isUuid(assignedToInput)) ||
      (dueAtInput && !dueAt)
    ) {
      return redirectTo(request, returnPath, organizationId, "invalid");
    }

    const { error } = await supabase.schema("governance").rpc("create_arbitration_case", {
      target_organization_id: organizationId,
      target_category: category,
      target_source_type: sourceType,
      target_source_id: sourceId,
      target_title: title,
      target_summary: summary,
      target_urgency: urgency,
      target_assigned_to: assignedToInput || null,
      target_due_at: dueAt?.toISOString() ?? null,
      target_idempotency_key: formText(form, "idempotencyKey") || randomUUID(),
    });
    if (error) errorCode = "save";
  } else if (intent === "transition") {
    const caseId = formText(form, "caseId");
    const action = formText(form, "action");
    const motive = formText(form, "motive");
    const assignedToInput = formText(form, "assignedTo");
    const dueAtInput = formText(form, "dueAt");
    const dueAt = dueAtInput ? parseBeninLocalDateTime(dueAtInput) : null;

    if (
      !isUuid(caseId) ||
      (assignedToInput && !isUuid(assignedToInput)) ||
      (dueAtInput && !dueAt)
    ) {
      return redirectTo(request, returnPath, organizationId, "invalid");
    }

    const { error } = await supabase.schema("governance").rpc("transition_arbitration_case", {
      target_case_id: caseId,
      target_action: action,
      target_motive: motive || null,
      target_assigned_to: assignedToInput || null,
      target_due_at: dueAt?.toISOString() ?? null,
      target_idempotency_key: formText(form, "idempotencyKey") || randomUUID(),
    });
    if (error) errorCode = "transition";
  } else {
    errorCode = "invalid";
  }

  return redirectTo(request, returnPath, organizationId, errorCode);
}
