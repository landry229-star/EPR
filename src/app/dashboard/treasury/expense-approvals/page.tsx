import { randomUUID } from "node:crypto";
import Link from "next/link";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import { TreasuryHeading, formatXof } from "../navigation";

export const dynamic = "force-dynamic";

type ExpenseApproval = {
  id: string;
  motive: string;
  requested_amount_minor: number | string | null;
  approved_amount_minor: number | string | null;
  status: string;
  supporting_document_id: string | null;
  president_approved_at: string | null;
  president_approval_reference: string | null;
  president_approved_amount_minor: number | string | null;
  secretary_approved_at: string | null;
  secretary_approval_reference: string | null;
  secretary_approved_amount_minor: number | string | null;
};
type DocumentVersion = { id: string; document_id: string; version: number };

export default async function ExpenseApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const editionId = params.editionId ?? "";
  const roles = await getAvailableSpaces();
  const roleSpace = roles.spaces.find((space) =>
    ["PRES", "SG"].includes(space.roleCode) && space.scopeType === "edition" && space.scopeId === editionId,
  );
  if (roles.error || !isUuid(editionId) || !roleSpace) {
    return <main className="min-h-screen bg-slate-100 p-8"><section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6"><h1 className="text-xl font-bold">Accès réservé aux approbateurs</h1><p className="mt-2 text-sm text-amber-900">Une attribution active de Présidence ou de Secrétariat général pour cette édition est nécessaire.</p><Link className="mt-4 inline-block font-bold text-green-800" href="/dashboard">Revenir au tableau de bord</Link></section></main>;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("expense_requests")
    .select("id, motive, requested_amount_minor, approved_amount_minor, status, supporting_document_id, president_approved_at, president_approval_reference, president_approved_amount_minor, secretary_approved_at, secretary_approval_reference, secretary_approved_amount_minor")
    .eq("edition_id", editionId).in("status", ["soumise", "attente_accords"]).order("created_at", { ascending: false }).limit(200);
  const requests = (data ?? []) as ExpenseApproval[];
  const documentIds = [...new Set(requests.map((request) => request.supporting_document_id).filter((id): id is string => Boolean(id)))];
  const { data: documentRows, error: documentsError } = documentIds.length
    ? await supabase.schema("documents").from("document_versions").select("id, document_id, version")
        .in("document_id", documentIds).order("version", { ascending: false }).limit(500)
    : { data: [], error: null };
  const versions = (documentRows ?? []) as DocumentVersion[];
  const latestVersion = new Map<string, DocumentVersion>();
  for (const version of versions) if (!latestVersion.has(version.document_id)) latestVersion.set(version.document_id, version);
  const role = roleSpace.roleCode;
  const approvalRecorded = (request: ExpenseApproval) => role === "PRES" ? Boolean(request.president_approved_at) : Boolean(request.secretary_approved_at);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white px-4 py-4"><Link href={`/dashboard/space?role=${role}&scope=edition&id=${editionId}`} className="text-sm font-bold text-green-800">← Espace {roleSpace.roleLabel}</Link></header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <TreasuryHeading eyebrow="Approbations financières" title="Accords écrits sur les dépenses" description="Le Président et le Secrétaire général enregistrent chacun leur accord séparément. Les deux montants approuvés doivent être identiques avant que la Trésorerie puisse exécuter." />
        {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{params.error === "forbidden" ? "Cette action n’est pas autorisée." : params.error === "conflict" ? "Un accord existe déjà ou la clé a été utilisée." : "L’accord n’a pas été enregistré. Vérifiez le montant et la référence."}</p>}
        {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">L’accord écrit a été enregistré.</p>}
        {(error || documentsError) && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les demandes ou leurs pièces n’ont pas pu être chargées intégralement.</p>}
        <section className="mt-6 space-y-4">
          {!error && !documentsError && requests.length ? requests.map((request) => {
            const canApprove = !approvalRecorded(request) && Boolean(request.supporting_document_id && latestVersion.has(request.supporting_document_id) && request.requested_amount_minor);
            const otherApprovalAmount = role === "PRES" ? request.secretary_approved_amount_minor : request.president_approved_amount_minor;
            const suggestedAmount = otherApprovalAmount ?? request.approved_amount_minor ?? request.requested_amount_minor ?? "";
            return (
              <article key={request.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">{request.motive}</h2><p className="mt-1 text-sm text-slate-600">Montant demandé : {formatXof(request.requested_amount_minor)}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{request.status}</span></div>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <p>Accord Président : {request.president_approval_reference ?? "En attente"}</p>
                  <p>Accord Secrétaire général : {request.secretary_approval_reference ?? "En attente"}</p>
                  {request.president_approved_amount_minor !== null && <p>Montant confirmé par la Présidence : {formatXof(request.president_approved_amount_minor)}</p>}
                  {request.secretary_approved_amount_minor !== null && <p>Montant confirmé par le Secrétariat général : {formatXof(request.secretary_approved_amount_minor)}</p>}
                  <p className="sm:col-span-2">Pièce liée : {request.supporting_document_id
                    ? latestVersion.has(request.supporting_document_id)
                      ? <Link className="font-bold text-green-800 underline" href={`/dashboard/treasury/expense-documents/${latestVersion.get(request.supporting_document_id)?.id}?editionId=${encodeURIComponent(editionId)}`}>Consulter la dernière version</Link>
                      : "Aucune version de fichier accessible"
                    : "Aucune pièce jointe — accord désactivé"}</p>
                  {request.approved_amount_minor !== null && <p className="font-semibold">Montant autorisé : {formatXof(request.approved_amount_minor)}</p>}
                </div>
                {canApprove && <form action="/dashboard/treasury/actions" method="post" className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <input type="hidden" name="editionId" value={editionId} /><input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="role" value={role} /><input type="hidden" name="intent" value="expense-approve" />
                  <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                  <label className="grid gap-1 text-sm font-semibold">Montant autorisé (FCFA)
                    <input required type="number" name="amountMinor" min="1" max={request.requested_amount_minor ?? undefined} defaultValue={suggestedAmount} className="rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">Référence de l’accord écrit
                    <input required minLength={2} maxLength={120} name="reference" className="rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs sm:col-span-2"><input required type="checkbox" /> Je confirme mon accord écrit au montant indiqué.</label>
                  <button className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Enregistrer mon accord</button>
                </form>}
              </article>
            );
          }) : !error && !documentsError ? <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucune demande en attente d’accord.</div> : null}
        </section>
      </div>
    </main>
  );
}
