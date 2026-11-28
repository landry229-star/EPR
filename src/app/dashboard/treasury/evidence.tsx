import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TreasuryEvidenceType } from "./evidence-types";

export type TreasuryEvidenceItem = {
  documentId: string;
  name: string;
  versions: { id: string; version: number; createdAt: string }[];
};

export async function getTreasuryEvidence(
  editionId: string,
  entityType: TreasuryEvidenceType,
  entityIds: string[],
) {
  const grouped = new Map<string, TreasuryEvidenceItem[]>();
  if (!entityIds.length) return { grouped, error: null };
  const supabase = await createSupabaseServerClient();
  const { data: links, error: linksError } = await supabase.schema("finance").from("evidence_documents")
    .select("entity_id, document_id")
    .eq("edition_id", editionId)
    .eq("entity_type", entityType)
    .in("entity_id", entityIds);
  if (linksError) return { grouped, error: linksError };
  if (!links?.length) return { grouped, error: null };
  const documentIds = links.map((link) => link.document_id);
  const [{ data: documents, error: documentsError }, { data: versions, error: versionsError }] = await Promise.all([
    supabase.schema("documents").from("documents").select("id, name").in("id", documentIds),
    supabase.schema("documents").from("document_versions")
      .select("id, document_id, version, created_at")
      .in("document_id", documentIds).order("version", { ascending: true }),
  ]);
  if (documentsError || versionsError) return { grouped, error: documentsError ?? versionsError };
  const names = new Map((documents ?? []).map((document) => [document.id, document.name]));
  const versionsByDocument = new Map<string, TreasuryEvidenceItem["versions"]>();
  for (const version of versions ?? []) {
    const items = versionsByDocument.get(version.document_id) ?? [];
    items.push({ id: version.id, version: version.version, createdAt: version.created_at });
    versionsByDocument.set(version.document_id, items);
  }
  for (const link of links) {
    const items = grouped.get(link.entity_id) ?? [];
    items.push({
      documentId: link.document_id,
      name: names.get(link.document_id) ?? "Justificatif financier",
      versions: versionsByDocument.get(link.document_id) ?? [],
    });
    grouped.set(link.entity_id, items);
  }
  return { grouped, error: null };
}

export function TreasuryEvidenceSection({
  editionId,
  entityType,
  entityId,
  items,
  allowUpload,
}: {
  editionId: string;
  entityType: TreasuryEvidenceType;
  entityId: string;
  items: TreasuryEvidenceItem[];
  allowUpload: boolean;
}) {
  return (
    <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h3 className="text-sm font-bold">Pièces justificatives</h3>
      {items.length ? (
        <ul className="mt-2 space-y-2 text-sm">
          {items.map((item) => (
            <li key={item.documentId}>
              <p className="font-medium">{item.name}</p>
              {item.versions.length ? (
                <ul className="ml-4 list-disc text-xs text-slate-600">
                  {item.versions.map((version) => (
                    <li key={version.id}>
                      <a
                        className="underline"
                        href={`/dashboard/treasury/evidence/${version.id}?editionId=${editionId}`}
                      >
                        Version {version.version} · {new Date(version.createdAt).toLocaleDateString("fr-FR")}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-amber-800">Fichier non téléversé. Ajoutez une version pour compléter ce justificatif.</p>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-xs text-slate-600">Aucun fichier joint.</p>}
      {allowUpload && (
        <form
          action="/dashboard/treasury/evidence/upload"
          method="post"
          encType="multipart/form-data"
          className="mt-3 grid gap-2 border-t border-slate-200 pt-3"
        >
          <input type="hidden" name="editionId" value={editionId} />
          <input type="hidden" name="entityType" value={entityType} />
          <input type="hidden" name="entityId" value={entityId} />
          <label className="grid gap-1 text-xs font-semibold">
            Ajouter une pièce (PDF, JPEG ou PNG, 10 Mo maximum)
            <input required type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Description (facultative)
            <input maxLength={2000} name="description" className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          </label>
          <button className="w-fit rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white">Téléverser le justificatif</button>
        </form>
      )}
    </section>
  );
}
