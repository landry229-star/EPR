import { randomUUID } from "node:crypto";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TreasuryAccessState, TreasuryHeading, TreasuryPage, formatXof } from "../navigation";
import { getTreasuryEvidence, TreasuryEvidenceSection } from "../evidence";

export const dynamic = "force-dynamic";

type ExpenseRequest = {
  id: string;
  motive: string;
  beneficiary_name: string | null;
  requested_amount_minor: number | string | null;
  approved_amount_minor: number | string | null;
  status: string;
  president_approved_at: string | null;
  president_approval_reference: string | null;
  secretary_approved_at: string | null;
  secretary_approval_reference: string | null;
  created_at: string;
};

export default async function TreasuryExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getTreasurySpace(params.editionId);
  if (access.error || !access.space) return <TreasuryAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("expense_requests")
    .select("id, motive, beneficiary_name, requested_amount_minor, approved_amount_minor, status, president_approved_at, president_approval_reference, secretary_approved_at, secretary_approval_reference, created_at")
    .eq("edition_id", space.scopeId).order("created_at", { ascending: false }).limit(200);
  const requests = (data ?? []) as ExpenseRequest[];
  const { grouped: evidenceByRequest, error: evidenceError } = await getTreasuryEvidence(
    space.scopeId,
    "expense",
    requests.map((request) => request.id),
  );
  const errorMessages: Record<string, string> = {
    invalid: "Le justificatif de l’exécution est obligatoire.",
    forbidden: "Cette demande n’est pas accessible dans l’édition active.",
    evidence_forbidden: "Vous ne pouvez pas ajouter de pièce à cette édition.",
    file_invalid: "Le fichier est invalide ou dépasse la taille maximale de 10 Mo.",
    conflict: "La demande a déjà été exécutée ou la clé a été utilisée.",
    expense: "La dépense n’a pas été exécutée. Vérifiez le montant exact et les deux accords écrits.",
    document: "Les métadonnées du justificatif n’ont pas pu être enregistrées.",
    upload: "Le fichier n’a pas pu être téléversé. Vérifiez le format puis réessayez.",
    version: "Le fichier a été téléversé mais sa version n’a pas pu être enregistrée. Réessayez.",
    cleanup: "Le fichier n’a pas été enregistré et son nettoyage est à vérifier.",
  };

  return (
    <TreasuryPage editionId={space.scopeId} activePath="/dashboard/treasury/expenses">
      <TreasuryHeading eyebrow="TG-04 · Exécution des dépenses" title="Dépenses autorisées" description="Exécuter uniquement les demandes portant les accords écrits distincts du Président et du Secrétaire général. Le montant payé doit correspondre au montant approuvé." />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessages[params.error] ?? "L’opération a échoué."}</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">{params.saved === "evidence" ? "Le justificatif a été téléversé et rattaché à l’opération." : "La dépense a été exécutée et auditée."}</p>}
      {(error || evidenceError) && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les demandes ou leurs justificatifs n’ont pas pu être chargés intégralement.</p>}
      <section className="mt-6 space-y-4">
        {!error && requests.length ? requests.map((request) => {
          const authorized = request.status === "approuvee" &&
            Boolean(request.president_approved_at && request.president_approval_reference?.trim() &&
              request.secretary_approved_at && request.secretary_approval_reference?.trim() &&
              request.approved_amount_minor);
          return (
            <article key={request.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="font-bold">{request.motive}</h2><p className="mt-1 text-sm text-slate-600">Bénéficiaire : {request.beneficiary_name ?? "Non renseigné"}</p></div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{request.status}</span>
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <p>Demandé : {formatXof(request.requested_amount_minor)}</p>
                <p>Autorisé : {formatXof(request.approved_amount_minor)}</p>
                <p>Accord Président : {request.president_approval_reference ?? "Manquant"}{request.president_approved_at ? ` · ${new Date(request.president_approved_at).toLocaleDateString("fr-FR")}` : ""}</p>
                <p>Accord Secrétaire général : {request.secretary_approval_reference ?? "Manquant"}{request.secretary_approved_at ? ` · ${new Date(request.secretary_approved_at).toLocaleDateString("fr-FR")}` : ""}</p>
              </div>
              <TreasuryEvidenceSection
                editionId={space.scopeId}
                entityType="expense"
                entityId={request.id}
                items={evidenceByRequest.get(request.id) ?? []}
                allowUpload
              />
              {authorized && (
                <form action="/dashboard/treasury/actions" method="post" className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <input type="hidden" name="editionId" value={space.scopeId} /><input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="amountMinor" value={request.approved_amount_minor ?? ""} /><input type="hidden" name="intent" value="expense-execute" />
                  <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                  <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Référence de preuve / justificatif d’exécution
                    <textarea required minLength={3} maxLength={1000} name="evidence" className="rounded-lg border border-slate-300 px-3 py-2" placeholder="Référence de virement, reçu du bénéficiaire ou note de pièce justificative" />
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs sm:col-span-2"><input required type="checkbox" /> Je confirme les deux accords écrits et le montant autorisé.</label>
                  <button className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Exécuter le montant autorisé</button>
                </form>
              )}
            </article>
          );
        }) : !error ? <EmptyState label="Aucune demande de dépense enregistrée dans cette édition." /> : null}
      </section>
    </TreasuryPage>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
