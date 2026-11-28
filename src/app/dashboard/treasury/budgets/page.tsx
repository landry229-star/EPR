import Link from "next/link";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TreasuryAccessState, TreasuryHeading, TreasuryPage, formatXof } from "../navigation";

export const dynamic = "force-dynamic";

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

export default async function TreasuryBudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string }>;
}) {
  const params = await searchParams;
  const access = await getTreasurySpace(params.editionId);
  if (access.error || !access.space) return <TreasuryAccessState error={Boolean(access.error)} />;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("edition_budget_snapshots")
    .select("id, category, period_start, period_end, initial_amount_minor, committed_amount_minor, consumed_amount_minor, currency")
    .eq("edition_id", access.space.scopeId).eq("status", "active")
    .order("period_start", { ascending: false }).limit(200);
  const budgets = (data ?? []) as Budget[];

  return (
    <TreasuryPage editionId={access.space.scopeId} activePath="/dashboard/treasury/budgets">
      <TreasuryHeading eyebrow="TG-06 · Budgets" title="Enveloppes budgétaires" description="Consulter le prévu, l’engagé, le consommé et le restant à partir des budgets actifs de l’édition. Les seuils restent à confirmer." />
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les lignes budgétaires n’ont pas pu être chargées.</p>}
      {!error && <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{budgets.length} ligne(s) budgétaire(s) active(s)</p>
        <Link href={`/dashboard/treasury/budgets/export?editionId=${encodeURIComponent(access.space.scopeId)}`} className="rounded-lg border border-green-800 px-4 py-2 text-sm font-bold text-green-800">Exporter en CSV</Link>
      </div>}
      <section className="mt-5 grid gap-4">
        {error ? <div className="rounded-2xl bg-white p-6 text-sm text-slate-600">Les lignes sont masquées pour éviter un export incomplet.</div> : budgets.length ? budgets.map((budget) => {
          const remaining = Number(budget.initial_amount_minor) - Number(budget.consumed_amount_minor);
          const percent = Number(budget.initial_amount_minor) > 0
            ? Math.min(100, Math.max(0, Number(budget.consumed_amount_minor) / Number(budget.initial_amount_minor) * 100))
            : 0;
          return (
            <article key={budget.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="font-bold">{budget.category}</h2><p className="mt-1 text-sm text-slate-500">{budget.period_start} – {budget.period_end}</p></div>
                <strong>{formatXof(remaining)} restant</strong>
              </div>
              <div className="mt-4 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-green-700" style={{ width: `${percent}%` }} /></div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-slate-500">Prévu</dt><dd className="font-bold">{formatXof(budget.initial_amount_minor)}</dd></div>
                <div><dt className="text-slate-500">Engagé</dt><dd className="font-bold">{formatXof(budget.committed_amount_minor)}</dd></div>
                <div><dt className="text-slate-500">Consommé</dt><dd className="font-bold">{formatXof(budget.consumed_amount_minor)}</dd></div>
              </dl>
              {remaining < 0 && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Dépassement constaté selon les chiffres disponibles ; aucune alerte de seuil automatique n’est activée.</p>}
            </article>
          );
        }) : !error ? <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucun budget actif n’est disponible pour cette édition.</div> : null}
      </section>
      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">La création ou la proposition de budget n’est pas activée : les budgets affichés sont des instantanés existants, sans saisie de montant ni seuil inventé.</p>
    </TreasuryPage>
  );
}
