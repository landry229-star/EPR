import { randomUUID } from "node:crypto";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TreasuryAccessState, TreasuryHeading, TreasuryPage, formatXof } from "../navigation";
import { getTreasuryEvidence, TreasuryEvidenceSection } from "../evidence";

export const dynamic = "force-dynamic";

type Advance = {
  id: string;
  beneficiary_name: string | null;
  amount_minor: number | string;
  settled_amount_minor: number | string | null;
  status: string;
  due_at: string | null;
  liquidated_at: string | null;
  created_at: string;
  transaction_id: string | null;
};
type Settlement = {
  advance_id: string;
  returned_minor: number | string;
  evidence: string;
  return_transaction_id: string | null;
};

export default async function TreasuryAdvancesPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getTreasurySpace(params.editionId);
  if (access.error || !access.space) return <TreasuryAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("cash_advances")
    .select("id, beneficiary_name, amount_minor, settled_amount_minor, status, due_at, liquidated_at, created_at, transaction_id")
    .eq("edition_id", space.scopeId).order("created_at", { ascending: false }).limit(200);
  const advances = (data ?? []) as Advance[];
  const { data: settlementRows, error: settlementsError } = advances.length
    ? await supabase.schema("finance").from("advance_settlements")
        .select("advance_id, returned_minor, evidence, return_transaction_id")
        .in("advance_id", advances.map((advance) => advance.id))
    : { data: [], error: null };
  const settlements = (settlementRows ?? []) as Settlement[];
  const settlementsByAdvance = new Map(settlements.map((settlement) => [settlement.advance_id, settlement]));
  const { grouped: evidenceByAdvance, error: evidenceError } = await getTreasuryEvidence(
    space.scopeId,
    "advance",
    advances.map((advance) => advance.id),
  );
  const uploadErrors: Record<string, string> = {
    file_invalid: "Le fichier est invalide ou dépasse la taille maximale de 10 Mo.",
    evidence_forbidden: "Vous ne pouvez pas ajouter de pièce à cette édition.",
    document: "Les métadonnées du justificatif n’ont pas pu être enregistrées.",
    upload: "Le fichier n’a pas pu être téléversé. Vérifiez le format puis réessayez.",
    version: "Le fichier a été téléversé mais sa version n’a pas pu être enregistrée. Réessayez.",
    cleanup: "Le fichier n’a pas été enregistré et son nettoyage est à vérifier.",
  };

  return (
    <TreasuryPage editionId={space.scopeId} activePath="/dashboard/treasury/advances">
      <TreasuryHeading eyebrow="TG-05 · Avances et remboursements" title="Avances et reliquats" description="Suivre les avances autorisées, leur versement, les dépenses justifiées et le retour du reliquat." />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{uploadErrors[params.error] ?? (params.error === "forbidden" ? "Cette avance n’est pas autorisée dans l’édition active." : "Le versement de l’avance n’a pas abouti.")}</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">{params.saved === "evidence" ? "Le justificatif a été téléversé et rattaché à l’opération." : "L’opération sur l’avance a été enregistrée."}</p>}
      {(error || settlementsError || evidenceError) && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les avances, leurs liquidations ou leurs justificatifs n’ont pas pu être chargés intégralement.</p>}
      <section className="mt-6 space-y-4">
        {!error && !settlementsError && advances.length ? advances.map((advance) => {
          const settlement = settlementsByAdvance.get(advance.id);
          return (
          <article key={advance.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-bold">{advance.beneficiary_name ?? "Bénéficiaire non renseigné"}</h2><p className="mt-1 text-sm text-slate-600">Avance : {formatXof(advance.amount_minor)}</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{advance.status}</span>
            </div>
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <p>Échéance : {advance.due_at ? new Date(advance.due_at).toLocaleDateString("fr-FR") : "Non définie"}</p>
              <p>Dépenses justifiées : {formatXof(advance.settled_amount_minor)}</p>
              <p>Reliquat calculable : {advance.settled_amount_minor === null ? "En attente de liquidation" : formatXof(Math.max(0, Number(advance.amount_minor) - Number(advance.settled_amount_minor)))}</p>
              {settlement && <p>Reliquat retourné : {formatXof(settlement.returned_minor)}</p>}
              {advance.liquidated_at && <p>Liquidée le {new Date(advance.liquidated_at).toLocaleDateString("fr-FR")}</p>}
            </div>
            {settlement && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">Justificatif de liquidation : {settlement.evidence}{settlement.return_transaction_id && <span className="block text-xs text-slate-500">Le retour est enregistré comme transaction distincte.</span>}</p>}
            <TreasuryEvidenceSection
              editionId={space.scopeId}
              entityType="advance"
              entityId={advance.id}
              items={evidenceByAdvance.get(advance.id) ?? []}
              allowUpload
            />
            {advance.status === "autorisee" && !advance.transaction_id && (
              <form action="/dashboard/treasury/actions" method="post" className="mt-4 border-t border-slate-100 pt-4">
                <input type="hidden" name="editionId" value={space.scopeId} /><input type="hidden" name="advanceId" value={advance.id} />
                <input type="hidden" name="intent" value="advance-disburse" /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
                <label className="mb-3 inline-flex items-center gap-2 text-xs"><input required type="checkbox" /> Je confirme le versement du montant autorisé au bénéficiaire.</label>
                <button className="block rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Verser l’avance autorisée</button>
              </form>
            )}
            {advance.status === "remise" && <form action="/dashboard/treasury/actions" method="post" className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <input type="hidden" name="editionId" value={space.scopeId} /><input type="hidden" name="advanceId" value={advance.id} />
              <input type="hidden" name="intent" value="advance-settle" /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
              <p className="text-sm font-bold sm:col-span-2">Rapprocher le montant total de l’avance ({formatXof(advance.amount_minor)})</p>
              <label className="grid gap-1 text-sm font-semibold">Dépenses justifiées (FCFA)<input required type="number" min="0" step="1" name="expensesMinor" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-semibold">Reliquat retourné (FCFA)<input required type="number" min="0" step="1" name="returnedMinor" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Références des justificatifs et retour
                <textarea required minLength={3} maxLength={2000} name="evidence" className="rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="inline-flex items-center gap-2 text-xs sm:col-span-2"><input required type="checkbox" /> Je confirme que dépenses justifiées + reliquat retourné égalent le montant avancé.</label>
              <button className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Liquider et régulariser</button>
            </form>}
          </article>
          );
        }) : !error && !settlementsError ? <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucune avance dans cette édition.</div> : null}
      </section>
      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">Le reliquat retourné est enregistré comme une transaction financière distincte. Les références textuelles et les pièces téléversées sont conservées dans l’historique.</p>
    </TreasuryPage>
  );
}
