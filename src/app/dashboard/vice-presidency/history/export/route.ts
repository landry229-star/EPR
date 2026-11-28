import { NextRequest, NextResponse } from "next/server";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid, toCsvCell } from "@/modules/spaces/domain/presidency-utils";

export async function GET(request: NextRequest) {
  const editionId = request.nextUrl.searchParams.get("editionId") ?? "";
  const status = request.nextUrl.searchParams.get("status");
  if (!isUuid(editionId) || (status && !["open", "explanation_requested", "responded", "closed"].includes(status))) {
    return NextResponse.json({ error: "Filtres invalides." }, { status: 400 });
  }
  const access = await getVicePresidencySpace(editionId);
  if (access.error || !access.space) return NextResponse.json({ error: "Accès réservé à la Vice-présidence." }, { status: 403 });

  const supabase = await createSupabaseServerClient();
  let query = supabase.schema("finance").from("inspection_findings")
    .select("id, transaction_id, finding_type, description, status, created_at")
    .eq("edition_id", editionId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (status) query = query.eq("status", status);
  const { data: findings, error } = await query;
  if (error) return NextResponse.json({ error: "L’historique n’a pas pu être exporté." }, { status: 503 });

  const findingIds = (findings ?? []).map((finding) => finding.id);
  const { data: events, error: eventsError } = findingIds.length
    ? await supabase.schema("finance").from("inspection_finding_events")
        .select("finding_id, action, message, new_status, created_at")
        .in("finding_id", findingIds)
        .order("created_at", { ascending: true })
        .limit(2000)
    : { data: [], error: null };
  if (eventsError) return NextResponse.json({ error: "Les événements ne sont pas complets; export annulé." }, { status: 503 });

  const findingById = new Map((findings ?? []).map((finding) => [finding.id, finding]));
  const rows = (events ?? []).map((event) => {
    const finding = findingById.get(event.finding_id);
    return [
      event.created_at,
      event.finding_id,
      finding?.transaction_id ?? "",
      finding?.finding_type ?? "",
      event.action,
      event.new_status,
      event.message,
    ];
  });
  const header = ["date", "constat_id", "transaction_id", "type", "action", "statut", "message"];
  const content = [header, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\r\n");
  const boundedContent = (events ?? []).length === 2000 ? `# Export plafonné à 2000 événements\r\n${content}` : content;
  return new NextResponse(`\uFEFF${boundedContent}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="historique-inspection.csv"',
      "Cache-Control": "no-store",
    },
  });
}
