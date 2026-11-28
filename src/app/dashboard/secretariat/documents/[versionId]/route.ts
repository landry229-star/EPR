import { NextResponse, type NextRequest } from "next/server";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const [{ versionId }, organizationId] = await Promise.all([
    params,
    Promise.resolve(request.nextUrl.searchParams.get("organizationId") ?? undefined),
  ]);
  const access = await getSecretariatSpace(organizationId);
  if (access.error || !access.space || !isUuid(versionId)) {
    return NextResponse.json({ error: "Accès réservé au Secrétariat général." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: version, error: versionError } = await supabase.schema("documents")
    .from("document_versions")
    .select("id, document_id, storage_path")
    .eq("id", versionId)
    .maybeSingle();
  if (versionError) return NextResponse.json({ error: "La version n’a pas pu être vérifiée." }, { status: 500 });
  if (!version) return NextResponse.json({ error: "Cette version n’est pas accessible." }, { status: 404 });

  const { data: document, error: documentError } = await supabase.schema("documents")
    .from("documents")
    .select("id")
    .eq("id", version.document_id)
    .eq("organization_id", access.space.scopeId)
    .in("confidentiality", ["internal", "restricted"])
    .maybeSingle();
  if (documentError) return NextResponse.json({ error: "Le classement du document n’a pas pu être vérifié." }, { status: 500 });
  if (!document) return NextResponse.json({ error: "Ce document n’est pas accessible dans cette organisation." }, { status: 404 });

  const { data, error } = await supabase.storage
    .from("epr-documents")
    .createSignedUrl(version.storage_path, 120);
  if (error) return NextResponse.json({ error: "Le fichier ne peut pas être téléchargé pour le moment." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl);
}
