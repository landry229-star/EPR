import Link from "next/link";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatXofMinorAmount } from "@/modules/spaces/domain/financial-inspection";
import { VicePresidencyAccessState, VicePresidencyHeading, VicePresidencyNavigation } from "../navigation";

export const dynamic = "force-dynamic";

type Advance = {
  id: string;
  transaction_id: string | null;
  amount_minor: number | string;
  settled_amount_minor: number | string | null;
  beneficiary_name: string | null;
  due_at: string | null;
  status: string;
  created_at: string;
};

type Budget = {
  id: string;
  category: string;
  period_start: string;
  period_end: string;
  initial_amount_minor: number | string;
  committed_amount_minor: number | string;
  consumed_amount_minor: number | string;
  currency: string;
};

const advanceStatus: Record<string, string> = {
  demandee: "Demandée",
  autorisee: "Autorisée",
  remise: "Remise",
  liquidee: "Liquidée",
  regularisee: "Régularisée",
};

export default async function VicePresidencyAdvancesPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; status?: string }>;
}) {
  const params = await searchParams;
  const access = await getVicePresidencySpace(params.editionId);
  if (access.error || !access.space) return <VicePresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const allowedStatuses = Object.keys(advanceStatus);
  const status = allowedStatuses.includes(params.status ?? "") ? params.status : undefined;

  let advancesQuery = supabase.schema("finance").from("cash_advances")
    .select("id, transaction_id, amount_minor, settled_amount_minor, beneficiary_name, due_at, status, created_at")
    .eq("edition_id", space.scopeId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) advancesQuery = advancesQuery.eq("status", status);

  const [{ data: advanceRows, error: advancesError }, { data: budgetRows, error: budgetsError }] = await Promise.all([
    advancesQuery,
    supabase.schema("finance").from("edition_budget_snapshots")
      .select("id, category, period_start, period_end, initial_amount_minor, committed_amount_minor, consumed_amount_minor, currency")
      .eq("edition_id", space.scopeId)
      .order("period_start", { ascending: false })
      .limit(200),
  ]);
  const advances = (advanceRows ?? []) as Advance[];
  const budgets = (budgetRows ?? []) as Budget[];
  const hasError = Boolean(advancesError || budgetsError);
  const overdue = advances.filter((advance) => advance.due_at && new Date(advance.due_at) < new Date() && !["liquidee", "regularisee"].includes(advance.status));
  const currentBudget = budgets.reduce((total, budget) => total + BigInt(budget.initial_amount_minor), BigInt(0));
  const committed = budgets.reduce((total, budget) => total + BigInt(budget.committed_amount_minor), BigInt(0));
  const consumed = budgets.reduce((total, budget) => total + BigInt(budget.consumed_amount_minor), BigInt(0));
  const remainder = currentBudget - committed - consumed;
  const warning = params.status && !status ? "Le filtre de statut reçu n’est pas reconnu." : "";

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/space?role=VP&scope=edition&id=${encodeURIComponent(space.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Vice-présidence</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <VicePresidencyHeading
          eyebrow="VP-03 · Avances et budgets"
          title="Avances et consommation budgétaire"
          description={`Consultation en lecture seule pour ${space.scopeLabel}. Aucun paiement, autorisation, règlement ou clôture ne peut être effectué ici.`}
        />
        <VicePresidencyNavigation editionId={space.scopeId} activePath="/dashboard/vice-presidency/advances" />
        {warning && <p role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{warning}</p>}
        {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Les avances ou les budgets n’ont pas pu être chargés. Les totaux ne sont pas calculés à partir de données partielles.</p>}

        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <input type="hidden" name="editionId" value={space.scopeId} />
          <label className="grid gap-1 text-sm font-semibold">Statut de l’avance
            <select name="status" defaultValue={status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Tous</option>
              {Object.entries(advanceStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Filtrer</button>
        </form>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Avances visibles" value={hasError ? "—" : advances.length} detail="Jusqu’à 200 lignes récentes" />
          <Metric label="En retard" value={hasError ? "—" : overdue.length} detail="Selon les échéances renseignées" />
          <Metric label="Budget initial" value={hasError ? "—" : formatXofMinorAmount(currentBudget)} detail={`${budgets.length} ligne(s) active(s)`} />
          <Metric label="Reliquat indicatif" value={hasError ? "—" : formatXofMinorAmount(remainder)} detail={`Engagé ${formatXofMinorAmount(committed)} · consommé ${formatXofMinorAmount(consumed)}`} />
        </section>

        {remainder < BigInt(0) && !hasError && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Les montants engagés et consommés dépassent le budget initial enregistré. Vérification requise.</p>
        )}

        <section className="mt-8 grid gap-6 xl:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Avances de l’édition</p>
              <h2 className="mt-1 font-bold">Suivi des reliquats et échéances</h2>
            </div>
            {hasError ? <LoadError /> : advances.length ? (
              <ul className="divide-y divide-slate-100">
                {advances.map((advance) => {
                  const amount = BigInt(advance.amount_minor);
                  const settled = advance.settled_amount_minor === null ? null : BigInt(advance.settled_amount_minor);
                  const remaining = settled === null ? null : amount - settled;
                  const isOverdue = Boolean(advance.due_at && new Date(advance.due_at) < new Date() && !["liquidee", "regularisee"].includes(advance.status));
                  return (
                    <li key={advance.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-bold">{advance.beneficiary_name || "Bénéficiaire non renseigné"}</p>
                          <p className="mt-1 text-xs text-slate-500">Demandée le {new Date(advance.created_at).toLocaleDateString("fr-FR")}</p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{advanceStatus[advance.status] ?? advance.status}</span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                        <Detail label="Montant" value={formatXofMinorAmount(amount)} />
                        <Detail label="Reliquat connu" value={remaining === null ? "Non renseigné" : formatXofMinorAmount(remaining)} />
                        <Detail label="Échéance" value={advance.due_at ? new Date(advance.due_at).toLocaleDateString("fr-FR") : "Non renseignée"} />
                        <Detail label="Alerte" value={isOverdue ? "Échéance dépassée" : "—"} />
                      </dl>
                      {advance.transaction_id && (
                        <Link href={`/dashboard/vice-presidency/transactions/${advance.transaction_id}?editionId=${encodeURIComponent(space.scopeId)}`} className="mt-3 inline-flex text-sm font-bold text-green-800 hover:underline">
                          Consulter l’opération liée →
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState label="Aucune avance visible pour cette édition." />}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Lignes budgétaires</p>
              <h2 className="mt-1 font-bold">Budget initial, engagé et consommé</h2>
            </div>
            {hasError ? <LoadError /> : budgets.length ? (
              <ul className="divide-y divide-slate-100">
                {budgets.map((budget) => {
                  const initial = BigInt(budget.initial_amount_minor);
                  const spent = BigInt(budget.consumed_amount_minor);
                  const committedAmount = BigInt(budget.committed_amount_minor);
                  const available = initial - spent - committedAmount;
                  const percentage = initial === BigInt(0) ? 0 : Number(((spent + committedAmount) * BigInt(100)) / initial);
                  return (
                    <li key={budget.id} className="px-5 py-4">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-bold">{budget.category}</p>
                        <p className="text-xs text-slate-500">{new Date(`${budget.period_start}T00:00:00`).toLocaleDateString("fr-FR")} – {new Date(`${budget.period_end}T00:00:00`).toLocaleDateString("fr-FR")}</p>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                        <Detail label="Initial" value={formatXofMinorAmount(initial)} />
                        <Detail label="Engagé" value={formatXofMinorAmount(committedAmount)} />
                        <Detail label="Consommé" value={formatXofMinorAmount(spent)} />
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`Consommation du budget ${budget.category}`} aria-valuenow={Math.min(100, Math.max(0, percentage))} aria-valuemin={0} aria-valuemax={100}>
                        <div className={`h-full rounded-full ${percentage > 100 ? "bg-red-600" : "bg-green-700"}`} style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }} />
                      </div>
                      <p className={`mt-2 text-sm font-semibold ${available < BigInt(0) ? "text-red-700" : "text-slate-700"}`}>
                        {available < BigInt(0) ? "Dépassement" : "Reliquat"} : {formatXofMinorAmount(available)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState label="Aucune ligne budgétaire active n’est enregistrée pour cette édition." />}
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-3 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>;
}

function LoadError() {
  return <div role="alert" className="px-5 py-10 text-center"><p className="font-semibold">Données indisponibles</p><p className="mt-2 text-sm text-slate-500">Réessayez plus tard.</p></div>;
}

function EmptyState({ label }: { label: string }) {
  return <div className="px-5 py-10 text-center"><p className="font-semibold">{label}</p></div>;
}
