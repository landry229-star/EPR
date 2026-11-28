import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const [{ versionId }, editionId] = await Promise.all([
    params,
    Promise.resolve(request.nextUrl.searchParams.get("editionId") ?? ""),
  ]);
  if (!isUuid(versionId) || !isUuid(editionId)) {
    return NextResponse.json({ error: "Pièce indisponible." }, { status: 404 });
  }
  const roles = await getAvailableSpaces();
  const authorized = roles.spaces.some((space) =>
    ["TG", "PRES", "SG", "VP"].includes(space.roleCode) &&
    space.scopeType === "edition" && space.scopeId === editionId,
  );
  if (roles.error || !authorized) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const supabase = await createSupabaseServerClient();
  const { data: version, error: versionError } = await supabase.schema("documents").from("document_versions")
    .select("id, document_id, storage_path")
    .eq("id", versionId).maybeSingle();
  if (versionError) return NextResponse.json({ error: "La pièce n’a pas pu être vérifiée." }, { status: 500 });
  if (!version) return NextResponse.json({ error: "Pièce indisponible." }, { status: 404 });
  const { data: linkedRequest, error: requestError } = await supabase.schema("finance").from("expense_requests")
    .select("id")
    .eq("edition_id", editionId)
    .eq("supporting_document_id", version.document_id)
    .maybeSingle();
  if (requestError) return NextResponse.json({ error: "Le lien de la pièce n’a pas pu être vérifié." }, { status: 500 });
  if (!linkedRequest) return NextResponse.json({ error: "Cette pièce n’est pas liée à une dépense de l’édition." }, { status: 404 });
  const { data, error } = await supabase.storage.from("epr-documents").createSignedUrl(version.storage_path, 120);
  if (error) return NextResponse.json({ error: "La pièce ne peut pas être téléchargée pour le moment." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl);
}
