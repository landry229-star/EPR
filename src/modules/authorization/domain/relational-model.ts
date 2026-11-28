export type Cardinality = "1:1" | "1:N" | "N:N";

export interface RelationDefinition {
  from: string;
  to: string;
  cardinality: Cardinality;
  linkEntity?: string;
  deleteBehavior: "restrict" | "cascade" | "soft-delete";
  sourceOfTruth: string;
}

export interface EntityDefinition {
  entity: string;
  lot:
    | "core"
    | "identity"
    | "projects"
    | "students"
    | "pedagogy"
    | "hr"
    | "attendance"
    | "finance"
    | "governance"
    | "communication"
    | "documents"
    | "notifications"
    | "audit"
    | "sync";
  primaryKey: "uuid";
  businessKey?: string;
  softDelete: boolean;
  sourceOfTruth: readonly string[];
}

export const firstLotEntities: readonly EntityDefinition[] = [
  { entity: "core.organization", lot: "core", primaryKey: "uuid", businessKey: "slug", softDelete: true, sourceOfTruth: ["organization profile and configuration"] },
  { entity: "identity.profile", lot: "identity", primaryKey: "uuid", businessKey: "supabase_auth_user_id", softDelete: true, sourceOfTruth: ["auth identity", "applicative profile"] },
  { entity: "identity.user_role", lot: "identity", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["role, scope and validity period"] },
  { entity: "identity.guardian_link_request", lot: "identity", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["verification and guardian-link status"] },
  { entity: "projects.project", lot: "projects", primaryKey: "uuid", businessKey: "reference by organization", softDelete: true, sourceOfTruth: ["project configuration"] },
  { entity: "projects.edition", lot: "projects", primaryKey: "uuid", businessKey: "edition reference by project", softDelete: true, sourceOfTruth: ["edition lifecycle and snapshot"] },
  { entity: "projects.group", lot: "projects", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["group composition"] },
  { entity: "projects.group_member", lot: "projects", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["student membership in edition group"] },
  { entity: "students.student", lot: "students", primaryKey: "uuid", businessKey: "registration_number per organization", softDelete: true, sourceOfTruth: ["central student dossier"] },
  { entity: "students.registration", lot: "students", primaryKey: "uuid", businessKey: "registration reference by edition", softDelete: true, sourceOfTruth: ["student inscription to edition"] },
  { entity: "students.guardian", lot: "students", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["verified responsible person"] },
  { entity: "students.student_guardian", lot: "students", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["verified link and authority for an adult/student pair"] },
];

export const firstLotRelations: readonly RelationDefinition[] = [
  { from: "identity.profile", to: "identity.user_role", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "identity.user_role" },
  { from: "core.organization", to: "identity.profile", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "identity.profile" },
  { from: "core.organization", to: "projects.project", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "projects.project" },
  { from: "projects.project", to: "projects.edition", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "projects.edition" },
  { from: "projects.edition", to: "projects.group", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "projects.group" },
  { from: "students.student", to: "students.registration", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "students.registration" },
  { from: "projects.edition", to: "students.registration", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "students.registration" },
  { from: "projects.group", to: "students.student", cardinality: "N:N", linkEntity: "projects.group_member", deleteBehavior: "soft-delete", sourceOfTruth: "projects.group_member" },
  { from: "students.student", to: "students.guardian", cardinality: "N:N", linkEntity: "students.student_guardian", deleteBehavior: "soft-delete", sourceOfTruth: "students.student_guardian" },
  { from: "students.guardian", to: "identity.guardian_link_request", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "identity.guardian_link_request" },
];

export const secondLotEntities: readonly EntityDefinition[] = [
  { entity: "pedagogy.assessment", lot: "pedagogy", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["assessment definition in edition and group"] },
  { entity: "pedagogy.assessment_result", lot: "pedagogy", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["individual assessment result and version"] },
  { entity: "pedagogy.report_card", lot: "pedagogy", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["published report card snapshot"] },
  { entity: "hr.instructor", lot: "hr", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["instructor operational dossier"] },
  { entity: "hr.instructor_assignment", lot: "hr", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["bounded instructor assignment"] },
  { entity: "hr.instructor_assignment_history", lot: "hr", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["assignment lifecycle history"] },
  { entity: "attendance.session", lot: "attendance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["planned attendance session"] },
  { entity: "attendance.attendance_record", lot: "attendance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["active attendance status for participant/session"] },
  { entity: "attendance.justification", lot: "attendance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["absence or delay justification and review"] },
  { entity: "attendance.record_history", lot: "attendance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["old and corrected attendance values"] },
  { entity: "finance.financial_transaction", lot: "finance", primaryKey: "uuid", businessKey: "transaction reference per edition", softDelete: true, sourceOfTruth: ["central journal of financial movements"] },
  { entity: "finance.payment", lot: "finance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["payment operation and validation status"] },
  { entity: "finance.receipt", lot: "finance", primaryKey: "uuid", businessKey: "receipt number per edition", softDelete: true, sourceOfTruth: ["official receipt number and payment link"] },
  { entity: "finance.expense_request", lot: "finance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["expense request and written approvals"] },
  { entity: "finance.expense", lot: "finance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["executed expense linked to approval and transaction"] },
];

export const secondLotRelations: readonly RelationDefinition[] = [
  { from: "projects.edition", to: "pedagogy.assessment", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "pedagogy.assessment" },
  { from: "projects.group", to: "pedagogy.assessment", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "pedagogy.assessment" },
  { from: "pedagogy.assessment", to: "pedagogy.assessment_result", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "pedagogy.assessment_result" },
  { from: "students.registration", to: "pedagogy.assessment_result", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "pedagogy.assessment_result" },
  { from: "students.registration", to: "pedagogy.report_card", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "pedagogy.report_card" },
  { from: "identity.profile", to: "hr.instructor", cardinality: "1:1", deleteBehavior: "restrict", sourceOfTruth: "hr.instructor" },
  { from: "projects.edition", to: "hr.instructor_assignment", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "hr.instructor_assignment" },
  { from: "hr.instructor", to: "hr.instructor_assignment", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "hr.instructor_assignment" },
  { from: "hr.instructor_assignment", to: "hr.instructor_assignment_history", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "hr.instructor_assignment_history" },
  { from: "projects.edition", to: "attendance.session", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "attendance.session" },
  { from: "attendance.session", to: "attendance.attendance_record", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "attendance.attendance_record" },
  { from: "attendance.attendance_record", to: "attendance.justification", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "attendance.justification" },
  { from: "attendance.attendance_record", to: "attendance.record_history", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "attendance.record_history" },
  { from: "students.registration", to: "finance.payment", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "finance.payment" },
  { from: "finance.payment", to: "finance.financial_transaction", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "finance.financial_transaction" },
  { from: "finance.payment", to: "finance.receipt", cardinality: "1:1", deleteBehavior: "restrict", sourceOfTruth: "finance.receipt" },
  { from: "finance.expense_request", to: "finance.expense", cardinality: "1:1", deleteBehavior: "restrict", sourceOfTruth: "finance.expense" },
  { from: "finance.expense", to: "finance.financial_transaction", cardinality: "1:1", deleteBehavior: "restrict", sourceOfTruth: "finance.financial_transaction" },
];

export const finalLotEntities: readonly EntityDefinition[] = [
  { entity: "governance.meeting", lot: "governance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["meeting agenda and proceedings"] },
  { entity: "governance.minutes", lot: "governance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["validated institutional minutes"] },
  { entity: "governance.minutes_version", lot: "governance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["minutes version history"] },
  { entity: "governance.vote", lot: "governance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["scrutiny definition and result"] },
  { entity: "governance.vote_participation", lot: "governance", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["participant proof without secret ballot choice"] },
  { entity: "communication.space", lot: "communication", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["audience and project communication space"] },
  { entity: "communication.thread", lot: "communication", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["thread state and participants"] },
  { entity: "communication.message", lot: "communication", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["current moderated message"] },
  { entity: "communication.message_version", lot: "communication", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["message edit history"] },
  { entity: "communication.parent_request", lot: "communication", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["parent request assignment and resolution"] },
  { entity: "documents.document", lot: "documents", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["document metadata and current state"] },
  { entity: "documents.document_version", lot: "documents", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["stored file version and SHA-256"] },
  { entity: "documents.validation_request", lot: "documents", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["document validation workflow"] },
  { entity: "notifications.notification", lot: "notifications", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["recipient notification state"] },
  { entity: "notifications.notification_outbox", lot: "notifications", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["transactional idempotent delivery queue"] },
  { entity: "audit.audit_log", lot: "audit", primaryKey: "uuid", softDelete: false, sourceOfTruth: ["immutable sensitive action trace"] },
  { entity: "sync.device", lot: "sync", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["authorized and revocable device"] },
  { entity: "sync.sync_operation", lot: "sync", primaryKey: "uuid", businessKey: "client_operation_id", softDelete: true, sourceOfTruth: ["offline command and server outcome"] },
  { entity: "sync.sync_conflict", lot: "sync", primaryKey: "uuid", softDelete: true, sourceOfTruth: ["detected conflict and resolution"] },
];

export const finalLotRelations: readonly RelationDefinition[] = [
  { from: "identity.profile", to: "governance.meeting", cardinality: "N:N", linkEntity: "governance.meeting_participant", deleteBehavior: "soft-delete", sourceOfTruth: "governance.meeting_participant" },
  { from: "governance.meeting", to: "governance.minutes", cardinality: "1:1", deleteBehavior: "restrict", sourceOfTruth: "governance.minutes" },
  { from: "governance.minutes", to: "governance.minutes_version", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "governance.minutes_version" },
  { from: "governance.meeting", to: "governance.vote", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "governance.vote" },
  { from: "governance.vote", to: "governance.vote_participation", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "governance.vote_participation" },
  { from: "projects.edition", to: "communication.space", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "communication.space" },
  { from: "communication.space", to: "communication.thread", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "communication.thread" },
  { from: "communication.thread", to: "communication.message", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "communication.message" },
  { from: "communication.message", to: "communication.message_version", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "communication.message_version" },
  { from: "identity.profile", to: "communication.parent_request", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "communication.parent_request" },
  { from: "documents.document", to: "documents.document_version", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "documents.document_version" },
  { from: "documents.document", to: "documents.validation_request", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "documents.validation_request" },
  { from: "identity.profile", to: "notifications.notification", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "notifications.notification" },
  { from: "notifications.notification", to: "notifications.notification_outbox", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "notifications.notification_outbox" },
  { from: "identity.profile", to: "audit.audit_log", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "audit.audit_log" },
  { from: "identity.profile", to: "sync.device", cardinality: "1:N", deleteBehavior: "soft-delete", sourceOfTruth: "sync.device" },
  { from: "sync.device", to: "sync.sync_operation", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "sync.sync_operation" },
  { from: "sync.sync_operation", to: "sync.sync_conflict", cardinality: "1:N", deleteBehavior: "restrict", sourceOfTruth: "sync.sync_conflict" },
];

export const consolidatedEntities: readonly EntityDefinition[] = [
  ...firstLotEntities,
  ...secondLotEntities,
  ...finalLotEntities,
];

export const consolidatedRelations: readonly RelationDefinition[] = [
  ...firstLotRelations,
  ...secondLotRelations,
  ...finalLotRelations,
];

export interface DanglingRelation {
  relation: RelationDefinition;
  missingEntity: string;
}

export function findDanglingRelations(
  entities: readonly EntityDefinition[],
  relations: readonly RelationDefinition[],
): readonly DanglingRelation[] {
  const names = new Set(entities.map((entity) => entity.entity));
  const dangling: DanglingRelation[] = [];

  for (const relation of relations) {
    if (!names.has(relation.from)) {
      dangling.push({ relation, missingEntity: relation.from });
    }
    if (!names.has(relation.to)) {
      dangling.push({ relation, missingEntity: relation.to });
    }
  }

  return dangling;
}

export function findMissingLinkEntities(relations: readonly RelationDefinition[]): readonly RelationDefinition[] {
  return relations.filter((relation) => relation.cardinality === "N:N" && !relation.linkEntity);
}

export function findDuplicateEntityNames(entities: readonly EntityDefinition[]): readonly string[] {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const entity of entities) {
    if (seen.has(entity.entity)) {
      duplicate.add(entity.entity);
    }
    seen.add(entity.entity);
  }
  return [...duplicate];
}
