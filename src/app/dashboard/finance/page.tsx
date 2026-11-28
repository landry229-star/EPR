import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const errorMessages: Record<string, string> = {
  invalid: "Choisissez un dossier inscrit et saisissez un montant valide.",
  forbidden: "Votre rôle ne permet pas cette opération dans cette édition.",
  duplicate: "Ce paiement existe déjà ou la clé de soumission a déjà été utilisée.",
  server: "Le paiement n’a pas pu être enregistré. Réessayez.",
};

const paymentStatusLabels: Record<string, string> = {
  saisi: "Saisi",
  en_attente_rapprochement: "En attente de rapprochement",
  rapproche: "Rapproché",
  annule: "Annulé",
};

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; recorded?: string }>;
}) {
  const { error, recorded } = await searchParams;
  let editions: Array<{ id: string; name: string; reference: string }> = [];
  let registrations: Array<{
    id: string;
    edition_id: string;
    student_id: string;
    students: { first_name: string; last_name: string; registration_number: string }[];
  }> = [];
  let payments: Array<{ id: string; registration_id: string | null; amount_minor: number; status: string; created_at: string }> = [];
  let loadError = false;
  let canRecordPayment = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) {
      loadError = true;
    } else if (!userData.user) {
      redirect("/login");
    } else {
      const { data: profile, error: profileError } = await supabase
        .schema("identity")
        .from("profiles")
        .select("id")
        .eq("auth_user_id", userData.user.id)
        .maybeSingle();

      if (profileError) loadError = true;

      if (profile) {
        const today = new Date().toISOString().slice(0, 10);
        const { data: roles, error: rolesError } = await supabase
          .schema("identity")
          .from("user_roles")
          .select("role_code, scope_id")
          .eq("profile_id", profile.id)
          .in("role_code", ["ORG", "TG", "VP"])
          .eq("scope_type", "edition")
          .is("deleted_at", null)
          .lte("valid_from", today)
          .or(`valid_until.is.null,valid_until.gte.${today}`);

        if (rolesError) loadError = true;

        const roleRows = roles ?? [];
        const editionIds = [...new Set(roleRows.map((role) => role.scope_id))];
        const recordEditionIds = [...new Set(
          roleRows
            .filter((role) => role.role_code === "ORG" || role.role_code === "TG")
            .map((role) => role.scope_id),
        )];
        canRecordPayment = recordEditionIds.length > 0;

        if (editionIds.length) {
          const { data: editionRows, error: editionError } = await supabase
            .schema("projects")
            .from("editions")
            .select("id, name, reference")
            .in("id", editionIds)
            .is("deleted_at", null)
            .order("created_at", { ascending: false });

          if (editionError) loadError = true;
          else editions = editionRows ?? [];
        }

        if (recordEditionIds.length) {
          const { data: registrationRows, error: registrationError } = await supabase
            .schema("students")
            .from("registrations")
            .select("id, edition_id, student_id, students(first_name, last_name, registration_number)")
            .in("edition_id", recordEditionIds)
            .eq("status", "inscrit")
            .is("deleted_at", null)
            .order("created_at", { ascending: false });

          if (registrationError) loadError = true;
          else registrations = registrationRows ?? [];
        }
      }

      const { data: paymentRows, error: paymentsError } = await supabase
        .schema("finance")
        .from("payments")
        .select("id, registration_id, amount_minor, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50);

      if (paymentsError) loadError = true;
      else payments = paymentRows ?? [];
    }
  } catch {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800">← Tableau de bord</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-rose-700">Suivi financier</p>
          <h1 className="mt-2 text-3xl font-bold">Paiements</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Un paiement saisi reste provisoire. Seul le Trésorier peut le rapprocher et émettre ensuite un reçu officiel.
          </p>
        </section>

        {recorded && (
          <p role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Paiement enregistré en attente de rapprochement. Aucun reçu officiel n’a été émis.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMessages[error] ?? errorMessages.server}
          </p>
        )}
        {loadError && (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Certaines données ou permissions financières n’ont pas pu être chargées. Rechargez la page ou contactez l’administrateur.
          </p>
        )}

        {canRecordPayment && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-rose-700">Saisie provisoire</p>
            <h2 className="mt-2 text-xl font-bold">Enregistrer un paiement</h2>
            {editions.length > 0 && registrations.length > 0 && !loadError ? (
              <form action="/dashboard/finance/payments/create" method="post" className="mt-5 grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                <label className="sm:col-span-2">
                  <span className="mb-2 block text-sm font-semibold">Inscription active</span>
                  <select name="registrationId" required defaultValue="" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                    <option value="" disabled>Choisir une inscription</option>
                    {registrations.map((registration) => (
                      <option key={registration.id} value={registration.id}>
                        {registration.students[0]
                          ? `${registration.students[0].last_name}, ${registration.students[0].first_name} — ${registration.students[0].registration_number}`
                          : `Inscription ${registration.id.slice(0, 8)}`}
                        {" · "}
                        {editions.find((edition) => edition.id === registration.edition_id)?.name ?? "Édition"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mb-2 block text-sm font-semibold">Montant (FCFA)</span>
                  <input name="amountXof" type="number" min="1" step="1" required inputMode="numeric" className="h-11 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-rose-700 focus:ring-4 focus:ring-rose-700/10" />
                </label>
                <p className="self-end rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                  Saisie provisoire uniquement ; le rapprochement et le reçu officiel sont séparés.
                </p>
                <button type="submit" className="h-11 rounded-xl bg-rose-800 px-5 text-sm font-bold text-white hover:bg-rose-900 sm:col-span-2 sm:justify-self-end">
                  Enregistrer sans émettre de reçu
                </button>
              </form>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                {loadError
                  ? "Le formulaire reste désactivé tant que les données et permissions n’ont pas été vérifiées."
                  : editions.length === 0
                    ? "Aucune édition relevant de votre rôle financier actif."
                    : "Aucune inscription active n’est disponible pour un paiement."}
              </p>
            )}
          </section>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold">Paiements visibles</h2>
          </div>
          {payments.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-semibold">{loadError ? "Les paiements n’ont pas pu être chargés" : "Aucun paiement visible"}</p>
              <p className="mt-2 text-sm text-slate-500">Les paiements sont visibles selon le rôle et le périmètre financier.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((payment) => (
                <article key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-bold">{new Intl.NumberFormat("fr-FR").format(payment.amount_minor)} FCFA</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(payment.created_at).toLocaleString("fr-FR")}</p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{paymentStatusLabels[payment.status] ?? payment.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
