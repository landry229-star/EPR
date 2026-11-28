import Link from "next/link";
import { getVicePresidencySpace } from "@/lib/vice-presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InspectionForm } from "../inspection-form";
import { VicePresidencyAccessState, VicePresidencyHeading, VicePresidencyNavigation } from "../navigation";

export const dynamic = "force-dynamic";

type Finding = {
  id: string;
  transaction_id: string;
  finding_type: string;
  description: string;
  status: string;
  created_at: string;
};

type FindingEvent = {
  id: string;
  finding_id: string;
  action: string;
  message: string;
  new_status: string;
  created_at: string;
};

const findingStatus: Record<string, string> = {
  open: "Ouvert",
  explanation_requested: "Explication demandée",
  responded: "Réponse reçue",
  closed: "Clos",
};

const eventLabels: Record<string, string> = {
  created: "Constat créé",
  request_explanation: "Explication demandée / relance",
  respond: "Réponse",
  close: "Constat conclu",
  reopen: "Constat rouvert",
};

export default async function VicePresidencyHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; status?: string }>;
}) {
  const params = await searchParams;
  const access = await getVicePresidencySpace(params.editionId);
  if (access.error || !access.space) return <VicePresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const statusOptions = Object.keys(findingStatus);
  const status = statusOptions.includes(params.status ?? "") ? params.status : undefined;
  const supabase = await createSupabaseServerClient();
  let findingsQuery = supabase.schema("finance").from("inspection_findings")
    .select("id, transaction_id, finding_type, description, status, created_at")
    .eq("edition_id", space.scopeId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) findingsQuery = findingsQuery.eq("status", status);
  const { data: findingRows, error: findingsError } = await findingsQuery;
  const findings = (findingRows ?? []) as Finding[];
  const { data: eventRows, error: eventsError } = findings.length
    ? await supabase.schema("finance").from("inspection_finding_events")
        .select("id, finding_id, action, message, new_status, created_at")
        .in("finding_id", findings.map((finding) => finding.id))
        .order("created_at", { ascending: true })
        .limit(1000)
    : { data: [], error: null };
  const events = (eventRows ?? []) as FindingEvent[];
  const hasError = Boolean(findingsError || eventsError);
  const eventsByFinding = new Map<string, FindingEvent[]>();
  for (const event of events) {
    eventsByFinding.set(event.finding_id, [...(eventsByFinding.get(event.finding_id) ?? []), event]);
  }
  const query = new URLSearchParams({ editionId: space.scopeId });
  if (status) query.set("status", status);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/space?role=VP&scope=edition&id=${encodeURIComponent(space.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Vice-présidence</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <VicePresidencyHeading
          eyebrow="VP-04 · Historique inspection"
          title="Constats, explications et réponses"
          description={`Suivi auditable pour ${space.scopeLabel}. Les actions d’inspection restent séparées des écritures comptables.`}
        />
        <VicePresidencyNavigation editionId={space.scopeId} activePath="/dashboard/vice-presidency/history" />
        {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">L’historique n’a pas pu être chargé intégralement.</p>}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="editionId" value={space.scopeId} />
            <label className="grid gap-1 text-sm font-semibold">État
              <select name="status" defaultValue={status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Tous</option>
                {Object.entries(findingStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Filtrer</button>
          </form>
          <a href={`/dashboard/vice-presidency/history/export?${query.toString()}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Exporter l’historique CSV
          </a>
        </div>

        <section className="mt-6 grid gap-5">
          {hasError ? <LoadError /> : findings.length ? findings.map((finding) => (
            <article key={finding.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-green-800">{finding.finding_type === "anomaly" ? "Anomalie" : "Demande d’explication"}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{finding.description}</p>
                  <p className="mt-2 text-xs text-slate-500">Créé le {new Date(finding.created_at).toLocaleString("fr-FR")}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{findingStatus[finding.status] ?? finding.status}</span>
              </div>
              <Link href={`/dashboard/vice-presidency/transactions/${finding.transaction_id}?editionId=${encodeURIComponent(space.scopeId)}`} className="mt-4 inline-flex text-sm font-bold text-green-800 hover:underline">
                Voir l’opération →
              </Link>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <h2 className="text-sm font-bold">Fil de suivi</h2>
                {eventsByFinding.get(finding.id)?.length ? (
                  <ol className="mt-3 space-y-3">
                    {eventsByFinding.get(finding.id)?.map((event) => (
                      <li key={event.id} className="border-l-2 border-green-200 pl-3">
                        <p className="text-xs font-bold text-slate-700">{eventLabels[event.action] ?? event.action} · {findingStatus[event.new_status] ?? event.new_status}</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm">{event.message}</p>
                        <p className="mt-1 text-xs text-slate-500">{new Date(event.created_at).toLocaleString("fr-FR")}</p>
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-2 text-sm text-slate-500">Aucun événement visible.</p>}
              </div>

              {finding.status === "explanation_requested" && (
                <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                  Une réponse est attendue du responsable de l’opération. La Vice-présidence peut relancer ci-dessous.
                </p>
              )}
              {finding.status === "responded" && (
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                  <InspectionForm
                    editionId={space.scopeId}
                    transactionId={finding.transaction_id}
                    findingId={finding.id}
                    action="close"
                    label="Conclure le constat"
                  />
                </div>
              )}
              {finding.status === "closed" && (
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                  <InspectionForm
                    editionId={space.scopeId}
                    transactionId={finding.transaction_id}
                    findingId={finding.id}
                    action="reopen"
                    label="Motif de réouverture"
                  />
                </div>
              )}
              {["open", "explanation_requested"].includes(finding.status) && (
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                  <InspectionForm
                    editionId={space.scopeId}
                    transactionId={finding.transaction_id}
                    findingId={finding.id}
                    action="request_explanation"
                    label="Relancer pour obtenir une explication"
                  />
                </div>
              )}
            </article>
          )) : <EmptyState label="Aucun constat ne correspond au filtre sélectionné." />}
        </section>
      </div>
    </main>
  );
}

function LoadError() {
  return <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">Les événements associés n’ont pas été affichés pour éviter un historique incomplet. Réessayez plus tard.</div>;
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center"><p className="font-semibold">{label}</p></div>;
}
