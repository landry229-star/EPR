import { randomUUID } from "node:crypto";
import Link from "next/link";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "../navigation";

export const dynamic = "force-dynamic";

type Meeting = { id: string; title: string; status: string };
type Minute = { id: string; meeting_id: string; status: string; validated_at: string | null };
type Version = { id: string; minutes_id: string; version: number; content: string; created_at: string };

export default async function SecretariatMinutesPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getSecretariatSpace(params.organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  const { data: meetingRows, error: meetingsError } = await supabase.schema("governance").from("meetings")
    .select("id, title, status")
    .eq("organization_id", space.scopeId)
    .is("deleted_at", null)
    .in("status", ["tenue", "cloturee"])
    .order("held_at", { ascending: false, nullsFirst: false })
    .limit(100);
  const meetings = (meetingRows ?? []) as Meeting[];
  const meetingIds = meetings.map((meeting) => meeting.id);
  let minutes: Minute[] = [];
  let versions: Version[] = [];
  let minutesError = false;
  let versionsError = false;
  if (meetingIds.length) {
    const minuteResult = await supabase.schema("governance").from("minutes")
      .select("id, meeting_id, status, validated_at")
      .in("meeting_id", meetingIds)
      .is("deleted_at", null);
    minutesError = Boolean(minuteResult.error);
    minutes = (minuteResult.data ?? []) as Minute[];
    const minuteIds = minutes.map((minute) => minute.id);
    if (!minutesError && minuteIds.length) {
      const versionsResult = await supabase.schema("governance").from("minutes_versions")
        .select("id, minutes_id, version, content, created_at")
        .in("minutes_id", minuteIds)
        .order("version", { ascending: false })
        .limit(500);
      versionsError = Boolean(versionsResult.error);
      versions = (versionsResult.data ?? []) as Version[];
    }
  }
  const latest = new Map<string, Version>();
  for (const version of versions) if (!latest.has(version.minutes_id)) latest.set(version.minutes_id, version);
  const minutesByMeeting = new Map(minutes.map((minute) => [minute.meeting_id, minute]));
  const hasError = Boolean(meetingsError || minutesError || versionsError);

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat/minutes">
      <SecretariatHeading eyebrow="SG-03 · Rédaction des procès-verbaux" title="Procès-verbaux" description={`Rédiger un compte rendu versionné puis le soumettre à la Présidence. Une version validée est immuable.`} />
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Le procès-verbal n’a pas été enregistré ({params.error}). Le brouillon soumis n’est pas considéré comme validé.</p>}
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">Le procès-verbal a été enregistré.</p>}
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les réunions ou versions n’ont pas pu être chargées intégralement.</p>}

      <section className="mt-6 grid gap-5">
        {hasError ? <EmptyState label="Les lignes ne sont pas affichées en raison d’une erreur de chargement." /> : meetings.length ? meetings.map((meeting) => {
          const minutes = minutesByMeeting.get(meeting.id);
          const version = minutes ? latest.get(minutes.id) : undefined;
          const editable = !minutes || !["valide", "archive"].includes(minutes.status);
          return (
            <article key={meeting.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="font-bold">{meeting.title}</h2><p className="mt-1 text-sm text-slate-500">Réunion {meeting.status}</p></div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{minutes?.status ?? "Sans PV"}</span>
              </div>
              {version && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">Version {version.version} · {new Date(version.created_at).toLocaleString("fr-FR")}</p>
                  <Link href={`/dashboard/secretariat/minutes/${minutes?.id}/pdf?organizationId=${encodeURIComponent(space.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">Générer le PDF</Link>
                </div>
              )}
              {editable ? (
                <form action="/dashboard/secretariat/actions" method="post" className="mt-4 grid gap-3">
                  <input type="hidden" name="organizationId" value={space.scopeId} />
                  <input type="hidden" name="meetingId" value={meeting.id} />
                  <textarea required minLength={20} maxLength={40000} name="content" defaultValue={version?.content ?? ""} placeholder="Participants, présences, points abordés, synthèse et références des décisions…" className="min-h-64 rounded-xl border border-slate-300 p-3 text-sm leading-6" />
                  <div className="flex flex-wrap gap-3">
                    <button formAction="/dashboard/secretariat/actions" name="intent" value="minutes-save" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold">Enregistrer le brouillon</button>
                    <button formAction="/dashboard/secretariat/actions" name="intent" value="minutes-submit" className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Soumettre à la Présidence</button>
                    <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                  </div>
                </form>
              ) : (
                <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-green-800">Consulter la version validée</summary><p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6">{version?.content}</p></details>
              )}
              {version && <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-slate-600">Historique des versions</summary><div className="mt-3 space-y-3">{versions.filter((item) => item.minutes_id === minutes?.id).map((item) => <details key={item.id} className="rounded-lg bg-slate-50 p-3"><summary className="cursor-pointer text-sm font-semibold">Version {item.version} · {new Date(item.created_at).toLocaleString("fr-FR")}</summary><p className="mt-3 whitespace-pre-wrap text-sm">{item.content}</p></details>)}</div></details>}
            </article>
          );
        }) : <EmptyState label="Aucune réunion tenue n’attend un procès-verbal." />}
      </section>
    </SecretariatPage>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
