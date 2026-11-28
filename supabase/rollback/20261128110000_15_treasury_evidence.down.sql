begin;

do $$
begin
  if exists (select 1 from finance.evidence_documents) then
    raise exception 'Cannot roll back Treasury evidence while linked documents exist';
  end if;
end;
$$;

drop function if exists finance.add_financial_evidence_version(uuid,uuid,text,bigint,text,text,uuid);
drop function if exists finance.create_financial_evidence_document(uuid,text,uuid,text,text,uuid);

drop policy if exists finance_evidence_storage_orphan_delete on storage.objects;
drop policy if exists finance_evidence_storage_insert on storage.objects;
drop policy if exists finance_evidence_storage_scoped_read on storage.objects;
drop policy if exists finance_evidence_versions_scoped_read on documents.document_versions;
drop policy if exists finance_evidence_documents_document_read on documents.documents;
drop policy if exists finance_evidence_documents_scoped_read on finance.evidence_documents;

drop table if exists finance.evidence_documents;

commit;
