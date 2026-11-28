import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid, parseBeninLocalDateTime } from "@/modules/spaces/domain/presidency-utils";

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirect(request: NextRequest, path: string, organizationId: string, error?: string) {
  const target = new URL(path, request.url);
  target.searchParams.set("organizationId", organizationId);
  target.searchParams.set(error ? "error" : "saved", error ?? "1");
  return NextResponse.redirect(target);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const organizationId = text(form, "organizationId");
  const intent = text(form, "intent");
  const meetingId = text(form, "meetingId");
  const decisionId = text(form, "decisionId");
  const requestId = text(form, "requestId");
  const documentId = text(form, "documentId");
  const returnTo = text(form, "returnTo");
  const routes: Record<string, string> = {
    "meeting-create": "/dashboard/secretariat/meetings",
    "meeting-update": "/dashboard/secretariat/meetings",
    "meeting-convene": "/dashboard/secretariat/meetings",
    "meeting-held": "/dashboard/secretariat/meetings",
    "meeting-cancel": "/dashboard/secretariat/meetings",
    "minutes-save": "/dashboard/secretariat/minutes",
    "minutes-submit": "/dashboard/secretariat/minutes",
    "decision-create": "/dashboard/secretariat/decisions",
    "decision-assign": "/dashboard/secretariat/decisions",
    "decision-start": "/dashboard/secretariat/decisions",
    "decision-execute": "/dashboard/secretariat/decisions",
    "decision-reopen": "/dashboard/secretariat/decisions",
    "decision-archive": "/dashboard/secretariat/decisions",
    "request-assign": "/dashboard/secretariat/requests",
    "request-start": "/dashboard/secretariat/requests",
    "request-complement": "/dashboard/secretariat/requests",
    "request-respond": "/dashboard/secretariat/requests",
    "request-treat": "/dashboard/secretariat/requests",
    "request-reject": "/dashboard/secretariat/requests",
    "document-classify": "/dashboard/secretariat/archives",
    "document-restrict": "/dashboard/secretariat/archives",
    "document-archive": "/dashboard/secretariat/archives",
  };
  const path = routes[intent] ?? (returnTo.startsWith("/dashboard/secretariat/archives") ? "/dashboard/secretariat/archives" : "/dashboard/secretariat");
  if (!isUuid(organizationId)) return NextResponse.redirect(new URL("/dashboard", request.url));
  const spaces = await getAvailableSpaces();
  const authorized = spaces.spaces.some((space) => space.roleCode === "SG" && space.scopeType === "organization" && space.scopeId === organizationId);
  if (spaces.error || !authorized) return redirect(request, path, organizationId, "access");

  const supabase = await createSupabaseServerClient();
  const key = text(form, "idempotencyKey") || randomUUID();
  const actionMap: Record<string, string> = {
    "meeting-create": "create",
    "meeting-update": "update",
    "meeting-convene": "convene",
    "meeting-held": "held",
    "meeting-cancel": "cancel",
  };
  let errorCode: string | undefined;

  if (intent in actionMap) {
    const rawHeldAt = text(form, "heldAt");
    const isoHeldAt = rawHeldAt && /(?:Z|[+-]\d{2}:\d{2})$/i.test(rawHeldAt) ? new Date(rawHeldAt) : null;
    const heldAt = rawHeldAt
      ? isoHeldAt && !Number.isNaN(isoHeldAt.valueOf())
        ? isoHeldAt
        : parseBeninLocalDateTime(rawHeldAt)
      : null;
    if ((meetingId && !isUuid(meetingId)) || (rawHeldAt && !heldAt)) return redirect(request, path, organizationId, "invalid");
    const { error } = await supabase.schema("governance").rpc("manage_meeting", {
      target_organization_id: organizationId,
      target_meeting_id: meetingId || null,
      target_action: actionMap[intent],
      target_title: text(form, "title"),
      target_type: text(form, "type"),
      target_held_at: heldAt?.toISOString() ?? null,
      target_location: text(form, "location"),
      target_agenda: text(form, "agenda"),
      target_participant_ids: form.getAll("participantIds").filter((id): id is string => typeof id === "string" && isUuid(id)),
      target_idempotency_key: key,
    });
    if (error) errorCode = "meeting";
  } else if (intent === "minutes-save" || intent === "minutes-submit") {
    const targetMeetingId = text(form, "meetingId");
    if (!isUuid(targetMeetingId)) return redirect(request, path, organizationId, "invalid");
    const { error } = await supabase.schema("governance").rpc("save_minutes", {
      target_organization_id: organizationId,
      target_meeting_id: targetMeetingId,
      target_action: intent === "minutes-submit" ? "submit" : "save",
      target_content: text(form, "content"),
      target_idempotency_key: key,
    });
    if (error) errorCode = "minutes";
  } else if (intent.startsWith("decision-")) {
    const targetDecisionId = decisionId;
    const targetMeetingId = text(form, "meetingId");
    const targetAssignedTo = text(form, "assignedTo");
    const rawDueAt = text(form, "dueAt");
    const dueAt = rawDueAt ? parseBeninLocalDateTime(rawDueAt) : null;
    if ((targetDecisionId && !isUuid(targetDecisionId)) || (targetMeetingId && !isUuid(targetMeetingId)) || (targetAssignedTo && !isUuid(targetAssignedTo)) || (rawDueAt && !dueAt)) {
      return redirect(request, path, organizationId, "invalid");
    }
    const action = intent.slice("decision-".length);
    const { error } = await supabase.schema("governance").rpc("manage_decision", {
      target_organization_id: organizationId,
      target_decision_id: targetDecisionId || null,
      target_meeting_id: targetMeetingId || null,
      target_action: action === "assign" ? "assign" : action === "create" ? "create" : action,
      target_title: text(form, "title"),
      target_type: text(form, "type") || "bureau",
      target_assigned_to: targetAssignedTo || null,
      target_due_at: dueAt?.toISOString() ?? null,
      target_evidence: text(form, "evidence"),
      target_idempotency_key: key,
    });
    if (error) errorCode = "decision";
  } else if (intent.startsWith("request-")) {
    if (!isUuid(requestId)) return redirect(request, path, organizationId, "invalid");
    const { error } = await supabase.schema("communication").rpc("manage_parent_request", {
      target_request_id: requestId,
      target_organization_id: organizationId,
      target_action: intent.slice("request-".length).replace("treat", "treated"),
      target_assigned_to: text(form, "assignedTo") || null,
      target_message: text(form, "message"),
      target_idempotency_key: key,
    });
    if (error) errorCode = "request";
  } else if (intent === "document-classify" || intent === "document-restrict" || intent === "document-archive") {
    if (!isUuid(documentId)) return redirect(request, path, organizationId, "invalid");
    const { error } = await supabase.schema("documents").rpc("manage_archive_document", {
      target_document_id: documentId,
      target_organization_id: organizationId,
      target_action: intent === "document-classify" ? "classify" : intent === "document-restrict" ? "restrict" : "archive",
      target_category: text(form, "category"),
      target_idempotency_key: key,
    });
    if (error) errorCode = "document";
  } else {
    errorCode = "invalid";
  }

  return redirect(request, path, organizationId, errorCode);
}
