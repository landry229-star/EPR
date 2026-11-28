import { randomUUID } from "node:crypto";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "../navigation";

export const dynamic = "force-dynamic";

type Meeting = {
  id: string;
  title: string;
  meeting_type: string;
  status: string;
  held_at: string | null;
  location: string | null;
  agenda: string | null;
};

const meetingStatuses: Record<string, string> = {
  preparee: "Préparée",
  convoquee: "Convoquée",
  tenue: "Tenue",
  cloturee: "Clôturée",
  archivee: "Archivée",
  annulee: "Annulée",
};

export default async function SecretariatMeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getSecretariatSpace(params.organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const [{ data: meetingRows, error: meetingsError }, { data: participantRows, error: participantsError }] = await Promise.all([
    supabase.schema("governance").from("meetings")
      .select("id, title, meeting_type, status, held_at, location, agenda")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("held_at", { ascending: false, nullsFirst: false })
      .limit(100),
    supabase.schema("identity").from("profiles")
      .select("id, display_name")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("display_name")
      .limit(200),
  ]);
  const meetings = (meetingRows ?? []) as Meeting[];
  const meetingIds = meetings.map((meeting) => meeting.id);
  const { data: participantLinks, error: linksError } = meetingIds.length
    ? await supabase.schema("governance").from("meeting_participants")
        .select("meeting_id, profile_id")
        .in("meeting_id", meetingIds)
    : { data: [], error: null };
  const participantsByMeeting = new Map<string, string[]>();
  for (const link of participantLinks ?? []) {
    participantsByMeeting.set(link.meeting_id, [...(participantsByMeeting.get(link.meeting_id) ?? []), link.profile_id]);
  }
  const errors = Boolean(meetingsError || participantsError || linksError);

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat/meetings">
      <SecretariatHeading eyebrow="SG-02 · Gestion des réunions" title="Réunions et convocations" description={`Préparer l’ordre du jour et les participants pour ${space.scopeLabel}. Les modifications sont historisées.`} />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">L’action n’a pas abouti ({params.error}). Vérifiez les informations et réessayez.</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">La réunion a été enregistrée.</p>}
      {errors && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les réunions ou participants n’ont pas pu être chargés intégralement.</p>}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold">Créer une réunion</h2>
        <MeetingForm organizationId={space.scopeId} profiles={participantRows ?? []} />
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-lg font-bold">Réunions enregistrées</h2>
        {errors ? <EmptyState label="Les lignes ne sont pas affichées en raison d’une erreur de chargement." /> : meetings.length ? (
          <div className="grid gap-4">
            {meetings.map((meeting) => (
              <article key={meeting.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{meeting.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{meeting.meeting_type} · {meeting.held_at ? new Date(meeting.held_at).toLocaleString("fr-FR") : "Date à confirmer"}</p>
                    <p className="mt-1 text-xs text-slate-500">{meeting.location || "Lieu à préciser"} · {participantsByMeeting.get(meeting.id)?.length ?? 0} participant(s)</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{meetingStatuses[meeting.status] ?? meeting.status}</span>
                </div>
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-bold text-green-800">Modifier la réunion et les participants</summary>
                  <MeetingForm organizationId={space.scopeId} meeting={meeting} profiles={participantRows ?? []} selectedProfiles={participantsByMeeting.get(meeting.id) ?? []} />
                </details>
                {meeting.status === "preparee" && (
                  <form action="/dashboard/secretariat/actions" method="post" className="mt-4">
                    <input type="hidden" name="organizationId" value={space.scopeId} />
                    <input type="hidden" name="meetingId" value={meeting.id} />
                    <input type="hidden" name="intent" value="meeting-convene" />
                    <input type="hidden" name="title" value={meeting.title} />
                    <input type="hidden" name="type" value={meeting.meeting_type} />
                    <input type="hidden" name="heldAt" value={meeting.held_at ?? ""} />
                    <input type="hidden" name="location" value={meeting.location ?? ""} />
                    <input type="hidden" name="agenda" value={meeting.agenda ?? ""} />
                    {(participantsByMeeting.get(meeting.id) ?? []).map((id) => <input key={id} type="hidden" name="participantIds" value={id} />)}
                    <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                    <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Convoquer les participants</button>
                  </form>
                )}
                {meeting.status === "convoquee" && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <StatusForm organizationId={space.scopeId} meeting={meeting} intent="meeting-held" label="Marquer la réunion comme tenue" />
                    <StatusForm organizationId={space.scopeId} meeting={meeting} intent="meeting-cancel" label="Annuler la réunion" />
                  </div>
                )}
                {meeting.status === "preparee" && <StatusForm organizationId={space.scopeId} meeting={meeting} intent="meeting-cancel" label="Annuler la réunion" />}
              </article>
            ))}
          </div>
        ) : <EmptyState label="Aucune réunion n’est enregistrée." />}
      </section>
    </SecretariatPage>
  );
}

function StatusForm({
  organizationId,
  meeting,
  intent,
  label,
}: {
  organizationId: string;
  meeting: Meeting;
  intent: string;
  label: string;
}) {
  return (
    <form action="/dashboard/secretariat/actions" method="post">
      <input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="meetingId" value={meeting.id} /><input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="title" value={meeting.title} /><input type="hidden" name="type" value={meeting.meeting_type} /><input type="hidden" name="heldAt" value={meeting.held_at ?? ""} /><input type="hidden" name="location" value={meeting.location ?? ""} /><input type="hidden" name="agenda" value={meeting.agenda ?? ""} /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
      <button className={`rounded-lg px-4 py-2 text-sm font-bold text-white ${intent === "meeting-cancel" ? "bg-red-700" : "bg-green-800"}`}>{label}</button>
    </form>
  );
}

function MeetingForm({
  organizationId,
  meeting,
  profiles,
  selectedProfiles = [],
}: {
  organizationId: string;
  meeting?: Meeting;
  profiles: { id: string; display_name: string }[];
  selectedProfiles?: string[];
}) {
  return (
    <form action="/dashboard/secretariat/actions" method="post" className="mt-4 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="meetingId" value={meeting?.id ?? ""} />
      <input type="hidden" name="intent" value={meeting ? "meeting-update" : "meeting-create"} />
      <input type="hidden" name="idempotencyKey" value={randomUUID()} />
      <label className="grid gap-1 text-sm font-semibold">Titre
        <input required minLength={3} maxLength={180} name="title" defaultValue={meeting?.title} className="rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Type
        <select name="type" defaultValue={meeting?.meeting_type ?? "bureau"} className="rounded-lg border border-slate-300 px-3 py-2">
          <option value="bureau">Bureau</option><option value="assemblee">Assemblée</option><option value="extraordinaire">Extraordinaire</option><option value="autre">Autre</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">Date et heure
        <input type="datetime-local" name="heldAt" defaultValue={meeting?.held_at ? toBeninDateTimeInput(meeting.held_at) : undefined} className="rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Lieu
        <input maxLength={240} name="location" defaultValue={meeting?.location ?? ""} className="rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Ordre du jour
        <textarea maxLength={6000} name="agenda" defaultValue={meeting?.agenda ?? ""} className="min-h-24 rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Participants
        <select multiple name="participantIds" defaultValue={selectedProfiles} className="min-h-32 rounded-lg border border-slate-300 px-3 py-2">
          {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}
        </select>
        <span className="text-xs font-normal text-slate-500">Sélectionnez une ou plusieurs personnes de la même organisation.</span>
      </label>
      <button className="justify-self-start rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">{meeting ? "Enregistrer les modifications" : "Créer la réunion"}</button>
    </form>
  );
}

function toBeninDateTimeInput(value: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Porto-Novo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
