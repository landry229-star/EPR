import Link from "next/link";
import { getPresidencyHref, getPresidencySpace } from "@/lib/presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatXofMinorAmount } from "@/modules/spaces/domain/financial-inspection";
import {
  localDateEndExclusiveUtc,
  localDateStartUtc,
  parseDateOnly,
} from "@/modules/spaces/domain/presidency-utils";
import { PresidencyAccessState, PresidencyNavigation, PresidencyPageHeading } from "../navigation";

export const dynamic = "force-dynamic";

type Transaction = {
  id: string;
  transaction_reference: string;
  transaction_type: string;
  amount_minor: number | string;
  currency: string;
  status: string;
  created_at: string;
};
type ExpenseRequest = {
  id: string;
  motive: string;
  status: string;
  created_at: string;
  edition_id: string | null;
};
type Advance = {
  id: string;
  amount_minor: number | string;
  status: string;
  created_at: string;
  edition_id: string | null;
};
type Receipt = { id: string; receipt_number: string; issued_at: string; cancelled_at: string | null };

export default async function PresidencyReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const access = await getPresidencySpace(params.organizationId);
  if (access.error || !access.space) return <PresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const from = parseDateOnly(params.from);
  const to = parseDateOnly(params.to);
  const dateError = Boolean(
    (params.from && !from) ||
      (params.to && !to) ||
      (from && to && from > to),
  );
  const supabase = await createSupabaseServerClient();

  const { data: projectRows, error: projectsError } = await supabase.schema("projects").from("projects")
    .select("id")
    .eq("organization_id", space.scopeId)
    .is("deleted_at", null);
  const projectIds = (projectRows ?? []).map((project) => project.id);
  let editionIds: string[] = [];
  let editionsError = false;
  if (!projectsError && projectIds.length) {
    const result = await supabase.schema("projects").from("editions")
      .select("id")
      .in("project_id", projectIds)
      .is("deleted_at", null);
    editionsError = Boolean(result.error);
    editionIds = (result.data ?? []).map((edition) => edition.id);
  }

  let transactions: Transaction[] = [];
  let expenses: ExpenseRequest[] = [];
  let advances: Advance[] = [];
  let receipts: Receipt[] = [];
  let financeError = false;
  if (!projectsError && !editionsError && editionIds.length && !dateError) {
    let transactionQuery = supabase.schema("finance").from("financial_transactions")
      .select("id, transaction_reference, transaction_type, amount_minor, currency, status, created_at")
      .in("edition_id", editionIds)
      .order("created_at", { ascending: false })
      .limit(1000);
    let expenseQuery = supabase.schema("finance").from("expense_requests")
      .select("id, motive, status, created_at, edition_id")
      .in("edition_id", editionIds)
      .order("created_at", { ascending: false })
      .limit(500);
    let advanceQuery = supabase.schema("finance").from("cash_advances")
      .select("id, amount_minor, status, created_at, edition_id")
      .in("edition_id", editionIds)
      .order("created_at", { ascending: false })
      .limit(500);
    if (from) {
      transactionQuery = transactionQuery.gte("created_at", localDateStartUtc(from));
      expenseQuery = expenseQuery.gte("created_at", localDateStartUtc(from));
      advanceQuery = advanceQuery.gte("created_at", localDateStartUtc(from));
    }
    if (to) {
      transactionQuery = transactionQuery.lt("created_at", localDateEndExclusiveUtc(to));
      expenseQuery = expenseQuery.lt("created_at", localDateEndExclusiveUtc(to));
      advanceQuery = advanceQuery.lt("created_at", localDateEndExclusiveUtc(to));
    }
    const [transactionResult, expenseResult, advanceResult] = await Promise.all([
      transactionQuery,
      expenseQuery,
      advanceQuery,
    ]);
    financeError = Boolean(transactionResult.error || expenseResult.error || advanceResult.error);
    transactions = (transactionResult.data ?? []) as Transaction[];
    expenses = (expenseResult.data ?? []) as ExpenseRequest[];
    advances = (advanceResult.data ?? []) as Advance[];

    let receiptQuery = supabase.schema("finance").from("receipts")
      .select("id, receipt_number, issued_at, cancelled_at")
      .in("edition_id", editionIds)
      .order("issued_at", { ascending: false })
      .limit(1000);
    if (from) receiptQuery = receiptQuery.gte("issued_at", localDateStartUtc(from));
    if (to) receiptQuery = receiptQuery.lt("issued_at", localDateEndExclusiveUtc(to));
    const receiptResult = await receiptQuery;
    financeError ||= Boolean(receiptResult.error);
    receipts = (receiptResult.data ?? []) as Receipt[];
  }

  const hasError = Boolean(projectsError || editionsError || financeError);
  const totalsByType = new Map<string, bigint>();
  if (!hasError) {
    for (const transaction of transactions) {
      if (transaction.currency !== "XOF" || transaction.status === "annule") continue;
      totalsByType.set(
        transaction.transaction_type,
        (totalsByType.get(transaction.transaction_type) ?? BigInt(0)) + BigInt(transaction.amount_minor),
      );
    }
  }
  const query = new URLSearchParams({ organizationId: space.scopeId });
  if (from) query.set("from", from);
  if (to) query.set("to", to);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <PageTop organizationId={space.scopeId} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PresidencyPageHeading
          eyebrow="PRE-05 · Supervision financière"
          title="Rapports et supervision"
          description={`Lecture financière autorisée pour ${space.scopeLabel}. Les chiffres sont limités aux opérations visibles et ne constituent pas un budget.`}
        />
        <PresidencyNavigation organizationId={space.scopeId} activePath="/dashboard/presidency/reports" />
        {dateError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">La date de début doit précéder ou égaler la date de fin.</p>}
        {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Une ou plusieurs sources financières n’ont pas pu être chargées. Aucun indicateur partiel n’est affiché.</p>}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="organizationId" value={space.scopeId} />
            <label className="grid gap-1 text-sm font-semibold">Du
              <input type="date" name="from" defaultValue={from ?? undefined} className="rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Au
              <input type="date" name="to" defaultValue={to ?? undefined} className="rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Appliquer</button>
          </form>
          <a
            href={`/dashboard/presidency/reports/export?${query.toString()}`}
            aria-disabled={hasError || dateError}
            className={`rounded-lg px-4 py-2 text-sm font-bold ${hasError || dateError ? "pointer-events-none bg-slate-200 text-slate-500" : "bg-slate-900 text-white hover:bg-slate-700"}`}
          >
            Exporter les transactions CSV
          </a>
        </div>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["Recettes", "payment"],
            ["Dépenses", "expense"],
            ["Remboursements", "refund"],
            ["Avances", "advance"],
            ["Contributions", "contribution"],
          ].map(([label, type]) => (
            <MetricCard key={type} label={label} value={hasError ? "—" : formatXofMinorAmount(totalsByType.get(type) ?? BigInt(0))} />
          ))}
        </section>
        <p className="mt-3 text-xs text-slate-500">Indicateurs calculés sur un maximum de 1 000 transactions XOF par période. Les demandes et avances listées ci-dessous ne sont pas additionnées une seconde fois au journal comptable.</p>

        <section className="mt-6 grid gap-6 xl:grid-cols-3">
          <SummaryList
            title="Demandes de dépense"
            items={expenses.map((item) => ({ id: item.id, title: item.motive, status: item.status, date: item.created_at }))}
            label="demande(s)"
            error={hasError}
          />
          <SummaryList
            title="Avances de caisse"
            items={advances.map((item) => ({ id: item.id, title: formatXofMinorAmount(BigInt(item.amount_minor)), status: item.status, date: item.created_at }))}
            label="avance(s)"
            error={hasError}
          />
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold">Reçus émis</h2></div>
            {hasError ? <p className="p-5 text-sm text-slate-500">Indisponible.</p> : receipts.length ? (
              <ul className="divide-y divide-slate-100">
                {receipts.map((receipt) => (
                  <li key={receipt.id} className="px-5 py-3">
                    <p className="font-semibold">{receipt.receipt_number}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(receipt.issued_at).toLocaleString("fr-FR")}{receipt.cancelled_at ? " · annulé" : ""}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="p-5 text-sm text-slate-500">Aucun reçu visible pour la période.</p>}
          </section>
        </section>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-wide text-green-800">Journal de contrôle</p>
            <h2 className="mt-1 font-bold">Transactions récentes</h2>
          </div>
          {hasError ? <p className="p-5 text-sm text-red-700">Journal indisponible.</p> : transactions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Référence</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Montant</th><th className="px-5 py-3">État</th><th className="px-5 py-3">Dossier</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td className="px-5 py-3">{new Date(transaction.created_at).toLocaleString("fr-FR")}</td>
                      <td className="px-5 py-3 font-semibold">{transaction.transaction_reference}</td>
                      <td className="px-5 py-3">{transaction.transaction_type}</td>
                      <td className="px-5 py-3">{transaction.currency === "XOF" ? formatXofMinorAmount(BigInt(transaction.amount_minor)) : `${transaction.amount_minor} ${transaction.currency}`}</td>
                      <td className="px-5 py-3">{transaction.status}</td>
                      <td className="px-5 py-3"><Link href={`${getPresidencyHref("/dashboard/presidency/cases", space.scopeId)}&sourceType=financial_transaction&sourceId=${encodeURIComponent(transaction.id)}`} className="font-bold text-green-800 hover:underline">Examiner</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="p-5 text-sm text-slate-500">Aucune transaction visible pour la période sélectionnée.</p>}
        </section>
      </div>
    </main>
  );
}

function PageTop({ organizationId }: { organizationId: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href={`/dashboard/space?role=PRES&scope=organization&id=${encodeURIComponent(organizationId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Présidence</Link>
        <form action="/auth/signout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Déconnexion</button></form>
      </div>
    </header>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-3 text-xl font-bold">{value}</p></article>;
}

function SummaryList({
  title,
  items,
  label,
  error,
}: {
  title: string;
  items: { id: string; title: string; status: string; date: string }[];
  label: string;
  error: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-bold">{title}</h2>
        {!error && <p className="mt-1 text-xs text-slate-500">{items.length} {label} · 500 maximum</p>}
      </div>
      {error ? <p className="p-5 text-sm text-slate-500">Indisponible.</p> : items.length ? (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => <li key={item.id} className="px-5 py-3"><p className="line-clamp-2 text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.status} · {new Date(item.date).toLocaleDateString("fr-FR")}</p></li>)}
        </ul>
      ) : <p className="p-5 text-sm text-slate-500">Aucune donnée visible.</p>}
    </section>
  );
}
