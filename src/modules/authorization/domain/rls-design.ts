export type RLSAccess = "select" | "insert" | "update" | "delete";

export interface UniqueConstraint {
  entity: string;
  columns: readonly string[];
  scope: string;
  reason: string;
}

export interface RLSPolicy {
  entity: string;
  operation: RLSAccess;
  principal: "authenticated";
  rule: string;
  denyByDefault: true;
}

export const uniqueConstraints: readonly UniqueConstraint[] = [
  { entity: "identity.profile", columns: ["auth_user_id"], scope: "global", reason: "One applicative profile per Supabase Auth account" },
  { entity: "identity.user_role", columns: ["profile_id", "role_code", "scope_type", "scope_id", "valid_from"], scope: "scope", reason: "Prevent duplicate role assignment at the same validity start" },
  { entity: "projects.project", columns: ["organization_id", "reference"], scope: "organization", reason: "Stable project reference within organization" },
  { entity: "projects.edition", columns: ["project_id", "reference"], scope: "project", reason: "Stable edition reference within project" },
  { entity: "projects.group_member", columns: ["group_id", "student_registration_id", "valid_from"], scope: "group", reason: "Prevent duplicate active group membership" },
  { entity: "students.student", columns: ["organization_id", "registration_number"], scope: "organization", reason: "Unique student number within organization" },
  { entity: "students.student_guardian", columns: ["student_id", "guardian_profile_id", "status"], scope: "student", reason: "At most one active guardian link by status rules" },
  { entity: "students.registration", columns: ["edition_id", "student_id"], scope: "edition", reason: "One student dossier cannot have duplicate active edition registration" },
  { entity: "pedagogy.assessment_result", columns: ["assessment_id", "registration_id", "version"], scope: "assessment", reason: "One result version per student and assessment" },
  { entity: "hr.instructor_assignment", columns: ["instructor_id", "edition_id", "scope_type", "scope_id", "valid_from"], scope: "edition or group", reason: "Prevent duplicate bounded assignment" },
  { entity: "attendance.attendance_record", columns: ["session_id", "participant_type", "participant_id"], scope: "session", reason: "One active attendance record per participant and session" },
  { entity: "finance.financial_transaction", columns: ["edition_id", "transaction_reference"], scope: "edition", reason: "Unique financial journal reference in edition" },
  { entity: "finance.receipt", columns: ["edition_id", "receipt_number"], scope: "edition", reason: "Unique official receipt number in edition" },
  { entity: "governance.vote_participation", columns: ["vote_id", "elector_profile_id"], scope: "vote", reason: "One participation record per elector without storing secret choice" },
  { entity: "communication.parent_request", columns: ["idempotency_key"], scope: "organization", reason: "Prevent duplicate parent request submission" },
  { entity: "notifications.notification_outbox", columns: ["event_id", "recipient_profile_id", "channel"], scope: "event", reason: "Idempotent notification delivery queue" },
  { entity: "sync.sync_operation", columns: ["device_id", "client_operation_id"], scope: "device", reason: "One server outcome per offline UUID operation" },
];

export const rlsPolicies: readonly RLSPolicy[] = [
  { entity: "identity.profile", operation: "select", principal: "authenticated", rule: "own profile or authorized institutional scope", denyByDefault: true },
  { entity: "identity.user_role", operation: "select", principal: "authenticated", rule: "own role or authorized role-administration scope", denyByDefault: true },
  { entity: "students.student", operation: "select", principal: "authenticated", rule: "administration scope or verified responsible guardian", denyByDefault: true },
  { entity: "students.registration", operation: "select", principal: "authenticated", rule: "edition scope or verified guardian for linked child", denyByDefault: true },
  { entity: "projects.edition", operation: "update", principal: "authenticated", rule: "explicit project/edition permission and permitted transition state", denyByDefault: true },
  { entity: "pedagogy.assessment_result", operation: "select", principal: "authenticated", rule: "affected instructor, organizer, or published verified parent relation", denyByDefault: true },
  { entity: "hr.instructor_assignment", operation: "select", principal: "authenticated", rule: "organizer or instructor own active bounded assignment", denyByDefault: true },
  { entity: "attendance.attendance_record", operation: "insert", principal: "authenticated", rule: "current bureau role or authorized offline operation", denyByDefault: true },
  { entity: "attendance.attendance_record", operation: "update", principal: "authenticated", rule: "authorized correction with motive and audit history", denyByDefault: true },
  { entity: "finance.financial_transaction", operation: "insert", principal: "authenticated", rule: "server-only accounting workflow with explicit finance role", denyByDefault: true },
  { entity: "finance.financial_transaction", operation: "update", principal: "authenticated", rule: "never direct client update; correction via controlled workflow", denyByDefault: true },
  { entity: "finance.expense", operation: "insert", principal: "authenticated", rule: "Treasurer only after President and Secretary General approvals", denyByDefault: true },
  { entity: "documents.document", operation: "select", principal: "authenticated", rule: "explicit linked business relation and document access grant", denyByDefault: true },
  { entity: "communication.parent_request", operation: "select", principal: "authenticated", rule: "own request or assigned administrative actor", denyByDefault: true },
  { entity: "notifications.notification", operation: "select", principal: "authenticated", rule: "recipient_profile_id equals authenticated profile", denyByDefault: true },
  { entity: "audit.audit_log", operation: "update", principal: "authenticated", rule: "always deny", denyByDefault: true },
  { entity: "audit.audit_log", operation: "delete", principal: "authenticated", rule: "always deny", denyByDefault: true },
  { entity: "sync.sync_operation", operation: "insert", principal: "authenticated", rule: "own authorized device and valid offline command UUID", denyByDefault: true },
];

export function findRLSDenyRuleViolations(
  policies: readonly RLSPolicy[],
): readonly RLSPolicy[] {
  return policies.filter((policy) => policy.denyByDefault !== true);
}
