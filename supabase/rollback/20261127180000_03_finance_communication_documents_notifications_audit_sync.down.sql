begin;

drop table if exists sync.sync_conflicts cascade;
drop table if exists sync.sync_operations cascade;
drop table if exists sync.devices cascade;
drop table if exists audit.audit_logs cascade;
drop table if exists notifications.notification_outbox cascade;
drop table if exists notifications.notifications cascade;
drop table if exists documents.validation_requests cascade;
drop table if exists documents.document_versions cascade;
drop table if exists documents.documents cascade;
drop table if exists communication.parent_requests cascade;
drop table if exists communication.message_versions cascade;
drop table if exists communication.messages cascade;
drop table if exists communication.threads cascade;
drop table if exists communication.spaces cascade;
drop table if exists finance.refunds cascade;
drop table if exists finance.cash_advances cascade;
drop table if exists finance.expenses cascade;
drop table if exists finance.expense_requests cascade;
drop table if exists finance.receipts cascade;
drop table if exists finance.payments cascade;
drop table if exists finance.financial_transactions cascade;

drop schema if exists sync cascade;
drop schema if exists audit cascade;
drop schema if exists notifications cascade;
drop schema if exists documents cascade;
drop schema if exists communication cascade;
drop schema if exists finance cascade;

commit;
