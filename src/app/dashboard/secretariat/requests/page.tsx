import { randomUUID } from "node:crypto";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "../navigation";

export const dynamic = "force-dynamic";

type RequestRow = {
  id: string;
  requester_profile_id: string;
  student_id: string | null;
  category: string | null;
  subject: string;
  body: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
};
type RequestEvent = { id: string; request_id: string; action: string; message: string; new_status: string; created_at: string };
type Profile = { id: string; display_name: string };

const requestStatus: Record<string, string> = {
  recu: "Reçue",
  en_traitement: "En traitement",
  complement_demande: "Complément demandé",
  traite: "Traitée",
  rejete: "Rejetée",
};

export default async function SecretariatRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; error?: string; saved?: string; status?: string }>;
}) {
  const params = await searchParams;
  const access = await getSecretariatSpace(params.organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  let query = supabase.schema("communication").from("parent_requests")
    .select("id, requester_profile_id, student_id, category, subject, body, status, assigned_to, created_at")
    .eq("organization_id", space.scopeId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (params.status && Object.hasOwn(requestStatus, params.status)) query = query.eq("status", params.status);
  const { data: requestRows, error: requestsError } = await query;
  const requests = (requestRows ?? []) as RequestRow[];
  const [profileResult, eventResult] = await Promise.all([
    supabase.schema("identity").from("profiles")
      .select("id, display_name")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("display_name")
      .limit(200),
    requests.length
      ? supabase.schema("communication").from("parent_request_events")
          .select("id, request_id, action, message, new_status, created_at")
          .in("request_id", requests.map((item) => item.id))
          .order("created_at", { ascending: false })
          .limit(1000)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const profiles = (profileResult.data ?? []) as Profile[];
  const events = (eventResult.data ?? []) as RequestEvent[];
  const eventsByRequest = new Map<string, RequestEvent[]>();
  for (const event of events) eventsByRequest.set(event.request_id, [...(eventsByRequest.get(event.request_id) ?? []), event]);
  const hasError = Boolean(requestsError || profileResult.error || eventResult.error);

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat/requests">
      <SecretariatHeading eyebrow="SG-05 · Demandes administratives" title="Demandes des familles et demandes officielles" description={`Les demandes sont cloisonnées à ${space.scopeLabel}; seules les personnes autorisées voient l’identité et les informations liées.`} />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">L’action sur la demande a échoué ({params.error}).</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">La demande a été mise à jour.</p>}
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les demandes ou leurs événements n’ont pas pu être chargés intégralement.</p>}

      <form method="get" className="mt-6 flex items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <input type="hidden" name="organizationId" value={space.scopeId} />
        <label className="grid gap-1 text-sm font-semibold">Statut
          <select name="status" defaultValue={params.status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Tous</option>{Object.entries(requestStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">Filtrer</button>
      </form>

      <section className="mt-6 grid gap-4">
        {hasError ? <EmptyState label="Les lignes sont masquées pour éviter une vue incomplète." /> : requests.length ? requests.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase text-green-800">{item.category ?? "Demande administrative"}</p><h2 className="mt-1 font-bold">{item.subject}</h2><p className="mt-1 text-xs text-slate-500">Reçue le {new Date(item.created_at).toLocaleString("fr-FR")}</p></div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{requestStatus[item.status] ?? item.status}</span>
            </div>
            <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-green-800">Lire la demande</summary><p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6">{item.body}</p><p className="mt-2 text-xs text-slate-500">Élève lié : {item.student_id ?? "Aucun"}</p></details>
            <p className="mt-3 text-sm text-slate-600">Responsable : {profiles.find((profile) => profile.id === item.assigned_to)?.display_name ?? "Non attribué"}</p>

            {item.status === "recu" && (
              <div className="mt-4 flex flex-wrap gap-3">
                <MutationForm organizationId={space.scopeId} request={item} intent="request-start" message="Demande prise en charge." />
                <MutationForm organizationId={space.scopeId} request={item} intent="request-assign" profiles={profiles} />
              </div>
            )}
            {item.status === "en_traitement" && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <MutationForm organizationId={space.scopeId} request={item} intent="request-complement" message="Merci de fournir les informations complémentaires demandées." />
                <MutationForm organizationId={space.scopeId} request={item} intent="request-respond" />
                <MutationForm organizationId={space.scopeId} request={item} intent="request-treat" message="Demande traitée." />
                <MutationForm organizationId={space.scopeId} request={item} intent="request-reject" />
              </div>
            )}
            {item.status === "complement_demande" && (
              <div className="mt-4 flex flex-wrap gap-3">
                <MutationForm organizationId={space.scopeId} request={item} intent="request-respond" />
                <MutationForm organizationId={space.scopeId} request={item} intent="request-reject" />
              </div>
            )}

            {eventsByRequest.get(item.id)?.length ? (
              <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-slate-600">Historique ({eventsByRequest.get(item.id)?.length})</summary><ol className="mt-3 space-y-2">{eventsByRequest.get(item.id)?.map((event) => <li key={event.id} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-bold">{event.action} · {requestStatus[event.new_status] ?? event.new_status}</p><p className="mt-1 text-sm">{event.message}</p><p className="mt-1 text-xs text-slate-500">{new Date(event.created_at).toLocaleString("fr-FR")}</p></li>)}</ol></details>
            ) : null}
          </article>
        )) : <EmptyState label="Aucune demande ne correspond au filtre sélectionné." />}
      </section>
    </SecretariatPage>
  );
}

function MutationForm({
  organizationId,
  request,
  intent,
  profiles = [],
  message: initialMessage = "",
}: {
  organizationId: string;
  request: RequestRow;
  intent: string;
  profiles?: Profile[];
  message?: string;
}) {
  const assign = intent === "request-assign";
  const textRequired = ["request-complement", "request-respond", "request-reject"].includes(intent);
  return (
    <form action="/dashboard/secretariat/actions" method="post" className="flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-3">
      <input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="requestId" value={request.id} /><input type="hidden" name="intent" value={intent} /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
      {assign && <label className="grid gap-1 text-xs font-semibold">Responsable<select required name="assignedTo" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Choisir</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}</select></label>}
      {(textRequired || intent === "request-treat" || intent === "request-start" || assign) && (
        <label className="grid min-w-56 flex-1 gap-1 text-xs font-semibold">{assign ? "Motif de l’affectation" : "Message / motif"}
          <textarea required minLength={3} maxLength={4000} name="message" defaultValue={initialMessage} className="min-h-16 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>
      )}
      <button className={`rounded-lg px-3 py-2 text-xs font-bold text-white ${intent === "request-reject" ? "bg-red-700" : "bg-green-800"}`}>
        {assign ? "Affecter" : intent === "request-start" ? "Prendre en charge" : intent === "request-complement" ? "Demander un complément" : intent === "request-respond" ? "Répondre" : intent === "request-treat" ? "Marquer traitée" : "Rejeter"}
      </button>
    </form>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
