import { randomUUID } from "node:crypto";
import Link from "next/link";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TreasuryAccessState, TreasuryHeading, TreasuryPage, formatXof } from "../navigation";

export const dynamic = "force-dynamic";

type Registration = {
  id: string;
  students: { first_name: string; last_name: string; registration_number: string }[];
};
type Payment = {
  id: string;
  transaction_id: string;
  registration_id: string | null;
  amount_minor: number | string;
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  received_at: string | null;
  created_at: string;
};
type Receipt = { id: string; payment_id: string; receipt_number: string; issued_at: string; cancelled_at: string | null };

export default async function TreasuryPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getTreasurySpace(params.editionId);
  if (access.error || !access.space) return <TreasuryAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const [registrationResult, transactionResult] = await Promise.all([
    supabase.schema("students").from("registrations")
      .select("id, students(first_name,last_name,registration_number)")
      .eq("edition_id", space.scopeId).eq("status", "inscrit").is("deleted_at", null)
      .order("created_at", { ascending: false }).limit(300),
    supabase.schema("finance").from("financial_transactions")
      .select("id").eq("edition_id", space.scopeId).eq("transaction_type", "payment")
      .order("created_at", { ascending: false }).limit(300),
  ]);
  const transactionIds = (transactionResult.data ?? []).map((item) => item.id);
  const paymentResult = transactionIds.length
    ? await supabase.schema("finance").from("payments")
        .select("id, transaction_id, registration_id, amount_minor, status, payment_method, payment_reference, received_at, created_at")
        .in("transaction_id", transactionIds).order("created_at", { ascending: false }).limit(300)
    : { data: [], error: null };
  const payments = (paymentResult.data ?? []) as Payment[];
  const paymentIds = payments.map((payment) => payment.id);
  const receiptResult = paymentIds.length
    ? await supabase.schema("finance").from("receipts")
        .select("id, payment_id, receipt_number, issued_at, cancelled_at").in("payment_id", paymentIds)
    : { data: [], error: null };
  const receipts = (receiptResult.data ?? []) as Receipt[];
  const receiptsByPayment = new Map(receipts.map((receipt) => [receipt.payment_id, receipt]));
  const hasError = Boolean(registrationResult.error || transactionResult.error || paymentResult.error || receiptResult.error);
  const registrations = (registrationResult.data ?? []) as Registration[];
  const errorMessages: Record<string, string> = {
    access: "Le rôle Trésorier général n’est pas actif pour cette édition.",
    invalid: "Vérifiez l’inscription, le montant, la méthode et la date du paiement.",
    forbidden: "Cette opération n’est pas autorisée dans l’édition active.",
    duplicate: "La clé de paiement a déjà servi pour une autre opération.",
    conflict: "Le paiement a déjà été rapproché ou le reçu existe déjà.",
    payment: "Le paiement n’a pas pu être enregistré.",
    reconcile: "Le rapprochement n’a pas abouti.",
  };

  return (
    <TreasuryPage editionId={space.scopeId} activePath="/dashboard/treasury/payments">
      <TreasuryHeading eyebrow="TG-02 · TG-03" title="Paiements et reçus" description={`Saisir les paiements reçus, les rapprocher et réimprimer les reçus de ${space.scopeLabel}. Un reçu officiel n’est émis qu’au rapprochement.`} />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessages[params.error] ?? "L’opération a échoué."}</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">L’opération financière a été enregistrée.</p>}
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les données financières n’ont pas pu être chargées intégralement.</p>}
      <form action="/dashboard/treasury/actions" method="post" className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <input type="hidden" name="editionId" value={space.scopeId} />
        <input type="hidden" name="intent" value="payment-record" />
        <input type="hidden" name="idempotencyKey" value={randomUUID()} />
        <h2 className="font-bold sm:col-span-2">Enregistrer un paiement reçu</h2>
        <label className="grid gap-1 text-sm font-semibold">Inscription active
          <select required name="registrationId" defaultValue="" className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="" disabled>Choisir une inscription</option>
            {registrations.map((registration) => <option key={registration.id} value={registration.id}>{registration.students[0] ? `${registration.students[0].last_name}, ${registration.students[0].first_name} · ${registration.students[0].registration_number}` : registration.id.slice(0, 8)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Montant reçu (FCFA)
          <input required name="amountMinor" type="number" min="1" step="1" inputMode="numeric" className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Mode
          <select required name="paymentMethod" className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="especes">Espèces</option><option value="mobile_money">Mobile money</option><option value="virement">Virement</option><option value="cheque">Chèque</option><option value="autre">Autre</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Référence de transaction (facultative)
          <input maxLength={120} name="paymentReference" className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Date de réception
          <input required type="datetime-local" name="receivedAt" className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <p className="self-end rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Le paiement restera en attente de rapprochement ; aucun reçu officiel n’est créé à cette étape.</p>
        <button disabled={hasError || registrations.length === 0} className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Enregistrer le paiement</button>
      </form>

      <section className="mt-7 space-y-3">
        <h2 className="text-lg font-bold">Journal des recettes</h2>
        {hasError ? <EmptyState label="Le journal est masqué car le chargement est incomplet." /> : payments.length ? payments.map((payment) => {
          const receipt = receiptsByPayment.get(payment.id);
          const registration = registrations.find((row) => row.id === payment.registration_id);
          return (
            <article key={payment.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="font-bold">{formatXof(payment.amount_minor)}</h3><p className="mt-1 text-sm text-slate-600">{registration?.students[0] ? `${registration.students[0].last_name}, ${registration.students[0].first_name}` : `Inscription ${payment.registration_id?.slice(0, 8) ?? "indisponible"}`}</p></div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{payment.status}</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">{payment.payment_method ?? "Mode non renseigné"} · {payment.payment_reference ?? "Sans référence"} · {new Date(payment.received_at ?? payment.created_at).toLocaleString("fr-FR")}</p>
              {receipt ? <Link className="mt-4 inline-block rounded-lg border border-green-800 px-3 py-2 text-sm font-bold text-green-800" href={`/dashboard/treasury/receipts/${receipt.id}?editionId=${encodeURIComponent(space.scopeId)}`}>Réimprimer {receipt.receipt_number}</Link> : payment.status === "en_attente_rapprochement" ? (
                <form action="/dashboard/treasury/actions" method="post" className="mt-4">
                  <input type="hidden" name="editionId" value={space.scopeId} /><input type="hidden" name="paymentId" value={payment.id} />
                  <input type="hidden" name="intent" value="payment-reconcile" /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
                  <label className="mr-3 inline-flex items-center gap-2 text-xs"><input required type="checkbox" /> Je confirme le rapprochement et l’émission du reçu officiel.</label>
                  <button className="mt-2 rounded-lg bg-green-800 px-3 py-2 text-sm font-bold text-white">Rapprocher et émettre le reçu</button>
                </form>
              ) : null}
            </article>
          );
        }) : <EmptyState label="Aucun paiement dans cette édition." />}
      </section>
    </TreasuryPage>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
