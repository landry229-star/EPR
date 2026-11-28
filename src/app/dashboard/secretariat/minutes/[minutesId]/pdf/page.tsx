import Link from "next/link";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import { PrintButton } from "../../print-button";

export const dynamic = "force-dynamic";

type Version = { content: string; version: number; created_at: string };

export default async function MinutesPdfPage({
  params,
  searchParams,
}: {
  params: Promise<{ minutesId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ minutesId }, query] = await Promise.all([params, searchParams]);
  const access = await getSecretariatSpace(query.organizationId);
  if (access.error || !access.space || !isUuid(minutesId)) {
    return <main className="mx-auto max-w-3xl p-8">Accès réservé au Secrétariat général.</main>;
  }
  const supabase = await createSupabaseServerClient();
  const { data: minutes, error: minutesError } = await supabase.schema("governance").from("minutes")
    .select("id, meeting_id, status")
    .eq("id", minutesId)
    .is("deleted_at", null)
    .maybeSingle();
  if (minutesError || !minutes) {
    return <main className="mx-auto max-w-3xl p-8">Le procès-verbal n’est pas accessible.</main>;
  }
  const { data: meeting, error: meetingError } = await supabase.schema("governance").from("meetings")
    .select("id, title, meeting_type, held_at, location")
    .eq("id", minutes.meeting_id)
    .eq("organization_id", access.space.scopeId)
    .maybeSingle();
  const { data: version, error: versionError } = await supabase.schema("governance").from("minutes_versions")
    .select("content, version, created_at")
    .eq("minutes_id", minutes.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (meetingError || versionError || !meeting || !version) {
    return <main className="mx-auto max-w-3xl p-8">Le contenu du procès-verbal n’a pas pu être chargé.</main>;
  }

  return (
    <main className="mx-auto max-w-3xl p-6 text-slate-900 sm:p-10 print:max-w-none print:p-0">
      <nav className="mb-8 flex justify-between print:hidden">
        <Link href={`/dashboard/secretariat/minutes?organizationId=${encodeURIComponent(access.space.scopeId)}`} className="text-sm font-bold text-green-800">Retour aux procès-verbaux</Link>
        <PrintButton />
      </nav>
      <article className="rounded-xl border border-slate-200 bg-white p-8 print:border-0 print:p-0">
        <p className="text-sm font-bold uppercase tracking-wide text-green-800">Ensemble – PROGRÈS – RÉUSSITE</p>
        <h1 className="mt-5 text-2xl font-bold">Procès-verbal · {meeting.title}</h1>
        <dl className="mt-5 grid gap-2 text-sm text-slate-600">
          <div><dt className="inline font-semibold">Type : </dt><dd className="inline">{meeting.meeting_type}</dd></div>
          <div><dt className="inline font-semibold">Date : </dt><dd className="inline">{meeting.held_at ? new Date(meeting.held_at).toLocaleString("fr-FR") : "Non précisée"}</dd></div>
          {meeting.location && <div><dt className="inline font-semibold">Lieu : </dt><dd className="inline">{meeting.location}</dd></div>}
          <div><dt className="inline font-semibold">Version : </dt><dd className="inline">{version.version} · {new Date(version.created_at).toLocaleDateString("fr-FR")}</dd></div>
          <div><dt className="inline font-semibold">État : </dt><dd className="inline">{minutes.status}</dd></div>
        </dl>
        <div className="mt-8 whitespace-pre-wrap text-sm leading-7">{version.content}</div>
      </article>
    </main>
  );
}
