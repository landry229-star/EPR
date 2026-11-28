import { randomUUID } from "node:crypto";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "../navigation";

export const dynamic = "force-dynamic";

type Meeting = { id: string; title: string };
type Decision = {
  id: string;
  meeting_id: string;
  reference: string | null;
  decision_type: string;
  title: string;
  status: string;
  assigned_to: string | null;
  due_at: string | null;
  execution_status: string;
  execution_evidence: string | null;
};
type DecisionEvent = { id: string; decision_id: string; action: string; message: string; new_status: string; created_at: string };
type Profile = { id: string; display_name: string };

const executionStatus: Record<string, string> = {
  a_suivre: "À suivre",
  en_cours: "En cours",
  executee: "Exécutée",
  archivee: "Archivée",
};

const decisionStatus: Record<string, string> = {
  proposee: "Proposée",
  en_deliberation: "En délibération",
  adoptee: "Adoptée",
  rejetee: "Rejetée",
  archivee: "Archivée",
};

export default async function SecretariatDecisionsPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; error?: string; saved?: string; status?: string }>;
}) {
  const params = await searchParams;
  const access = await getSecretariatSpace(params.organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const { data: meetingRows, error: meetingsError } = await supabase.schema("governance").from("meetings")
    .select("id, title")
    .eq("organization_id", space.scopeId)
    .is("deleted_at", null)
    .limit(200);
  const meetings = (meetingRows ?? []) as Meeting[];
  const meetingIds = meetings.map((meeting) => meeting.id);
  let decisions: Decision[] = [];
  let decisionsError = false;
  if (!meetingsError && meetingIds.length) {
    let query = supabase.schema("governance").from("decisions")
      .select("id, meeting_id, reference, decision_type, title, status, assigned_to, due_at, execution_status, execution_evidence")
      .in("meeting_id", meetingIds)
      .is("deleted_at", null)
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(200);
    if (params.status && ["a_suivre", "en_cours", "executee", "archivee"].includes(params.status)) {
      query = query.eq("execution_status", params.status);
    }
    const result = await query;
    decisionsError = Boolean(result.error);
    decisions = (result.data ?? []) as Decision[];
  }
  const [profilesResult, minutesResult] = await Promise.all([
    supabase.schema("identity").from("profiles")
      .select("id, display_name")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("display_name")
      .limit(200),
    meetingIds.length
      ? supabase.schema("governance").from("minutes")
          .select("id, meeting_id, status")
          .in("meeting_id", meetingIds)
          .in("status", ["soumis", "valide", "archive"])
          .is("deleted_at", null)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const profiles = (profilesResult.data ?? []) as Profile[];
  const minuteByMeeting = new Map((minutesResult.data ?? []).map((minute) => [minute.meeting_id, minute.status]));
  const decisionIds = decisions.map((decision) => decision.id);
  const { data: eventRows, error: eventsError } = decisionIds.length
    ? await supabase.schema("governance").from("decision_events")
        .select("id, decision_id, action, message, new_status, created_at")
        .in("decision_id", decisionIds)
        .order("created_at", { ascending: false })
        .limit(1000)
    : { data: [], error: null };
  const events = (eventRows ?? []) as DecisionEvent[];
  const eventByDecision = new Map<string, DecisionEvent[]>();
  for (const event of events) eventByDecision.set(event.decision_id, [...(eventByDecision.get(event.decision_id) ?? []), event]);
  const meetingById = new Map(meetings.map((meeting) => [meeting.id, meeting.title]));
  const hasError = Boolean(meetingsError || decisionsError || profilesResult.error || minutesResult.error || eventsError);

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat/decisions">
      <SecretariatHeading eyebrow="SG-04 · Registre des décisions" title="Décisions et suivi d’exécution" description={`Les décisions sont créées depuis un procès-verbal soumis et l’exécution est historisée.`} />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">L’action sur la décision a échoué ({params.error}).</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">La décision a été mise à jour.</p>}
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Le registre n’a pas pu être chargé intégralement.</p>}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold">Créer une décision depuis un procès-verbal</h2>
        <form action="/dashboard/secretariat/actions" method="post" className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="organizationId" value={space.scopeId} />
          <input type="hidden" name="intent" value="decision-create" />
          <input type="hidden" name="idempotencyKey" value={randomUUID()} />
          <label className="grid gap-1 text-sm font-semibold">Procès-verbal source
            <select required name="meetingId" className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Choisir une réunion</option>
              {meetings.filter((meeting) => minuteByMeeting.has(meeting.id)).map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.title}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Type
            <input required name="type" maxLength={60} defaultValue="bureau" className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Intitulé
            <input required minLength={3} maxLength={500} name="title" className="rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <button disabled={!meetings.some((meeting) => minuteByMeeting.has(meeting.id))} className="justify-self-start rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Créer la décision</button>
        </form>
        {!meetings.some((meeting) => minuteByMeeting.has(meeting.id)) && <p className="mt-3 text-sm text-slate-500">Soumettez d’abord un procès-verbal pour proposer une décision.</p>}
      </section>

      <form method="get" className="mt-6 flex items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <input type="hidden" name="organizationId" value={space.scopeId} />
        <label className="grid gap-1 text-sm font-semibold">État d’exécution
          <select name="status" defaultValue={params.status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Tous</option>{Object.entries(executionStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">Filtrer</button>
      </form>

      <section className="mt-6 grid gap-4">
        {hasError ? <EmptyState label="Les lignes sont masquées pour éviter des données partielles." /> : decisions.length ? decisions.map((decision) => (
          <article key={decision.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase text-green-800">{decision.reference ?? "Décision"} · {meetingById.get(decision.meeting_id) ?? "Réunion"}</p><h2 className="mt-1 font-bold">{decision.title}</h2><p className="mt-1 text-sm text-slate-500">{decisionStatus[decision.status] ?? decision.status} · {executionStatus[decision.execution_status] ?? decision.execution_status}</p></div>
              {decision.due_at && <p className="text-sm font-semibold">Échéance : {new Date(decision.due_at).toLocaleDateString("fr-FR")}</p>}
            </div>
            <p className="mt-3 text-sm text-slate-600">Responsable : {profiles.find((profile) => profile.id === decision.assigned_to)?.display_name ?? "Non attribué"}</p>
            {decision.execution_evidence && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-green-50 p-3 text-sm text-green-950">Preuve : {decision.execution_evidence}</p>}
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-bold text-green-800">Affecter ou suivre l’exécution</summary>
              <div className="mt-3 grid gap-3">
                {decision.status === "adoptee" && decision.execution_status === "a_suivre" && (
                  <MutationForm organizationId={space.scopeId} decision={decision} intent="decision-assign" profiles={profiles} />
                )}
                {decision.status === "adoptee" && decision.execution_status === "a_suivre" && <MutationForm organizationId={space.scopeId} decision={decision} intent="decision-start" />}
                {decision.status === "adoptee" && ["a_suivre", "en_cours"].includes(decision.execution_status) && <MutationForm organizationId={space.scopeId} decision={decision} intent="decision-execute" />}
                {decision.execution_status === "executee" && (
                  <div className="flex flex-wrap gap-3">
                    <MutationForm organizationId={space.scopeId} decision={decision} intent="decision-reopen" />
                    <MutationForm organizationId={space.scopeId} decision={decision} intent="decision-archive" />
                  </div>
                )}
              </div>
            </details>
            {eventByDecision.get(decision.id)?.length ? (
              <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-slate-600">Historique des actions</summary><ol className="mt-3 space-y-2">{eventByDecision.get(decision.id)?.map((event) => <li key={event.id} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-bold">{event.action} · {executionStatus[event.new_status] ?? event.new_status}</p><p className="mt-1 text-sm">{event.message}</p><p className="mt-1 text-xs text-slate-500">{new Date(event.created_at).toLocaleString("fr-FR")}</p></li>)}</ol></details>
            ) : null}
          </article>
        )) : <EmptyState label="Aucune décision n’est enregistrée dans ce périmètre." />}
      </section>
    </SecretariatPage>
  );
}

function MutationForm({
  organizationId,
  decision,
  intent,
  profiles = [],
}: {
  organizationId: string;
  decision: Decision;
  intent: string;
  profiles?: Profile[];
}) {
  const needsEvidence = intent === "decision-execute";
  const isAssign = intent === "decision-assign";
  return (
    <form action="/dashboard/secretariat/actions" method="post" className="flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-3">
      <input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="decisionId" value={decision.id} /><input type="hidden" name="intent" value={intent} /><input type="hidden" name="title" value={decision.title} /><input type="hidden" name="type" value={decision.decision_type} /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
      {isAssign && <><label className="grid gap-1 text-xs font-semibold">Responsable<select required name="assignedTo" defaultValue={decision.assigned_to ?? ""} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Choisir</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}</select></label><label className="grid gap-1 text-xs font-semibold">Échéance<input type="datetime-local" name="dueAt" defaultValue={decision.due_at?.slice(0, 16)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label></>}
      {needsEvidence && <label className="grid min-w-64 flex-1 gap-1 text-xs font-semibold">Preuve / compte rendu<textarea required minLength={5} maxLength={4000} name="evidence" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>}
      <button className="rounded-lg bg-green-800 px-3 py-2 text-xs font-bold text-white">{isAssign ? "Affecter" : needsEvidence ? "Marquer exécutée" : intent === "decision-start" ? "Démarrer le suivi" : intent === "decision-reopen" ? "Rouvrir" : "Archiver"}</button>
    </form>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
