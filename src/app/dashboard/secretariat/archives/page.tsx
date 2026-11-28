import Link from "next/link";
import { randomUUID } from "node:crypto";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SecretariatAccessState, SecretariatHeading, SecretariatPage } from "../navigation";

export const dynamic = "force-dynamic";

type DocumentRow = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  status: string;
  confidentiality: string;
  created_at: string;
};
type VersionRow = { id: string; document_id: string; version: number; mime_type: string | null; created_at: string };
type ArchiveEvent = { id: string; document_id: string; action: string; message: string; created_at: string };

export default async function SecretariatArchivesPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; category?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const access = await getSecretariatSpace(params.organizationId);
  if (access.error || !access.space) return <SecretariatAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  let query = supabase.schema("documents").from("documents")
    .select("id, name, category, description, status, confidentiality, created_at")
    .eq("organization_id", space.scopeId)
    .in("confidentiality", ["internal", "restricted"])
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (params.category) query = query.eq("category", params.category);
  const { data: documentRows, error: documentsError } = await query;
  const documents = (documentRows ?? []) as DocumentRow[];
  const documentIds = documents.map((document) => document.id);
  const { data: versionRows, error: versionsError } = documentIds.length
    ? await supabase.schema("documents").from("document_versions")
        .select("id, document_id, version, mime_type, created_at")
        .in("document_id", documentIds)
        .order("version", { ascending: false })
        .limit(500)
    : { data: [], error: null };
  const versions = (versionRows ?? []) as VersionRow[];
  const { data: eventRows, error: eventsError } = documentIds.length
    ? await supabase.schema("documents").from("archive_events")
        .select("id, document_id, action, message, created_at")
        .in("document_id", documentIds)
        .order("created_at", { ascending: false })
        .limit(500)
    : { data: [], error: null };
  const events = (eventRows ?? []) as ArchiveEvent[];
  const eventsByDocument = new Map<string, ArchiveEvent[]>();
  for (const event of events) eventsByDocument.set(event.document_id, [...(eventsByDocument.get(event.document_id) ?? []), event]);
  const latestVersion = new Map<string, VersionRow>();
  for (const version of versions) if (!latestVersion.has(version.document_id)) latestVersion.set(version.document_id, version);
  const hasError = Boolean(documentsError || versionsError || eventsError);
  const categories = [...new Set(documents.map((document) => document.category).filter((category): category is string => Boolean(category)))];

  return (
    <SecretariatPage organizationId={space.scopeId} activePath="/dashboard/secretariat/archives">
      <SecretariatHeading eyebrow="SG-06 · Documents et archives" title="Documents et archives institutionnelles" description={`Documents internes et restreints de ${space.scopeLabel}. Les catégories finance, RH et discipline restent cloisonnées.`} />
      {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">Le document ou sa nouvelle version a été ajouté.</p>}
      {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{params.error === "upload" ? "Le fichier n’a pas été téléversé." : params.error === "version_cleanup" ? "La version n’a pas été enregistrée et le fichier temporaire n’a pas pu être supprimé. Contactez l’administrateur." : `Le document ou sa version n’a pas été enregistré (${params.error}).`}</p>}
      {hasError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les documents ou leurs versions n’ont pas pu être chargés intégralement.</p>}
      <form action="/dashboard/secretariat/archives/upload" method="post" encType="multipart/form-data" className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <input type="hidden" name="organizationId" value={space.scopeId} />
        <input type="hidden" name="documentKey" value={randomUUID()} />
        <input type="hidden" name="versionKey" value={randomUUID()} />
        <h2 className="font-bold sm:col-span-2">Ajouter un document</h2>
        <label className="grid gap-1 text-sm font-semibold">Titre
          <input required minLength={2} maxLength={180} name="name" className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Catégorie
          <input required minLength={2} maxLength={80} name="category" className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Confidentialité
          <select name="confidentiality" className="rounded-lg border border-slate-300 px-3 py-2"><option value="internal">Interne</option><option value="restricted">Restreint</option></select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Fichier (PDF, JPEG ou PNG · 10 Mo maximum)
          <input required type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Description
          <textarea maxLength={2000} name="description" rows={3} className="rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <button className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Déposer le document</button>
      </form>
      <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <input type="hidden" name="organizationId" value={space.scopeId} />
        <label className="grid gap-1 text-sm font-semibold">Catégorie
          <select name="category" defaultValue={params.category ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Toutes</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Filtrer</button>
      </form>
      <p className="mt-4 text-sm text-slate-600">Jusqu’à 200 documents et 500 versions récentes. Le stockage est privé ; les liens de lecture expirent rapidement.</p>
      <section className="mt-5 grid gap-4 sm:grid-cols-2">
        {hasError ? <EmptyState label="La liste est masquée pour éviter une archive incomplète." /> : documents.length ? documents.map((document) => {
          const version = latestVersion.get(document.id);
          return (
            <article key={document.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-green-800">{document.category ?? "Sans catégorie"}</p><h2 className="mt-1 font-bold">{document.name}</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{document.status}</span></div>
              {document.description && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{document.description}</p>}
              <p className="mt-3 text-xs text-slate-500">{document.confidentiality} · Ajouté le {new Date(document.created_at).toLocaleDateString("fr-FR")}</p>
              {version ? (
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">Version {version.version} · {version.mime_type ?? "type non précisé"}</p>
                  <Link href={`/dashboard/secretariat/documents/${version.id}?organizationId=${encodeURIComponent(space.scopeId)}`} className="rounded-lg border border-green-800 px-3 py-2 text-sm font-bold text-green-800 hover:bg-green-50">Télécharger</Link>
                </div>
              ) : <p className="mt-3 text-sm text-amber-800">Aucune version de fichier n’est associée.</p>}
              {document.status !== "archive" && (
                <form action="/dashboard/secretariat/archives/upload" method="post" encType="multipart/form-data" className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto]">
                  <input type="hidden" name="organizationId" value={space.scopeId} />
                  <input type="hidden" name="documentId" value={document.id} />
                  <input type="hidden" name="name" value={document.name} />
                  <input type="hidden" name="category" value={document.category ?? "Sans catégorie"} />
                  <input type="hidden" name="versionKey" value={randomUUID()} />
                  <label className="grid gap-1 text-xs font-semibold">Ajouter une version (PDF, JPEG ou PNG · 10 Mo maximum)
                    <input required type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </label>
                  <button className="self-end rounded-lg border border-green-800 px-3 py-2 text-sm font-bold text-green-800">Ajouter version</button>
                </form>
              )}
              <form action="/dashboard/secretariat/actions" method="post" className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                <input type="hidden" name="organizationId" value={space.scopeId} />
                <input type="hidden" name="documentId" value={document.id} />
                <input type="hidden" name="intent" value="document-classify" />
                <input type="hidden" name="returnTo" value="/dashboard/secretariat/archives" />
                <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                <label className="grid gap-1 text-xs font-semibold">Catégorie
                  <input required minLength={2} maxLength={80} name="category" defaultValue={document.category ?? ""} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>
                <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">Classer</button>
                {document.status !== "archive" && document.confidentiality !== "restricted" && <button formAction="/dashboard/secretariat/actions" name="intent" value="document-restrict" formNoValidate className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-bold text-amber-900">Restreindre</button>}
                {document.status !== "archive" && <button formAction="/dashboard/secretariat/actions" name="intent" value="document-archive" formNoValidate className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-bold text-white">Archiver</button>}
              </form>
              {eventsByDocument.get(document.id)?.length ? (
                <details className="mt-4"><summary className="cursor-pointer text-xs font-bold text-slate-600">Historique du classement</summary><ul className="mt-2 space-y-2">{eventsByDocument.get(document.id)?.map((event) => <li key={event.id} className="text-xs text-slate-600">{event.action} · {event.message} · {new Date(event.created_at).toLocaleString("fr-FR")}</li>)}</ul></details>
              ) : null}
            </article>
          );
        }) : <EmptyState label="Aucun document institutionnel accessible." />}
      </section>
    </SecretariatPage>
  );
}

function EmptyState({ label }: { label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{label}</div>;
}
