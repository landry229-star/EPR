import Link from "next/link";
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
        <QuickLink href={`/dashboard/secretariat/meetings?organizationId=${space.scopeId}`} title="Réunions" description="Préparer, modifier, convoquer et historiser les réunions." />
        <QuickLink href={`/dashboard/secretariat/minutes?organizationId=${space.scopeId}`} title="Procès-verbaux" description="Rédiger des versions, soumettre à validation et conserver l’historique." />
        <QuickLink href={`/dashboard/secretariat/decisions?organizationId=${space.scopeId}`} title="Registre des décisions" description="Affecter, suivre les échéances et documenter l’exécution." />
        <QuickLink href={`/dashboard/secretariat/requests?organizationId=${space.scopeId}`} title="Demandes administratives" description="Recevoir et traiter les demandes liées à l’organisation." />
        <QuickLink href={`/dashboard/secretariat/archives?organizationId=${space.scopeId}`} title="Documents et archives" description="Consulter les documents non financiers/non confidentiels autorisés." />
      </section>
      <p className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">Les procès-verbaux validés restent immuables. Les votes et pièces classées finance, RH ou discipline ne sont pas exposés dans cet espace.</p>
    </SecretariatPage>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="mt-3 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

function QuickLink({ href, title, description }: { href: string; title: string; description: string }) {
  return <Link href={href} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-green-700"><h2 className="font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p><span className="mt-4 inline-flex text-sm font-bold text-green-800">Ouvrir →</span></Link>;
}
