import { NextRequest, NextResponse } from "next/server";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid, localDateEndExclusiveUtc, localDateStartUtc, parseDateOnly, toCsvCell } from "@/modules/spaces/domain/presidency-utils";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const editionId = params.get("editionId") ?? "";
  const from = parseDateOnly(params.get("from"));
  const to = parseDateOnly(params.get("to"));
  const rawFrom = params.get("from");
  const rawTo = params.get("to");
  if (!isUuid(editionId) || (rawFrom && !from) || (rawTo && !to) || (from && to && from > to)) {
    return NextResponse.json({ error: "Filtres invalides." }, { status: 400 });
  }
  const access = await getVicePresidencySpace(editionId);
  if (access.error || !access.space) return NextResponse.json({ error: "Accès réservé à la Vice-présidence." }, { status: 403 });

  const supabase = await createSupabaseServerClient();
  let query = supabase.schema("finance").from("financial_transactions")
    .select("transaction_reference, transaction_type, amount_minor, currency, status, created_at")
    .eq("edition_id", editionId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (from) query = query.gte("created_at", localDateStartUtc(from));
  if (to) query = query.lt("created_at", localDateEndExclusiveUtc(to));
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "L’export n’a pas pu être généré." }, { status: 503 });

  const header = ["reference", "type", "montant_mineur", "devise", "statut", "date"];
  const rows = (data ?? []).map((row) => [
    row.transaction_reference,
    row.transaction_type,
    row.amount_minor,
    row.currency,
    row.status,
    row.created_at,
  ]);
  const content = [header, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\r\n");
  const boundedContent = (data ?? []).length === 1000 ? `# Export plafonné à 1000 lignes\r\n${content}` : content;
  return new NextResponse(`\uFEFF${boundedContent}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="inspection-financiere.csv"',
      "Cache-Control": "no-store",
    },
  });
}
