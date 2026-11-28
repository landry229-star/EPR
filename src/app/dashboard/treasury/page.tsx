import Link from "next/link";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TreasuryAccessState, TreasuryHeading, TreasuryPage, formatXof } from "./navigation";

export const dynamic = "force-dynamic";

export default async function TreasuryDashboard({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string }>;
}) {
  const params = await searchParams;
  const access = await getTreasurySpace(params.editionId);
  if (access.error || !access.space) return <TreasuryAccessState error={Boolean(access.error)} />;
  const supabase = await createSupabaseServerClient();
  const [transactions, advances, budgets, closures] = await Promise.all([
    supabase.schema("finance").from("financial_transactions")
      .select("id, transaction_type, amount_minor, status")
      .eq("edition_id", access.space.scopeId).order("created_at", { ascending: false }).limit(200),
    supabase.schema("finance").from("cash_advances")
      .select("id, status").eq("edition_id", access.space.scopeId).limit(200),
    supabase.schema("finance").from("edition_budget_snapshots")
      .select("id, initial_amount_minor, consumed_amount_minor")
      .eq("edition_id", access.space.scopeId).eq("status", "active").limit(200),
    supabase.schema("finance").from("period_closures")
      .select("id, status, period_start, period_end")
      .eq("edition_id", access.space.scopeId).order("period_start", { ascending: false }).limit(20),
  ]);
  const loadError = Boolean(transactions.error || advances.error || budgets.error || closures.error);
  const tx = transactions.data ?? [];
  const typeTotal = (type: string) => tx.filter((row) =>
    row.transaction_type === type && (type === "payment" || type === "contribution"
      ? row.status === "rapproche" : row.status === "executed"),
  )
    .reduce((total, row) => total + Number(row.amount_minor), 0);
  const pendingPayments = tx.filter((row) => row.transaction_type === "payment" && row.status === "provisoire").length;
  const approvedAdvances = (advances.data ?? []).filter((row) => row.status === "autorisee").length;

  return (
    <TreasuryPage editionId={access.space.scopeId} activePath="/dashboard/treasury">
      <TreasuryHeading eyebrow="TG-01 · Pilotage" title="Tableau de bord trésorerie" description={`Vue des opérations et files d’attente · ${access.space.scopeLabel}. Les totaux reflètent les transactions visibles, ils ne remplacent pas une clôture.`} />
      {loadError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Certaines données financières n’ont pas pu être chargées ; les indicateurs sont masqués pour éviter une vue partielle.</p>}
      {!loadError && <>
      <p className="mt-4 text-xs text-slate-500">Indicateurs calculés sur un maximum de 200 opérations récentes.</p>
      <section className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Recettes rapprochées" amount={formatXof(typeTotal("payment") + typeTotal("contribution"))} />
        <Metric label="Dépenses exécutées" amount={formatXof(typeTotal("expense"))} />
        <Metric label="Paiements à rapprocher" amount={String(pendingPayments)} />
        <Metric label="Avances autorisées à verser" amount={String(approvedAdvances)} />
      </section>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold">Budgets actifs</h2>
          {(budgets.data ?? []).length ? <ul className="mt-3 space-y-3">{(budgets.data ?? []).slice(0, 5).map((budget) => <li key={budget.id} className="flex justify-between gap-3 text-sm"><span>Consommé</span><strong>{formatXof(budget.consumed_amount_minor)} / {formatXof(budget.initial_amount_minor)}</strong></li>)}</ul> : <p className="mt-3 text-sm text-slate-600">Aucun budget actif renseigné pour cette édition.</p>}
          <Link className="mt-4 inline-block text-sm font-bold text-green-800" href={`/dashboard/treasury/budgets?editionId=${access.space.scopeId}`}>Consulter les budgets →</Link>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold">Dernières clôtures</h2>
          {(closures.data ?? []).length ? <ul className="mt-3 space-y-3">{(closures.data ?? []).slice(0, 5).map((closure) => <li key={closure.id} className="flex justify-between gap-3 text-sm"><span>{closure.period_start} – {closure.period_end}</span><strong>{closure.status}</strong></li>)}</ul> : <p className="mt-3 text-sm text-slate-600">Aucune clôture préparée.</p>}
          <Link className="mt-4 inline-block text-sm font-bold text-green-800" href={`/dashboard/treasury/closures?editionId=${access.space.scopeId}`}>Ouvrir les clôtures →</Link>
        </article>
      </section>
      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Les remboursements et le verrouillage comptable restent désactivés tant que leurs règles ne sont pas confirmées. La clôture est un dossier de rapprochement transmis selon le circuit TG → SG → VP → Présidence.
      </div>
      </>}
    </TreasuryPage>
  );
}

function Metric({ label, amount }: { label: string; amount: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-600">{label}</p><p className="mt-2 text-xl font-bold">{amount}</p></article>;
}
