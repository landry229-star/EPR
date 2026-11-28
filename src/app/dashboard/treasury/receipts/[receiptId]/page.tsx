import Link from "next/link";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import { TreasuryAccessState, formatXof } from "../../navigation";
import { TreasuryPrintButton } from "../../print-button";

export const dynamic = "force-dynamic";

export default async function TreasuryReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ receiptId: string }>;
  searchParams: Promise<{ editionId?: string }>;
}) {
  const [{ receiptId }, query] = await Promise.all([params, searchParams]);
  const access = await getTreasurySpace(query.editionId);
  if (access.error || !access.space || !isUuid(receiptId)) return <TreasuryAccessState error={Boolean(access.error)} />;
  const supabase = await createSupabaseServerClient();
  const { data: receipt, error: receiptError } = await supabase.schema("finance").from("receipts")
    .select("id, payment_id, edition_id, receipt_number, issued_at, cancelled_at")
    .eq("id", receiptId).eq("edition_id", access.space.scopeId).maybeSingle();
  if (receiptError || !receipt) return <main className="min-h-screen p-8 text-slate-900">Ce reçu n’est pas accessible ou n’a pas pu être chargé.</main>;
  const { data: payment, error: paymentError } = await supabase.schema("finance").from("payments")
    .select("id, registration_id, amount_minor, payment_method, payment_reference, received_at")
    .eq("id", receipt.payment_id).maybeSingle();
  if (paymentError || !payment) return <main className="min-h-screen p-8 text-slate-900">Le paiement lié au reçu n’a pas pu être vérifié.</main>;
  const { data: registration, error: registrationError } = payment.registration_id
    ? await supabase.schema("students").from("registrations").select("id, students(first_name,last_name,registration_number)").eq("id", payment.registration_id).maybeSingle()
    : { data: null, error: null };
  if (registrationError) return <main className="min-h-screen p-8 text-slate-900">Les informations de l’inscription n’ont pas pu être vérifiées.</main>;
  const student = registration && Array.isArray(registration.students) ? registration.students[0] : null;

  return (
    <main className="mx-auto max-w-3xl p-6 text-slate-900 sm:p-10 print:max-w-none print:p-0">
      <nav className="mb-8 flex justify-between print:hidden">
        <Link href={`/dashboard/treasury/payments?editionId=${encodeURIComponent(access.space.scopeId)}`} className="text-sm font-bold text-green-800">Retour au journal</Link>
        <TreasuryPrintButton />
      </nav>
      <article className="rounded-xl border border-slate-200 bg-white p-8 print:border-0">
        <p className="text-sm font-bold uppercase tracking-wide text-green-800">Ensemble – PROGRÈS – RÉUSSITE</p>
        <h1 className="mt-5 text-2xl font-bold">Reçu officiel de paiement</h1>
        <p className="mt-2 text-lg font-bold">{receipt.receipt_number}</p>
        <dl className="mt-8 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold">Édition</dt><dd>{access.space.scopeLabel}</dd></div>
          <div><dt className="font-semibold">Date d’émission</dt><dd>{new Date(receipt.issued_at).toLocaleString("fr-FR")}</dd></div>
          <div><dt className="font-semibold">Payeur / élève</dt><dd>{student ? `${student.first_name} ${student.last_name} · ${student.registration_number}` : `Inscription ${payment.registration_id?.slice(0, 8) ?? "non renseignée"}`}</dd></div>
          <div><dt className="font-semibold">Montant reçu</dt><dd className="text-lg font-bold">{formatXof(payment.amount_minor)}</dd></div>
          <div><dt className="font-semibold">Mode</dt><dd>{payment.payment_method ?? "Non renseigné"}</dd></div>
          <div><dt className="font-semibold">Référence</dt><dd>{payment.payment_reference ?? "—"}</dd></div>
          <div><dt className="font-semibold">Date de réception</dt><dd>{payment.received_at ? new Date(payment.received_at).toLocaleString("fr-FR") : "—"}</dd></div>
        </dl>
        {receipt.cancelled_at && <p className="mt-8 rounded-lg bg-red-50 p-4 font-bold text-red-800">Reçu annulé le {new Date(receipt.cancelled_at).toLocaleString("fr-FR")}</p>}
      </article>
    </main>
  );
}
