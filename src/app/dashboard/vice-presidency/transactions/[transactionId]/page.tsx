import Link from "next/link";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatXofMinorAmount, type InspectionTransaction } from "@/modules/spaces/domain/financial-inspection";
import { InspectionForm } from "../../inspection-form";
import { VicePresidencyAccessState, VicePresidencyHeading, VicePresidencyNavigation } from "../../navigation";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ editionId?: string }>;
type TransactionPageProps = {
  params: Promise<{ transactionId: string }>;
  searchParams: SearchParams;
};

export default async function VicePresidencyTransactionPage({
  params,
  searchParams,
}: TransactionPageProps) {
  const [{ transactionId }, { editionId }] = await Promise.all([params, searchParams]);
  const access = await getVicePresidencySpace(editionId);
  if (access.error || !access.space) return <VicePresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;

  const supabase = await createSupabaseServerClient();
  const { data: transactionRow, error: transactionError } = await supabase.schema("finance")
    .from("financial_transactions")
    .select("id, transaction_reference, transaction_type, amount_minor, currency, status, created_at")
    .eq("id", transactionId)
    .eq("edition_id", space.scopeId)
    .maybeSingle();

  if (transactionError) return <DetailLoadError />;
  if (!transactionRow) return <VicePresidencyAccessState error={false} />;
  const transaction = transactionRow as InspectionTransaction;
  const [{ data: payments, error: paymentsError }, { data: expenseRows, error: expensesError }, { data: findings, error: findingsError }] = await Promise.all([
    supabase.schema("finance").from("payments")
      .select("id, amount_minor, status, created_at")
      .eq("transaction_id", transaction.id)
      .order("created_at", { ascending: false }),
    supabase.schema("finance").from("expenses")
      .select("request_id")
      .eq("transaction_id", transaction.id)
      .maybeSingle(),
    supabase.schema("finance").from("inspection_findings")
      .select("id, finding_type, description, status, created_at")
      .eq("transaction_id", transaction.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const paymentIds = (payments ?? []).map((payment) => payment.id);
  const receiptResult = paymentIds.length
    ? await supabase.schema("finance").from("receipts")
        .select("id, receipt_number, issued_at, cancelled_at, payment_id")
        .in("payment_id", paymentIds)
        .eq("edition_id", space.scopeId)
        .order("issued_at", { ascending: false })
    : { data: [], error: null };
  let expenseRequest = null;
  let expenseRequestError = null;
  let supportingDocument = null;
  let documentError = null;
  if (expenseRows?.request_id) {
    const requestResult = await supabase.schema("finance").from("expense_requests")
      .select("id, motive, status, supporting_document_id, created_at")
      .eq("id", expenseRows.request_id)
      .maybeSingle();
    expenseRequestError = requestResult.error;
    expenseRequest = requestResult.data;
    if (expenseRequest?.supporting_document_id) {
      const docResult = await supabase.schema("documents").from("documents")
        .select("id, name, status")
        .eq("id", expenseRequest.supporting_document_id)
        .maybeSingle();
      documentError = docResult.error;
      if (docResult.data) {
        const versionsResult = await supabase.schema("documents").from("document_versions")
          .select("id, version, mime_type, created_at")
          .eq("document_id", docResult.data.id)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        documentError ||= versionsResult.error;
        supportingDocument = versionsResult.data
          ? { ...docResult.data, ...versionsResult.data }
          : { ...docResult.data, version: null };
      }
    }
  }
  const hasRelatedError = Boolean(paymentsError || expensesError || findingsError || receiptResult.error || expenseRequestError || documentError);
  const title = transaction.transaction_type === "expense" ? "Détail d’une dépense" : "Détail de l’opération";

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/vice-presidency?editionId=${encodeURIComponent(space.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">
            ← Retour au tableau d’inspection
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <VicePresidencyHeading
          eyebrow="VP-02 · Détail recette ou dépense"
          title={title}
          description={`Édition : ${space.scopeLabel}. Les constats d’inspection ne modifient jamais l’écriture comptable.`}
        />
        <VicePresidencyNavigation editionId={space.scopeId} activePath="/dashboard/vice-presidency" />
        {hasRelatedError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Certains détails associés n’ont pas pu être chargés.</p>}

        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Opération financière</p>
                <h2 className="mt-2 text-xl font-bold">{transaction.transaction_reference}</h2>
              </div>
              <p className="text-xl font-bold">{formatXofMinorAmount(BigInt(transaction.amount_minor))}</p>
            </div>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <Detail label="Catégorie" value={transaction.transaction_type} />
              <Detail label="Statut" value={transaction.status} />
              <Detail label="Date" value={new Date(transaction.created_at).toLocaleString("fr-FR")} />
              <Detail label="Devise" value={transaction.currency} />
            </dl>

            {expenseRequest && (
              <section className="mt-7 border-t border-slate-100 pt-5">
                <h3 className="font-bold">Demande et justificatif</h3>
                <p className="mt-2 text-sm text-slate-600">{expenseRequest.motive}</p>
                <p className="mt-2 text-sm text-slate-500">État de la demande : {expenseRequest.status}</p>
                {supportingDocument ? (
                  <a
                    href={`/dashboard/vice-presidency/documents/${supportingDocument.id}?editionId=${encodeURIComponent(space.scopeId)}`}
                    className="mt-4 inline-flex rounded-lg border border-green-800 px-3 py-2 text-sm font-bold text-green-800 hover:bg-green-50"
                  >
                    Ouvrir {supportingDocument.name} (version {supportingDocument.version ?? "indisponible"})
                  </a>
                ) : expenseRequest.supporting_document_id ? (
                  <p className="mt-3 text-sm text-amber-800">La pièce n’est pas accessible ou aucune version n’est disponible.</p>
                ) : (
                  <p className="mt-3 text-sm text-amber-800">Aucun justificatif n’est associé à cette demande.</p>
                )}
              </section>
            )}

            <section className="mt-7 border-t border-slate-100 pt-5">
              <h3 className="font-bold">Paiements et reçus associés</h3>
              {(payments ?? []).length ? (
                <ul className="mt-3 divide-y divide-slate-100">
                  {(payments ?? []).map((payment) => (
                    <li key={payment.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                      <span>{formatXofMinorAmount(BigInt(payment.amount_minor))} · {payment.status}</span>
                      <span className="text-slate-500">{new Date(payment.created_at).toLocaleString("fr-FR")}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-slate-500">Aucun paiement associé visible.</p>}
              {(receiptResult.data ?? []).map((receipt) => (
                <p key={receipt.id} className="mt-2 text-sm text-slate-600">
                  Reçu {receipt.receipt_number} · {receipt.cancelled_at ? "annulé" : "émis"}
                </p>
              ))}
            </section>

            {!!findings?.length && (
              <section className="mt-7 border-t border-slate-100 pt-5">
                <h3 className="font-bold">Constats déjà enregistrés</h3>
                <ul className="mt-3 space-y-3">
                  {findings.map((finding) => (
                    <li key={finding.id} className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-bold uppercase text-green-800">{finding.finding_type} · {finding.status}</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm">{finding.description}</p>
                      <p className="mt-2 text-xs text-slate-500">{new Date(finding.created_at).toLocaleString("fr-FR")}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Signaler une anomalie</h2>
              <p className="mt-2 text-sm text-slate-600">Le signalement est journalisé séparément et ne change pas la transaction.</p>
              <div className="mt-4">
                <InspectionForm editionId={space.scopeId} transactionId={transaction.id} findingType="anomaly" label="Description du constat" />
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Demander une explication</h2>
              <p className="mt-2 text-sm text-slate-600">La demande est adressée à l’auteur enregistré de l’opération.</p>
              <div className="mt-4">
                <InspectionForm editionId={space.scopeId} transactionId={transaction.id} findingType="explanation" label="Question ou motif" />
              </div>
            </section>
          </aside>
        </section>
      </div>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>;
}

function DetailLoadError() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 text-slate-950">
      <p role="alert" className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        L’opération n’a pas pu être chargée. Réessayez plus tard.
      </p>
    </main>
  );
}
