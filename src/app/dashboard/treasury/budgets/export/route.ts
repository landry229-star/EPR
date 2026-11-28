import { NextRequest, NextResponse } from "next/server";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function csvCell(value: unknown) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: NextRequest) {
  const editionId = request.nextUrl.searchParams.get("editionId") ?? undefined;
  const access = await getTreasurySpace(editionId);
  if (access.error || !access.space) return new NextResponse("Accès refusé.", { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("edition_budget_snapshots")
    .select("category, period_start, period_end, initial_amount_minor, committed_amount_minor, consumed_amount_minor, currency")
    .eq("edition_id", access.space.scopeId).eq("status", "active")
    .order("period_start", { ascending: false }).limit(200);
  if (error) return new NextResponse("L’export budgétaire n’a pas pu être généré.", { status: 503 });
  const lines = [
    ["Catégorie", "Période début", "Période fin", "Prévu", "Engagé", "Consommé", "Restant", "Devise"],
    ...(data ?? []).map((row) => [
      row.category, row.period_start, row.period_end, row.initial_amount_minor,
      row.committed_amount_minor, row.consumed_amount_minor,
      Number(row.initial_amount_minor) - Number(row.consumed_amount_minor), row.currency,
    ]),
  ];
  const body = `\uFEFF${lines.map((line) => line.map(csvCell).join(";")).join("\r\n")}`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="budget-${access.space.scopeId}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
