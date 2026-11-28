import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "./navigation";

export const dynamic = "force-dynamic";

export default async function SecretariatDashboard({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const { organizationId } = await searchParams;
  const access = await getSecretariatSpace(organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const [meetingsResult, requestsResult] = await Promise.all([
    supabase.schema("governance").from("meetings")
      .select("id, title, status, held_at")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("held_at", { ascending: true, nullsFirst: false })
      .limit(100),
    supabase.schema("communication").from("parent_requests")
      .select("id, subject, status, category, created_at")
      .eq("organization_id", space.scopeId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const meetings = meetingsResult.data ?? [];
  const requests = requestsResult.data ?? [];
  const meetingIds = meetings.map((meeting) => meeting.id);
  const [{ data: minutes, error: minutesError }, { data: decisions, error: decisionsError }] = meetingIds.length
    ? await Promise.all([
        supabase.schema("governance").from("minutes")
          .select("id, meeting_id, status")
          .in("meeting_id", meetingIds)
          .is("deleted_at", null)
          .limit(100),
        supabase.schema("governance").from("decisions")
          .select("id, title, status, execution_status, due_at")
          .in("meeting_id", meetingIds)
          .is("deleted_at", null)
          .order("due_at", { ascending: true, nullsFirst: false })
          .limit(100),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  const hasError = Boolean(meetingsResult.error || minutesError || decisionsError || requestsResult.error);
  const organizationMinutes = minutes ?? [];
  const organizationDecisions = decisions ?? [];
  const urgent = organizationDecisions.filter((decision) => decision.due_at && new Date(decision.due_at) < new Date() && decision.execution_status !== "executee");

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat">
      <SecretariatHeading
        eyebrow="SG-01 · Tableau de bord"
        title="Secrétariat général"
        description={`Réunions, procès-verbaux, décisions et demandes pour ${space.scopeLabel}.`}
      />
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Certaines données n’ont pas pu être chargées. Les indicateurs partiels sont masqués.</p>}

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Réunions à venir" value={hasError ? "—" : meetings.filter((meeting) => meeting.status === "preparee" || meeting.status === "convoquee").length} detail="Dans le périmètre de l’organisation" />
        <Metric label="PV à suivre" value={hasError ? "—" : organizationMinutes.filter((minute) => ["brouillon", "soumis"].includes(minute.status)).length} detail="Brouillons et validations attendues" />
        <Metric label="Décisions en retard" value={hasError ? "—" : urgent.length} detail="Échéance dépassée, non exécutées" />
        <Metric label="Demandes reçues" value={hasError ? "—" : requests.filter((request) => ["recu", "complement_demande"].includes(request.status)).length} detail="À prendre en charge ou compléter" />
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-2">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Activité récente</p>
            <h2 className="mt-1 font-bold">Réunions</h2>
          </div>
          {hasError ? (
            <p className="p-5 text-sm text-slate-600">Les réunions n’ont pas pu être chargées.</p>
          ) : meetings.length ? (
            <ul className="divide-y divide-slate-100">
              {meetings.slice(0, 5).map((meeting) => (
                <li key={meeting.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{meeting.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {meeting.held_at ? new Date(meeting.held_at).toLocaleString("fr-FR") : "Date à définir"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {meeting.status.replaceAll("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-slate-600">Aucune réunion enregistrée.</p>
          )}
        </article>
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Demandes</p>
            <h2 className="mt-1 font-bold">Dernières demandes reçues</h2>
          </div>
          {hasError ? (
            <p className="p-5 text-sm text-slate-600">Les demandes n’ont pas pu être chargées.</p>
          ) : requests.length ? (
            <ul className="divide-y divide-slate-100">
              {requests.slice(0, 5).map((request) => (
                <li key={request.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{request.subject}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(request.created_at).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {request.status.replaceAll("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-slate-600">Aucune demande reçue.</p>
          )}
        </article>
      </section>
      <p className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">Les procès-verbaux validés restent immuables. Les votes et pièces classées finance, RH ou discipline ne sont pas exposés dans cet espace.</p>
    </SecretariatPage>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-3 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}
