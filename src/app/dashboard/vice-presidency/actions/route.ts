import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

type ActionBody = {
  editionId?: unknown;
  transactionId?: unknown;
  findingId?: unknown;
  findingType?: unknown;
  action?: unknown;
  message?: unknown;
  idempotencyKey?: unknown;
};

function messageFor(errorCode: string | undefined): { status: number; message: string } {
  if (errorCode === "42501") return { status: 403, message: "Accès refusé pour cette opération ou ce constat." };
  if (errorCode === "22023") return { status: 400, message: "Les informations fournies ne respectent pas les règles du constat." };
  if (errorCode === "23505") return { status: 409, message: "Cette action a déjà été enregistrée avec une autre demande." };
  return { status: 500, message: "L’action n’a pas pu être enregistrée. Réessayez plus tard." };
}

export async function POST(request: NextRequest) {
  let body: ActionBody;
  try {
    body = await request.json() as ActionBody;
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const editionId = typeof body.editionId === "string" ? body.editionId : "";
  const transactionId = typeof body.transactionId === "string" ? body.transactionId : "";
  const findingId = typeof body.findingId === "string" ? body.findingId : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const idempotencyKey = typeof body.idempotencyKey === "string" ? body.idempotencyKey : "";
  if (!isUuid(editionId) || !isUuid(idempotencyKey) || message.length < 3 || message.length > 2000) {
    return NextResponse.json({ error: "Les données envoyées sont invalides." }, { status: 400 });
  }

  const access = await getAvailableSpaces();
  if (access.error) return NextResponse.json({ error: "Vérification d’accès indisponible." }, { status: 503 });
  const isVicePresident = access.spaces.some(
    (space) => space.roleCode === "VP" && space.scopeType === "edition" && space.scopeId === editionId,
  );
  const isResponse = body.action === "respond";
  if (!isVicePresident && !isResponse) {
    return NextResponse.json({ error: "Accès réservé à la Vice-présidence." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  if (body.findingType === "anomaly" || body.findingType === "explanation") {
    if (!isVicePresident || !isUuid(transactionId)) {
      return NextResponse.json({ error: "Accès réservé à la Vice-présidence." }, { status: 403 });
    }
    const { error } = await supabase.schema("finance").rpc("create_inspection_finding", {
      target_edition_id: editionId,
      target_transaction_id: transactionId,
      target_finding_type: body.findingType,
      target_description: message,
      target_idempotency_key: idempotencyKey,
    });
    if (error) {
      const result = messageFor(error.code);
      return NextResponse.json({ error: result.message }, { status: result.status });
    }
    return NextResponse.json({ success: true });
  }

  const supportedActions = ["request_explanation", "respond", "close", "reopen"];
  if (
    !isUuid(findingId) ||
    !supportedActions.includes(typeof body.action === "string" ? body.action : "") ||
    (body.action !== "respond" && !isVicePresident)
  ) {
    return NextResponse.json({ error: "Action ou périmètre invalide." }, { status: 403 });
  }

  const { error } = await supabase.schema("finance").rpc("transition_inspection_finding", {
    target_finding_id: findingId,
    target_action: body.action,
    target_message: message,
    target_idempotency_key: idempotencyKey,
  });
  if (error) {
    const result = messageFor(error.code);
    return NextResponse.json({ error: result.message }, { status: result.status });
  }
  return NextResponse.json({ success: true });
}
