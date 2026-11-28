import { randomUUID } from "node:crypto";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPresidencySpace } from "@/lib/presidency";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import { PresidencyAccessState, PresidencyNavigation, PresidencyPageHeading } from "../navigation";

export const dynamic = "force-dynamic";

type CaseRow = {
  id: string;
  case_reference: string;
  category: string;
  source_type: string;
  source_id: string | null;
  title: string;
  summary: string;
  urgency: string;
  requires_bureau_vote: boolean;
  status: string;
  submitted_by: string;
  assigned_to: string | null;
  due_at: string | null;
  created_at: string;
};

type CaseEvent = {
  id: string;
  case_id: string;
  action: string;
  previous_status: string | null;
  new_status: string;
  motive: string | null;
  created_at: string;
};

type ProfileRow = { id: string; display_name: string };

const caseStatusLabels: Record<string, string> = {
  soumis: "Soumis",
  en_examen: "En examen",
  complement_demande: "Complément demandé",
  transmis_bureau: "Transmis au bureau",
  approuve: "Approuvé",
  rejete: "Rejeté",
  clos: "Clôturé",
};

const eventLabels: Record<string, string> = {
  submitted: "Dossier soumis",
  start_review: "Examen démarré",
  request_complement: "Complément demandé",
  transmit_board: "Transmis au bureau",
  approve: "Dossier approuvé",
  reject: "Dossier rejeté",
  close: "Dossier clôturé",
  assign: "Responsable mis à jour",
};

const errorMessages: Record<string, string> = {
  access: "Votre accès à cette organisation n’est plus actif.",
  invalid: "Certaines informations sont invalides. Vérifiez le dossier puis réessayez.",
  save: "Le dossier n’a pas pu être enregistré. Vérifiez les données et vos droits.",
  transition: "L’action n’a pas été appliquée. Vérifiez l’état du dossier et les règles de décision collective.",
};

export default async function PresidencyCasesPage({
  searchParams,
}: {
  searchParams: Promise<{
    organizationId?: string;
    status?: string;
    urgency?: string;
    sourceType?: string;
    sourceId?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const access = await getPresidencySpace(params.organizationId);
  if (access.error || !access.space) return <PresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;

  const supabase = await createSupabaseServerClient();
  let casesQuery = supabase
    .schema("governance")
    .from("arbitration_cases")
    .select("id, case_reference, category, source_type, source_id, title, summary, urgency, requires_bureau_vote, status, submitted_by, assigned_to, due_at, created_at")
    .eq("organization_id", space.scopeId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  if (params.status && Object.hasOwn(caseStatusLabels, params.status)) {
    casesQuery = casesQuery.eq("status", params.status);
  }
  if (params.urgency && ["normal", "high", "urgent"].includes(params.urgency)) {
    casesQuery = casesQuery.eq("urgency", params.urgency);
  }

  const [{ data: caseRows, error: casesError }, { data: profiles, error: profilesError }] = await Promise.all([
    casesQuery,
    supabase
      .schema("identity")
      .from("profiles")
      .select("id, display_name")
      .eq("organization_id", space.scopeId)
      .is("deleted_at", null)
      .order("display_name", { ascending: true })
      .limit(200),
  ]);
  const cases = (caseRows ?? []) as CaseRow[];
  const profileRows = (profiles ?? []) as ProfileRow[];
  const profileNames = new Map(profileRows.map((profile) => [profile.id, profile.display_name]));
  const caseIds = cases.map((item) => item.id);
  let events: CaseEvent[] = [];
  let eventsError = false;
  if (!casesError && caseIds.length) {
    const result = await supabase
      .schema("governance")
      .from("arbitration_case_events")
      .select("id, case_id, action, previous_status, new_status, motive, created_at")
      .in("case_id", caseIds)
      .order("created_at", { ascending: true });
    eventsError = Boolean(result.error);
    events = (result.data ?? []) as CaseEvent[];
  }

  const sourceTypes = ["governance_decision", "project", "edition", "financial_transaction", "expense_request", "other"];
  const initialSourceType = sourceTypes.includes(params.sourceType ?? "") ? params.sourceType! : "other";
  const initialSourceId = isUuid(params.sourceId ?? "") ? params.sourceId! : "";
  const message = errorMessages[params.error ?? ""];

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <PageTop organizationId={space.scopeId} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PresidencyPageHeading
          eyebrow="PRE-02 · Arbitrage"
          title="Dossiers et demandes d’explication"
          description={`Registre de suivi pour ${space.scopeLabel}. Les décisions de gouvernance restent soumises au vote collectif prévu.`}
        />
        <PresidencyNavigation organizationId={space.scopeId} activePath="/dashboard/presidency/cases" />

        {message && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
        {(casesError || profilesError || eventsError) && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Le registre, les responsables ou son historique n’ont pas pu être chargés complètement. Les actions sont masquées jusqu’au rétablissement des données.
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
          <section className="space-y-4">
            <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <input type="hidden" name="organizationId" value={space.scopeId} />
              <label className="grid gap-1 text-sm font-semibold">
                Statut
                <select name="status" defaultValue={params.status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                  <option value="">Tous les statuts</option>
                  {Object.entries(caseStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Priorité
                <select name="urgency" defaultValue={params.urgency ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
                  <option value="">Toutes</option>
                  <option value="normal">Normale</option>
                  <option value="high">Haute</option>
                  <option value="urgent">Urgente</option>
                </select>
              </label>
              <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">Filtrer</button>
            </form>

            {casesError ? <LoadError /> : cases.length ? cases.map((item) => {
              const itemEvents = events.filter((event) => event.case_id === item.id);
              return (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-green-800">{item.case_reference} · {item.category.replaceAll("_", " ")}</p>
                        <h2 className="mt-1 text-lg font-bold">{item.title}</h2>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{caseStatusLabels[item.status] ?? item.status}</span>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span>Priorité : {item.urgency}</span>
                      <span>Responsable : {item.assigned_to ? profileNames.get(item.assigned_to) ?? "Compte indisponible" : "Non attribué"}</span>
                      <span>Échéance : {item.due_at ? new Date(item.due_at).toLocaleString("fr-FR") : "Non définie"}</span>
                      <span>Référence liée : {item.source_type.replaceAll("_", " ")}{item.source_id ? ` · ${item.source_id}` : ""}</span>
                    </div>
                    {item.requires_bureau_vote && (
                      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                        Décision collective requise : ce dossier ne peut pas être approuvé ni rejeté individuellement.
                      </p>
                    )}
                  </div>
                  {!casesError && !eventsError && !profilesError && (
                    <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1fr]">
                      <div>
                        <h3 className="text-sm font-bold">Actions autorisées</h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(item.status === "soumis" || item.status === "complement_demande") && (
                            <TransitionForm caseId={item.id} organizationId={space.scopeId} action="start_review" label="Commencer l’examen" />
                          )}
                          {item.status === "en_examen" && (
                            <>
                              <TransitionForm caseId={item.id} organizationId={space.scopeId} action="request_complement" label="Demander un complément" requireMotive />
                              <TransitionForm caseId={item.id} organizationId={space.scopeId} action="transmit_board" label="Transmettre au bureau" />
                              {!item.requires_bureau_vote && (
                                <>
                                  <TransitionForm caseId={item.id} organizationId={space.scopeId} action="approve" label="Approuver" />
                                  <TransitionForm caseId={item.id} organizationId={space.scopeId} action="reject" label="Rejeter" requireMotive />
                                </>
                              )}
                            </>
                          )}
                          {["approuve", "rejete", "transmis_bureau"].includes(item.status) && (
                            <TransitionForm caseId={item.id} organizationId={space.scopeId} action="close" label="Clôturer" />
                          )}
                        </div>
                        {item.status !== "clos" && (
                          <form action="/dashboard/presidency/actions" method="post" className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
                            <input type="hidden" name="intent" value="transition" />
                            <input type="hidden" name="action" value="assign" />
                            <input type="hidden" name="caseId" value={item.id} />
                            <input type="hidden" name="organizationId" value={space.scopeId} />
                            <input type="hidden" name="returnPath" value="/dashboard/presidency/cases" />
                            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                            <select name="assignedTo" required className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                              <option value="">Attribuer à…</option>
                              {profileRows.map((profile) => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}
                            </select>
                            <button className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold hover:bg-slate-100">Attribuer</button>
                          </form>
                        )}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold">Historique horodaté</h3>
                        {itemEvents.length ? (
                          <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                            {itemEvents.map((event) => (
                              <li key={event.id} className="text-sm">
                                <p className="font-semibold">{eventLabels[event.action] ?? event.action} · {caseStatusLabels[event.new_status] ?? event.new_status}</p>
                                <p className="mt-1 text-xs text-slate-500">{new Date(event.created_at).toLocaleString("fr-FR")}</p>
                                {event.motive && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{event.motive}</p>}
                              </li>
                            ))}
                          </ol>
                        ) : <p className="mt-2 text-sm text-slate-500">Aucun événement visible.</p>}
                      </div>
                    </div>
                  )}
                </article>
              );
            }) : <EmptyState label="Aucun dossier ne correspond aux filtres." />}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold">Créer un dossier</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">La création est journalisée et idempotente. Une décision de gouvernance liée reste soumise au bureau.</p>
            {casesError || profilesError ? (
              <p className="mt-4 text-sm text-red-700">Le formulaire est indisponible tant que les données de contrôle ne sont pas accessibles.</p>
            ) : (
              <form action="/dashboard/presidency/actions" method="post" className="mt-4 grid gap-3">
                <input type="hidden" name="intent" value="create" />
                <input type="hidden" name="organizationId" value={space.scopeId} />
                <input type="hidden" name="returnPath" value="/dashboard/presidency/cases" />
                <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                <label className="grid gap-1 text-sm font-semibold">Catégorie
                  <select name="category" required className="rounded-lg border border-slate-300 px-3 py-2">
                    <option value="institutional">Institutionnel</option>
                    <option value="decision">Décision</option>
                    <option value="project_blocker">Blocage de projet</option>
                    <option value="financial_review">Examen financier</option>
                    <option value="other">Autre</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">Type de référence
                  <select name="sourceType" defaultValue={initialSourceType} className="rounded-lg border border-slate-300 px-3 py-2">
                    {sourceTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">Identifiant de la référence (facultatif pour « autre »)
                  <input name="sourceId" defaultValue={initialSourceId} inputMode="text" className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Objet
                  <input name="title" minLength={5} maxLength={160} required className="rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Résumé et éléments de contexte
                  <textarea name="summary" minLength={10} maxLength={4000} required rows={5} className="rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-semibold">Priorité
                    <select name="urgency" className="rounded-lg border border-slate-300 px-3 py-2">
                      <option value="normal">Normale</option>
                      <option value="high">Haute</option>
                      <option value="urgent">Urgente</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">Échéance
                    <input type="datetime-local" name="dueAt" className="rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                </div>
                <label className="grid gap-1 text-sm font-semibold">Responsable
                  <select name="assignedTo" defaultValue="" className="rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">Non attribué</option>
                    {profileRows.map((profile) => <option key={profile.id} value={profile.id}>{profile.display_name}</option>)}
                  </select>
                </label>
                <button className="mt-1 rounded-lg bg-green-800 px-4 py-3 text-sm font-bold text-white hover:bg-green-900">Soumettre le dossier</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function PageTop({ organizationId }: { organizationId: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href={`/dashboard/space?role=PRES&scope=organization&id=${encodeURIComponent(organizationId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Présidence</Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Déconnexion</button>
        </form>
      </div>
    </header>
  );
}

function TransitionForm({
  caseId,
  organizationId,
  action,
  label,
  requireMotive = false,
}: {
  caseId: string;
  organizationId: string;
  action: string;
  label: string;
  requireMotive?: boolean;
}) {
  return (
    <form action="/dashboard/presidency/actions" method="post" className="inline-flex flex-wrap gap-2">
      <input type="hidden" name="intent" value="transition" />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="caseId" value={caseId} />
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="returnPath" value="/dashboard/presidency/cases" />
      <input type="hidden" name="idempotencyKey" value={randomUUID()} />
      {requireMotive && <input name="motive" required minLength={3} placeholder="Motif obligatoire" aria-label="Motif" className="min-w-36 rounded-lg border border-slate-300 px-3 py-2 text-xs" />}
      <button className="rounded-lg border border-green-800 px-3 py-2 text-xs font-bold text-green-900 hover:bg-green-50">{label}</button>
    </form>
  );
}

function EmptyState({ label }: { label: string }) {
  return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">{label}</p>;
}

function LoadError() {
  return <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">Le registre n’a pas pu être chargé.</p>;
}
