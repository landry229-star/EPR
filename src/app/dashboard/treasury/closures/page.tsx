import { randomUUID } from "node:crypto";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import { TreasuryHeading, TreasuryPage, formatXof } from "../navigation";
import { getTreasuryEvidence, TreasuryEvidenceSection } from "../evidence";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Closure = {
  id: string;
  period_start: string;
  period_end: string;
  opening_balance_minor: number | string;
  income_minor: number | string;
  expense_minor: number | string;
  advance_minor: number | string;
  advance_return_minor: number | string;
  refund_minor: number | string;
  closing_balance_minor: number | string;
  status: string;
  secretary_reference: string | null;
  vice_president_reference: string | null;
  president_reference: string | null;
};

export default async function TreasuryClosuresPage({
  searchParams,
}: {
  searchParams: Promise<{ editionId?: string; error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const editionId = params.editionId ?? "";
  const roles = await getAvailableSpaces();
  const roleSpace = roles.spaces.find((space) =>
    ["TG", "SG", "VP", "PRES"].includes(space.roleCode) &&
    space.scopeType === "edition" && space.scopeId === editionId,
  );
  const errorAccess = Boolean(roles.error);
  if (!isUuid(editionId) || !roleSpace || errorAccess) {
    return <main className="min-h-screen bg-slate-100 p-8">
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h1 className="text-xl font-bold">{errorAccess ? "Vérification des accès indisponible" : "Accès réservé au circuit financier de clôture"}</h1>
        <p className="mt-2 text-sm text-amber-900">Une attribution active TG, SG, VP ou Présidence pour cette édition est nécessaire.</p>
        <Link href="/dashboard" className="mt-4 inline-block font-bold text-green-800">Revenir au tableau de bord</Link>
      </section>
    </main>;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.schema("finance").from("period_closures")
    .select("id, period_start, period_end, opening_balance_minor, income_minor, expense_minor, advance_minor, advance_return_minor, refund_minor, closing_balance_minor, status, secretary_reference, vice_president_reference, president_reference")
    .eq("edition_id", editionId).order("period_start", { ascending: false }).limit(100);
  const closures = (data ?? []) as Closure[];
  const { grouped: evidenceByClosure, error: evidenceError } = await getTreasuryEvidence(
    editionId,
    "closure",
    closures.map((closure) => closure.id),
  );
  const errorMessages: Record<string, string> = {
    access: "Le rôle nécessaire à cette étape n’est pas actif dans cette édition.",
    invalid: "Vérifiez les dates et le solde d’ouverture.",
    conflict: "Une clôture existe déjà pour cette période ou la clé a été utilisée.",
    closure: "L’étape de clôture n’a pas abouti. Vérifiez le statut précédent et la référence.",
    evidence_forbidden: "Vous ne pouvez pas ajouter de pièce à cette édition.",
    file_invalid: "Le fichier est invalide ou dépasse la taille maximale de 10 Mo.",
    document: "Les métadonnées du justificatif n’ont pas pu être enregistrées.",
    upload: "Le fichier n’a pas pu être téléversé. Vérifiez le format puis réessayez.",
    version: "Le fichier a été téléversé mais sa version n’a pas pu être enregistrée. Réessayez.",
    cleanup: "Le fichier n’a pas été enregistré et son nettoyage est à vérifier.",
  };
  const roleCode = roleSpace.roleCode;
  const render = (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      {roleCode !== "TG" && <header className="border-b border-slate-200 bg-white px-4 py-4"><Link href={`/dashboard/space?role=${roleCode}&scope=edition&id=${editionId}`} className="text-sm font-bold text-green-800">← Espace {roleSpace.roleLabel}</Link></header>}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <TreasuryHeading eyebrow="TG-07 · Clôture financière" title="Rapprochement et clôture" description={`Circuit de préparation, vérification, inspection et examen de la période · ${roleSpace.scopeLabel}. Le dossier n’effectue pas de verrouillage comptable.`} />
        {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessages[params.error] ?? "L’opération a échoué."}</p>}
        {params.saved && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">{params.saved === "evidence" ? "Le justificatif a été téléversé et rattaché à la clôture." : "L’étape de clôture a été enregistrée."}</p>}
        {(error || evidenceError) && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Les clôtures ou leurs justificatifs n’ont pas pu être chargés intégralement.</p>}
        {roleCode === "TG" && (
          <form action="/dashboard/treasury/actions" method="post" className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
            <input type="hidden" name="editionId" value={editionId} /><input type="hidden" name="intent" value="closure-manage" />
            <input type="hidden" name="action" value="prepare" /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <h2 className="font-bold sm:col-span-3">Préparer une période</h2>
            <label className="grid gap-1 text-sm font-semibold">Du<input required name="periodStart" type="date" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
            <label className="grid gap-1 text-sm font-semibold">Au<input required name="periodEnd" type="date" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
            <label className="grid gap-1 text-sm font-semibold">Solde d’ouverture (FCFA)<input required name="openingBalanceMinor" type="number" min="0" step="1" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-3">Référence du rapprochement<input required minLength={2} maxLength={120} name="reference" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
            <button disabled={Boolean(error)} className="w-fit rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Préparer la clôture</button>
          </form>
        )}
        <section className="mt-6 space-y-4">
          {!error && closures.length ? closures.map((closure) => {
            const nextStep = roleCode === "SG" && closure.status === "preparee" ? ["verify", "Vérifier", "Référence de vérification"]
              : roleCode === "VP" && closure.status === "verifiee" ? ["inspect", "Inspecter", "Référence d’inspection"]
                : roleCode === "PRES" && closure.status === "inspectee" ? ["review", "Examiner", "Référence d’examen"]
                  : null;
            return (
              <article key={closure.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">{closure.period_start} – {closure.period_end}</h2><p className="mt-1 text-sm text-slate-500">Solde d’ouverture : {formatXof(closure.opening_balance_minor)}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{closure.status}</span></div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Value label="Recettes" value={closure.income_minor} /><Value label="Dépenses" value={closure.expense_minor} /><Value label="Avances versées" value={closure.advance_minor} /><Value label="Reliquats retournés" value={closure.advance_return_minor} /><Value label="Remboursements" value={closure.refund_minor} /><Value label="Solde calculé" value={closure.closing_balance_minor} />
                  <div><dt className="text-slate-500">Accords du circuit</dt><dd>SG : {closure.secretary_reference ?? "En attente"} · VP : {closure.vice_president_reference ?? "En attente"} · Présidence : {closure.president_reference ?? "En attente"}</dd></div>
                </dl>
                <TreasuryEvidenceSection
                  editionId={editionId}
                  entityType="closure"
                  entityId={closure.id}
                  items={evidenceByClosure.get(closure.id) ?? []}
                  allowUpload={roleCode === "TG"}
                />
                {nextStep && <form action="/dashboard/treasury/actions" method="post" className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto]">
                  <input type="hidden" name="editionId" value={editionId} /><input type="hidden" name="closureId" value={closure.id} /><input type="hidden" name="action" value={nextStep[0]} />
                  <input type="hidden" name="intent" value="closure-manage" /><input type="hidden" name="idempotencyKey" value={randomUUID()} />
                  <label className="grid gap-1 text-sm font-semibold">{nextStep[2]}<input required minLength={2} maxLength={120} name="reference" className="rounded-lg border border-slate-300 px-3 py-2" /></label>
                  <button className="self-end rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">{nextStep[1]}</button>
                </form>}
              </article>
            );
          }) : !error ? <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucune clôture en cours pour cette édition.</div> : null}
        </section>
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">Les chiffres sont des agrégats du journal financier sur la période. Les références et pièces de clôture sont conservées dans ce dossier. Il ne verrouille ni ne modifie les transactions.</p>
      </div>
    </div>
  );
  return roleCode === "TG"
    ? <TreasuryPage editionId={editionId} activePath="/dashboard/treasury/closures">{render}</TreasuryPage>
    : <main>{render}</main>;
}

function Value({ label, value }: { label: string; value: number | string }) {
  return <div><dt className="text-slate-500">{label}</dt><dd className="font-bold">{formatXof(value)}</dd></div>;
}
