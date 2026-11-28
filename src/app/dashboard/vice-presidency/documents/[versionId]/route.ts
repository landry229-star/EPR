import { NextResponse, type NextRequest } from "next/server";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const [{ versionId }, editionId] = await Promise.all([
    params,
    Promise.resolve(request.nextUrl.searchParams.get("editionId") ?? undefined),
  ]);
  const access = await getVicePresidencySpace(editionId);
  if (access.error || !access.space || !isUuid(versionId)) {
    return NextResponse.json({ error: "Accès réservé à la Vice-présidence." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: version, error: versionError } = await supabase.schema("documents")
    .from("document_versions")
    .select("id, document_id, storage_path")
    .eq("id", versionId)
    .maybeSingle();
  if (versionError) return NextResponse.json({ error: "La pièce n’a pas pu être vérifiée." }, { status: 500 });
  if (!version) return NextResponse.json({ error: "Cette pièce n’est pas accessible dans cette édition." }, { status: 404 });

  const { data: requestRow, error: requestError } = await supabase.schema("finance")
    .from("expense_requests")
    .select("id")
    .eq("supporting_document_id", version.document_id)
    .eq("edition_id", access.space.scopeId)
    .limit(1)
    .maybeSingle();
  if (requestError) return NextResponse.json({ error: "Le lien entre la pièce et l’édition n’a pas pu être vérifié." }, { status: 500 });
  if (!requestRow) return NextResponse.json({ error: "Cette pièce n’est pas liée à cette édition." }, { status: 404 });

  const { data, error } = await supabase.storage
    .from("epr-documents")
    .createSignedUrl(version.storage_path, 120);
  if (error) return NextResponse.json({ error: "Le fichier ne peut pas être ouvert pour le moment." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl);
}
