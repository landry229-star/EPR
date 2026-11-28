import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSpaces } from "@/lib/spaces";
import {
  isUuid,
  localDateEndExclusiveUtc,
  localDateStartUtc,
  parseDateOnly,
  toCsvCell,
} from "@/modules/spaces/domain/presidency-utils";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const organizationId = params.get("organizationId") ?? "";
  const rawFrom = params.get("from");
  const rawTo = params.get("to");
  const from = parseDateOnly(rawFrom);
  const to = parseDateOnly(rawTo);
  if (!isUuid(organizationId) || (rawFrom && !from) || (rawTo && !to) || (from && to && from > to)) {
    return NextResponse.json({ error: "Filtres invalides." }, { status: 400 });
  }

  const access = await getAvailableSpaces();
  const authorized = access.spaces.some(
    (space) =>
      space.roleCode === "PRES" &&
      space.scopeType === "organization" &&
      space.scopeId === organizationId,
  );
  if (access.error || !authorized) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: projects, error: projectsError } = await supabase.schema("projects").from("projects")
    .select("id")
    .eq("organization_id", organizationId)
    .is("deleted_at", null);
  if (projectsError) return NextResponse.json({ error: "Export indisponible." }, { status: 500 });
  const projectIds = (projects ?? []).map((project) => project.id);
  let editionIds: string[] = [];
  if (projectIds.length) {
    const { data, error } = await supabase.schema("projects").from("editions")
      .select("id")
      .in("project_id", projectIds)
      .is("deleted_at", null);
    if (error) return NextResponse.json({ error: "Export indisponible." }, { status: 500 });
    editionIds = (data ?? []).map((edition) => edition.id);
  }

  let rows: {
    transaction_reference: string;
    transaction_type: string;
    amount_minor: number | string;
    currency: string;
    status: string;
    created_at: string;
  }[] = [];
  if (editionIds.length) {
    let query = supabase.schema("finance").from("financial_transactions")
      .select("transaction_reference, transaction_type, amount_minor, currency, status, created_at")
      .in("edition_id", editionIds)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (from) query = query.gte("created_at", localDateStartUtc(from));
    if (to) query = query.lt("created_at", localDateEndExclusiveUtc(to));
    const result = await query;
    if (result.error) return NextResponse.json({ error: "Export indisponible." }, { status: 500 });
    rows = result.data ?? [];
  }

  const lines = [
    ["Date", "Référence", "Type", "Montant mineur", "Devise", "Statut"].map(toCsvCell).join(","),
    ...rows.map((row) => [
      new Date(row.created_at).toISOString(),
      row.transaction_reference,
      row.transaction_type,
      row.amount_minor,
      row.currency,
      row.status,
    ].map(toCsvCell).join(",")),
  ];
  return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="rapport-presidence-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
