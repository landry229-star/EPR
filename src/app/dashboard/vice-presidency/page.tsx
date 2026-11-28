import Link from "next/link";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatXofMinorAmount, getInspectionMetrics, type InspectionPayment, type InspectionTransaction } from "@/modules/spaces/domain/financial-inspection";
import { localDateEndExclusiveUtc, localDateStartUtc, parseDateOnly } from "@/modules/spaces/domain/presidency-utils";
import { VicePresidencyAccessState, VicePresidencyHeading, VicePresidencyNavigation } from "./navigation";

export const dynamic = "force-dynamic";

const transactionLabels: Record<string, string> = {
  payment: "Recette",
  expense: "Dépense",
  refund: "Remboursement",
  advance: "Avance",
  advance_return: "Retour de reliquat",
  contribution: "Contribution",
};

const statusLabels: Record<string, string> = {
  provisoire: "Provisoire",
  rapproche: "Rapproché",
  annule: "Annulé",
  executed: "Exécuté",
  archive: "Archivé",
};

type SearchParams = Promise<{
  editionId?: string;
  from?: string;
  to?: string;
  type?: string;
  status?: string;
}>;

export default async function VicePresidencyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const access = await getVicePresidencySpace(params.editionId);
  if (access.error || !access.space) return <VicePresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;

  const from = parseDateOnly(params.from);
  const to = parseDateOnly(params.to);
  const dateError = Boolean((params.from && !from) || (params.to && !to) || (from && to && from > to));
  const selectedTypes = ["payment", "expense", "refund", "advance", "advance_return", "contribution"];
  const selectedStatuses = ["provisoire", "rapproche", "annule", "executed", "archive"];
  const type = selectedTypes.includes(params.type ?? "") ? params.type : undefined;
  const status = selectedStatuses.includes(params.status ?? "") ? params.status : undefined;
  const supabase = await createSupabaseServerClient();

  let transactionQuery = supabase.schema("finance").from("financial_transactions")
    .select("id, transaction_reference, transaction_type, amount_minor, currency, status, created_at")
    .eq("edition_id", space.scopeId)
    .eq("currency", "XOF")
    .order("created_at", { ascending: false })
    .range(0, 100);
  if (type) transactionQuery = transactionQuery.eq("transaction_type", type);
  if (status) transactionQuery = transactionQuery.eq("status", status);
  if (from) transactionQuery = transactionQuery.gte("created_at", localDateStartUtc(from));
  if (to) transactionQuery = transactionQuery.lt("created_at", localDateEndExclusiveUtc(to));

  const [{ data: transactionRows, error: transactionsError }, { data: findingRows, error: findingsError }] = await Promise.all([
    transactionQuery,
    supabase.schema("finance").from("inspection_findings")
      .select("id, status, finding_type")
      .eq("edition_id", space.scopeId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const transactions = (transactionRows ?? []) as InspectionTransaction[];
  const visibleTransactions = transactions.slice(0, 100);
  let payments: InspectionPayment[] = [];
  let paymentsError = null;
  if (!transactionsError && visibleTransactions.length) {
    const result = await supabase.schema("finance").from("payments")
      .select("id, transaction_id, amount_minor, status, created_at")
      .in("transaction_id", visibleTransactions.map((transaction) => transaction.id))
      .order("created_at", { ascending: false })
      .limit(100);
    paymentsError = result.error;
    payments = (result.data ?? []) as InspectionPayment[];
  }

  const hasError = Boolean(transactionsError || findingsError || paymentsError);
  const metrics = getInspectionMetrics(visibleTransactions, payments, transactions.length > 100);
  const findings = findingRows ?? [];
  const openFindings = findings.filter((finding) => finding.status !== "closed").length;
  const query = new URLSearchParams({ editionId: space.scopeId });
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  if (type) query.set("type", type);
  if (status) query.set("status", status);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/space?role=VP&scope=edition&id=${encodeURIComponent(space.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">
            ← Espace Vice-présidence
          </Link>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Déconnexion</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <VicePresidencyHeading
          eyebrow="VP-01 · Tableau de bord inspection"
          title="Contrôle et inspection financière"
          description={`Édition : ${space.scopeLabel}. Consultation et signalements séparés des opérations comptables.`}
        />
        <VicePresidencyNavigation editionId={space.scopeId} activePath="/dashboard/vice-presidency" />

        {dateError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">La période sélectionnée est invalide.</p>}
        {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Une ou plusieurs sources n’ont pas pu être chargées. Aucun indicateur partiel n’est affiché.</p>}

        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <input type="hidden" name="editionId" value={space.scopeId} />
          <label className="grid gap-1 text-sm font-semibold">Du
            <input type="date" name="from" defaultValue={from ?? undefined} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Au
            <input type="date" name="to" defaultValue={to ?? undefined} className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Type
            <select name="type" defaultValue={type ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Tous</option>
              {Object.entries(transactionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Statut
            <select name="status" defaultValue={status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Tous</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Filtrer</button>
          <a href={`/dashboard/vice-presidency/reports/export?${query.toString()}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Exporter CSV
          </a>
        </form>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Opérations visibles" value={hasError ? "—" : metrics.transactionCount} detail={metrics.hasMoreTransactions ? "Au moins 101 · 100 affichées" : "Jusqu’aux 100 plus récentes"} />
          <Metric label="Recettes visibles" value={hasError ? "—" : formatXofMinorAmount(metrics.totalReceivedMinor)} detail="Hors transactions annulées" />
          <Metric label="Paiements" value={hasError ? "—" : metrics.paymentCount} detail="Associés aux opérations affichées" />
          <Metric label="Constats ouverts" value={hasError ? "—" : openFindings} detail="Historique accessible dans l’onglet dédié" />
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">VP-02 · Détail recette ou dépense</p>
            <h2 className="mt-1 font-bold">Opérations de l’édition</h2>
          </div>
          {hasError ? <LoadError /> : visibleTransactions.length ? (
            <ul className="divide-y divide-slate-100">
              {visibleTransactions.map((transaction) => (
                <li key={transaction.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-bold">{transactionLabels[transaction.transaction_type] ?? transaction.transaction_type} · {formatXofMinorAmount(BigInt(transaction.amount_minor))}</p>
                    <p className="mt-1 text-xs text-slate-500">{transaction.transaction_reference} · {new Date(transaction.created_at).toLocaleString("fr-FR")}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{statusLabels[transaction.status] ?? transaction.status}</span>
                    <Link href={`/dashboard/vice-presidency/transactions/${transaction.id}?editionId=${encodeURIComponent(space.scopeId)}`} className="rounded-lg bg-green-800 px-3 py-2 text-sm font-bold text-white hover:bg-green-900">
                      Consulter
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState label="Aucune opération ne correspond aux filtres." />}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-3 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

function LoadError() {
  return <div role="alert" className="px-5 py-10 text-center"><p className="font-semibold">Données indisponibles</p><p className="mt-2 text-sm text-slate-500">Réessayez plus tard ou contactez l’administrateur.</p></div>;
}

function EmptyState({ label }: { label: string }) {
  return <div className="px-5 py-10 text-center"><p className="font-semibold">{label}</p></div>;
}
