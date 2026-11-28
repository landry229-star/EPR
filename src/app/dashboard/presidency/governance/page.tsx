import Link from "next/link";
import { getPresidencyHref, getPresidencySpace } from "@/lib/presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PresidencyAccessState, PresidencyNavigation, PresidencyPageHeading } from "../navigation";

export const dynamic = "force-dynamic";

type Meeting = {
  id: string;
  title: string;
  meeting_type: string;
  status: string;
  held_at: string | null;
  created_at: string;
};
type Minutes = { id: string; meeting_id: string; status: string; validated_at: string | null };
type MinutesVersion = { minutes_id: string; version: number; content: string; created_at: string };
type Decision = { id: string; meeting_id: string; decision_type: string; title: string; status: string; motive: string | null };
type Vote = { decision_id: string; status: string; for_count: number; against_count: number; abstention_count: number; present_member_count: number };
type Role = { role_code: string };

const errorText: Record<string, string> = {
  meetings: "Les réunions n’ont pas pu être chargées.",
  minutes: "Les procès-verbaux n’ont pas pu être chargés.",
  decisions: "Les décisions ou les résultats de vote n’ont pas pu être chargés.",
  roles: "La composition du bureau n’a pas pu être vérifiée.",
};

export default async function PresidencyGovernancePage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const { organizationId } = await searchParams;
  const access = await getPresidencySpace(organizationId);
  if (access.error || !access.space) return <PresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;

  const supabase = await createSupabaseServerClient();
  const [
    { data: meetingRows, error: meetingsError },
    { data: roleRows, error: rolesError },
  ] = await Promise.all([
    supabase.schema("governance").from("meetings")
      .select("id, title, meeting_type, status, held_at, created_at")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("held_at", { ascending: false, nullsFirst: false })
      .limit(100),
    supabase.schema("identity").from("user_roles")
      .select("role_code")
      .eq("scope_type", "organization")
      .eq("scope_id", space.scopeId)
      .is("deleted_at", null)
      .lte("valid_from", new Date().toISOString().slice(0, 10))
      .or(`valid_until.is.null,valid_until.gte.${new Date().toISOString().slice(0, 10)}`)
      .limit(500),
  ]);
  const meetings = (meetingRows ?? []) as Meeting[];
  const roles = (roleRows ?? []) as Role[];
  const meetingIds = meetings.map((meeting) => meeting.id);
  let minutes: Minutes[] = [];
  let versions: MinutesVersion[] = [];
  let decisions: Decision[] = [];
  let votes: Vote[] = [];
  let minutesError = false;
  let decisionsError = false;

  if (!meetingsError && meetingIds.length) {
    const [minutesResult, decisionsResult] = await Promise.all([
      supabase.schema("governance").from("minutes")
        .select("id, meeting_id, status, validated_at")
        .in("meeting_id", meetingIds)
        .is("deleted_at", null),
      supabase.schema("governance").from("decisions")
        .select("id, meeting_id, decision_type, title, status, motive")
        .in("meeting_id", meetingIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);
    minutesError = Boolean(minutesResult.error);
    decisionsError = Boolean(decisionsResult.error);
    minutes = (minutesResult.data ?? []) as Minutes[];
    decisions = (decisionsResult.data ?? []) as Decision[];

    const minutesIds = minutes.map((item) => item.id);
    const decisionIds = decisions.map((item) => item.id);
    if (!minutesError && minutesIds.length) {
      const versionResult = await supabase.schema("governance").from("minutes_versions")
        .select("minutes_id, version, content, created_at")
        .in("minutes_id", minutesIds)
        .order("version", { ascending: false });
      minutesError = Boolean(versionResult.error);
      versions = (versionResult.data ?? []) as MinutesVersion[];
    }
    if (!decisionsError && decisionIds.length) {
      const voteResult = await supabase.schema("governance").from("votes")
        .select("decision_id, status, for_count, against_count, abstention_count, present_member_count")
        .in("decision_id", decisionIds)
        .order("created_at", { ascending: false });
      decisionsError = Boolean(voteResult.error);
      votes = (voteResult.data ?? []) as Vote[];
    }
  }

  const issue = meetingsError ? "meetings" : minutesError ? "minutes" : decisionsError ? "decisions" : rolesError ? "roles" : null;
  const latestVersion = new Map<string, MinutesVersion>();
  for (const version of versions) if (!latestVersion.has(version.minutes_id)) latestVersion.set(version.minutes_id, version);
  const minuteByMeeting = new Map(minutes.map((item) => [item.meeting_id, item]));
  const latestVote = new Map<string, Vote>();
  for (const vote of votes) if (!latestVote.has(vote.decision_id)) latestVote.set(vote.decision_id, vote);
  const roleCounts = roles.reduce<Record<string, number>>((counts, role) => {
    counts[role.role_code] = (counts[role.role_code] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <PageTop organizationId={space.scopeId} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PresidencyPageHeading
          eyebrow="PRE-03 · Gouvernance"
          title="Gouvernance et bureau"
          description={`Réunions, procès-verbaux, décisions et informations de vote visibles pour ${space.scopeLabel}. Aucune décision ni aucun vote ne peut être modifié ici.`}
        />
        <PresidencyNavigation organizationId={space.scopeId} activePath="/dashboard/presidency/governance" />
        {issue && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorText[issue]}</p>}

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold">Composition par rôle</h2>
          {rolesError ? <p className="mt-2 text-sm text-red-700">{errorText.roles}</p> : (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(roleCounts).sort(([a], [b]) => a.localeCompare(b)).map(([role, count]) => (
                <span key={role} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold">{role} · {count}</span>
              ))}
              {!roles.length && <span className="text-sm text-slate-500">Aucune attribution active visible.</span>}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">Seuls les nombres d’attributions actives sont affichés, sans exposer de coordonnées personnelles.</p>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-wide text-green-800">Séances institutionnelles</p>
              <h2 className="mt-1 font-bold">Réunions et procès-verbaux</h2>
            </div>
            {meetingsError ? <ErrorState /> : meetings.length ? (
              <ul className="divide-y divide-slate-100">
                {meetings.map((meeting) => {
                  const minutesForMeeting = minuteByMeeting.get(meeting.id);
                  const version = minutesForMeeting ? latestVersion.get(minutesForMeeting.id) : undefined;
                  return (
                    <li key={meeting.id} className="px-5 py-4">
                      <div className="flex flex-wrap justify-between gap-3">
                        <div>
                          <h3 className="font-semibold">{meeting.title}</h3>
                          <p className="mt-1 text-xs text-slate-500">{meeting.meeting_type} · {meeting.held_at ? new Date(meeting.held_at).toLocaleString("fr-FR") : "Date à confirmer"}</p>
                        </div>
                        <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{meeting.status}</span>
                      </div>
                      <p className="mt-3 text-sm">Procès-verbal : {minutesForMeeting?.status ?? "Non créé"}</p>
                      {minutesForMeeting?.validated_at && <p className="mt-1 text-xs text-slate-500">Validé le {new Date(minutesForMeeting.validated_at).toLocaleString("fr-FR")}</p>}
                      {version && (
                        <details className="mt-3 rounded-lg bg-slate-50 p-3">
                          <summary className="cursor-pointer text-sm font-semibold">Consulter la version {version.version}</summary>
                          <div className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{version.content}</div>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState label="Aucune réunion visible pour cette organisation." />}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-wide text-green-800">Registre des décisions</p>
              <h2 className="mt-1 font-bold">Décisions et votes</h2>
            </div>
            {decisionsError ? <ErrorState /> : decisions.length ? (
              <ul className="divide-y divide-slate-100">
                {decisions.map((decision) => {
                  const vote = latestVote.get(decision.id);
                  return (
                    <li key={decision.id} className="px-5 py-4">
                      <div className="flex flex-wrap justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{decision.decision_type}</p>
                          <h3 className="mt-1 font-semibold">{decision.title}</h3>
                        </div>
                        <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{decision.status}</span>
                      </div>
                      {decision.motive && <p className="mt-2 text-sm leading-6 text-slate-600">{decision.motive}</p>}
                      {vote && <p className="mt-3 text-xs text-slate-600">Vote : {vote.status} · Pour {vote.for_count} · Contre {vote.against_count} · Abstentions {vote.abstention_count} · Présents {vote.present_member_count}</p>}
                      <Link
                        href={`${getPresidencyHref("/dashboard/presidency/cases", space.scopeId)}&sourceType=governance_decision&sourceId=${encodeURIComponent(decision.id)}`}
                        className="mt-3 inline-flex text-xs font-bold text-green-800 hover:underline"
                      >
                        Ouvrir un dossier lié →
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState label="Aucune décision visible pour les réunions chargées." />}
          </div>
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

function ErrorState() {
  return <p role="alert" className="p-5 text-sm text-red-800">Cette liste n’a pas pu être chargée.</p>;
}

function EmptyState({ label }: { label: string }) {
  return <p className="p-5 text-sm text-slate-500">{label}</p>;
}
