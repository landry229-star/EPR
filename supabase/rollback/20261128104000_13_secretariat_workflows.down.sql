begin;

drop function if exists communication.manage_parent_request(uuid,uuid,text,uuid,text,uuid);
drop function if exists documents.manage_archive_document(uuid,uuid,text,text,uuid);
drop function if exists documents.add_archive_version(uuid,uuid,text,bigint,text,text,uuid);
drop function if exists documents.create_archive_document(uuid,text,text,text,text,uuid);
drop function if exists governance.manage_decision(uuid,uuid,uuid,text,text,text,uuid,timestamptz,text,uuid);
drop function if exists governance.save_minutes(uuid,uuid,text,text,uuid);
drop function if exists governance.manage_meeting(uuid,uuid,text,text,text,timestamptz,text,text,uuid[],uuid);

drop policy if exists epr_documents_sg_organization_read on storage.objects;
drop policy if exists epr_documents_sg_organization_insert on storage.objects;
drop policy if exists epr_documents_sg_orphan_delete on storage.objects;
drop policy if exists documents_archive_events_sg_read on documents.archive_events;
drop policy if exists document_versions_sg_organization_read on documents.document_versions;
drop policy if exists documents_sg_organization_read on documents.documents;
drop policy if exists communication_parent_request_events_sg_read on communication.parent_request_events;
drop policy if exists communication_parent_requests_sg_read on communication.parent_requests;
drop policy if exists governance_meeting_events_sg_read on governance.meeting_events;
drop policy if exists governance_decision_events_sg_read on governance.decision_events;
drop policy if exists governance_decisions_sg_read on governance.decisions;
drop policy if exists governance_minutes_versions_sg_read on governance.minutes_versions;
drop policy if exists governance_meeting_participants_sg_read on governance.meeting_participants;

drop table if exists communication.parent_request_events;
drop table if exists documents.archive_events;
drop table if exists governance.decision_events;
drop table if exists governance.meeting_events;

alter table documents.documents drop constraint if exists documents_confidentiality_check;
alter table documents.documents drop column if exists confidentiality, drop column if exists description, drop column if exists organization_id;
alter table communication.parent_requests drop column if exists organization_id;
alter table communication.parent_requests drop constraint if exists communication_parent_request_status_check;
alter table communication.parent_requests add constraint communication_parent_request_status_check check (status in ('recu','en_traitement','traite','rejete'));
alter table governance.minutes_versions drop column if exists save_action, drop column if exists idempotency_key;
drop index if exists governance.governance_minutes_versions_idempotency_idx;
alter table governance.decisions drop constraint if exists governance_decision_execution_status_check;
alter table governance.decisions drop column if exists executed_at, drop column if exists execution_evidence, drop column if exists execution_status, drop column if exists due_at, drop column if exists assigned_to, drop column if exists reference;
alter table governance.meetings drop constraint if exists meetings_status_check;
alter table governance.meetings add constraint meetings_status_check check (status in ('preparee','convoquee','tenue','cloturee','archivee'));
alter table governance.meetings drop column if exists agenda, drop column if exists location;

commit;
