begin;

create table finance.evidence_documents (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references projects.editions(id),
  entity_type text not null,
  entity_id uuid not null,
  document_id uuid not null unique references documents.documents(id),
  uploaded_by uuid not null references identity.profiles(id),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  constraint finance_evidence_entity_check check (entity_type in ('expense','advance','closure'))
);

create index finance_evidence_entity_idx
  on finance.evidence_documents(edition_id, entity_type, entity_id, created_at desc);

alter table finance.evidence_documents enable row level security;
grant select on finance.evidence_documents to authenticated;

create policy finance_evidence_documents_scoped_read
on finance.evidence_documents for select to authenticated
using (
  identity.has_role('TG','edition',edition_id)
  or identity.has_role('PRES','edition',edition_id)
  or identity.has_role('SG','edition',edition_id)
  or identity.has_role('VP','edition',edition_id)
);

create policy finance_evidence_documents_document_read
on documents.documents for select to authenticated
using (
  confidentiality='finance'
  and exists (
    select 1 from finance.evidence_documents evidence
    where evidence.document_id=documents.documents.id
      and (
        identity.has_role('TG','edition',evidence.edition_id)
        or identity.has_role('PRES','edition',evidence.edition_id)
        or identity.has_role('SG','edition',evidence.edition_id)
        or identity.has_role('VP','edition',evidence.edition_id)
      )
  )
);

create policy finance_evidence_versions_scoped_read
on documents.document_versions for select to authenticated
using (
  exists (
    select 1 from finance.evidence_documents evidence
    where evidence.document_id=documents.document_versions.document_id
      and (
        identity.has_role('TG','edition',evidence.edition_id)
        or identity.has_role('PRES','edition',evidence.edition_id)
        or identity.has_role('SG','edition',evidence.edition_id)
        or identity.has_role('VP','edition',evidence.edition_id)
      )
  )
);

create policy finance_evidence_storage_scoped_read
on storage.objects for select to authenticated
using (
  bucket_id='epr-documents'
  and exists (
    select 1
    from documents.document_versions version
    join finance.evidence_documents evidence on evidence.document_id=version.document_id
    where version.storage_path=storage.objects.name
      and (
        identity.has_role('TG','edition',evidence.edition_id)
        or identity.has_role('PRES','edition',evidence.edition_id)
        or identity.has_role('SG','edition',evidence.edition_id)
        or identity.has_role('VP','edition',evidence.edition_id)
      )
  )
);

create policy finance_evidence_storage_insert
on storage.objects for insert to authenticated
with check (
  bucket_id='epr-documents'
  and exists (
    select 1
    from finance.evidence_documents evidence
    join documents.documents document on document.id=evidence.document_id
    where storage.objects.name like
        'edition/'||evidence.edition_id::text||'/finance/'||evidence.document_id::text||'/%'
      and document.confidentiality='finance'
      and identity.has_role('TG','edition',evidence.edition_id)
  )
);

create policy finance_evidence_storage_orphan_delete
on storage.objects for delete to authenticated
using (
  bucket_id='epr-documents'
  and exists (
    select 1
    from finance.evidence_documents evidence
    where storage.objects.name like
        'edition/'||evidence.edition_id::text||'/finance/'||evidence.document_id::text||'/%'
      and identity.has_role('TG','edition',evidence.edition_id)
      and not exists (
        select 1 from documents.document_versions version
        where version.storage_path=storage.objects.name
      )
  )
);

create or replace function finance.create_financial_evidence_document(
  target_edition_id uuid,
  target_entity_type text,
  target_entity_id uuid,
  target_name text,
  target_description text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, documents, identity, projects, audit
as $$
declare
  actor_profile_id uuid;
  organization_id uuid;
  document_id uuid;
  payload jsonb;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('TG','edition',target_edition_id) then
    raise exception 'Accès Trésorerie et clé idempotence requis.' using errcode = '42501';
  end if;
  if target_entity_type not in ('expense','advance','closure')
     or length(btrim(coalesce(target_name,''))) not between 2 and 180
     or length(btrim(coalesce(target_description,''))) > 2000 then
    raise exception 'Métadonnées de justificatif invalides.' using errcode = '22023';
  end if;
  if (target_entity_type='expense' and not exists (
        select 1 from finance.expense_requests request
        where request.id=target_entity_id and request.edition_id=target_edition_id
      ))
     or (target_entity_type='advance' and not exists (
        select 1 from finance.cash_advances advance
        where advance.id=target_entity_id and advance.edition_id=target_edition_id
      ))
     or (target_entity_type='closure' and not exists (
        select 1 from finance.period_closures closure
        where closure.id=target_entity_id and closure.edition_id=target_edition_id
      )) then
    raise exception 'Opération financière hors périmètre.' using errcode = '42501';
  end if;
  select project.organization_id into organization_id
  from projects.editions edition
  join projects.projects project on project.id=edition.project_id
  where edition.id=target_edition_id and edition.deleted_at is null and project.deleted_at is null;
  if organization_id is null then
    raise exception 'Édition financière indisponible.' using errcode = '42501';
  end if;

  payload := jsonb_build_object(
    'edition_id',target_edition_id,'entity_type',target_entity_type,'entity_id',target_entity_id,
    'name',btrim(target_name),'description',nullif(btrim(coalesce(target_description,'')),'')
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events
  where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.action='evidence_created'
       and existing_event.entity_type=target_entity_type
       and existing_event.entity_id=target_entity_id
       and existing_event.edition_id=target_edition_id
       and existing_event.actor_profile_id=actor_profile_id
       and existing_event.request_payload=payload then
      select evidence.document_id into document_id
      from finance.evidence_documents evidence
      where evidence.idempotency_key=target_idempotency_key;
      if document_id is not null then return document_id; end if;
    end if;
    raise exception 'Cette clé de justificatif a déjà été utilisée.' using errcode = '23505';
  end if;

  document_id := gen_random_uuid();
  insert into documents.documents(
    id,organization_id,name,category,description,confidentiality,owner_profile_id
  ) values (
    document_id,organization_id,btrim(target_name),'finance_evidence',
    nullif(btrim(coalesce(target_description,'')),''),'finance',actor_profile_id
  );
  insert into finance.evidence_documents(
    edition_id,entity_type,entity_id,document_id,uploaded_by,idempotency_key
  ) values (
    target_edition_id,target_entity_type,target_entity_id,document_id,actor_profile_id,target_idempotency_key
  );
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    target_edition_id,target_entity_type,target_entity_id,actor_profile_id,'evidence_created',
    'Justificatif financier ajouté',payload,target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.evidence.created','documents.document',document_id,target_idempotency_key,
    jsonb_build_object('edition_id',target_edition_id,'entity_type',target_entity_type,'entity_id',target_entity_id));
  return document_id;
end;
$$;

create or replace function finance.add_financial_evidence_version(
  target_edition_id uuid,
  target_document_id uuid,
  target_storage_path text,
  target_size_bytes bigint,
  target_mime_type text,
  target_sha256 text,
  target_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, finance, documents, identity, audit
as $$
declare
  actor_profile_id uuid;
  evidence_row finance.evidence_documents%rowtype;
  document_row documents.documents%rowtype;
  version_id uuid;
  next_version integer;
  payload jsonb;
  existing_event finance.treasury_events%rowtype;
begin
  actor_profile_id := identity.auth_profile_id();
  if actor_profile_id is null or target_idempotency_key is null
     or not identity.has_role('TG','edition',target_edition_id) then
    raise exception 'Accès Trésorerie et clé idempotence requis.' using errcode = '42501';
  end if;
  select * into evidence_row from finance.evidence_documents
  where document_id=target_document_id and edition_id=target_edition_id;
  if not found then raise exception 'Justificatif hors périmètre.' using errcode = '42501'; end if;
  if target_storage_path not like
       'edition/'||target_edition_id::text||'/finance/'||target_document_id::text||'/%'
     or target_storage_path like '%..%'
     or coalesce(target_size_bytes,0) not between 1 and 10485760
     or coalesce(target_mime_type,'') not in ('application/pdf','image/jpeg','image/png')
     or coalesce(target_sha256,'') !~ '^[0-9a-f]{64}$'
     or not exists (
       select 1 from storage.objects object
       where object.bucket_id='epr-documents' and object.name=target_storage_path
     ) then
    raise exception 'Fichier ou chemin de version invalide.' using errcode = '22023';
  end if;
  payload := jsonb_build_object(
    'edition_id',target_edition_id,'document_id',target_document_id,
    'storage_path',target_storage_path,'size_bytes',target_size_bytes,
    'mime_type',target_mime_type,'sha256',target_sha256
  );
  perform pg_advisory_xact_lock(hashtextextended(target_idempotency_key::text,0));
  select * into existing_event from finance.treasury_events
  where idempotency_key=target_idempotency_key;
  if found then
    if existing_event.action='evidence_versioned'
       and existing_event.entity_type=evidence_row.entity_type
       and existing_event.entity_id=evidence_row.entity_id
       and existing_event.edition_id=target_edition_id
       and existing_event.actor_profile_id=actor_profile_id
       and existing_event.request_payload=payload then
      select id into version_id from documents.document_versions where storage_path=target_storage_path;
      if version_id is not null then return version_id; end if;
    end if;
    raise exception 'Cette clé de version a déjà été utilisée.' using errcode = '23505';
  end if;

  select * into document_row from documents.documents
  where id=target_document_id and confidentiality='finance' and deleted_at is null and status<>'archive'
  for update;
  if not found then raise exception 'Document financier indisponible.' using errcode = '42501'; end if;
  select coalesce(max(version),0)+1 into next_version
  from documents.document_versions where document_id=target_document_id;
  insert into documents.document_versions(
    document_id,version,storage_path,mime_type,size_bytes,sha256,uploaded_by
  ) values (
    target_document_id,next_version,target_storage_path,target_mime_type,
    target_size_bytes,target_sha256,actor_profile_id
  ) returning id into version_id;
  insert into finance.treasury_events(
    edition_id,entity_type,entity_id,actor_profile_id,action,message,request_payload,idempotency_key
  ) values (
    target_edition_id,evidence_row.entity_type,evidence_row.entity_id,actor_profile_id,'evidence_versioned',
    'Version de justificatif financier ajoutée',payload,target_idempotency_key
  );
  insert into audit.audit_logs(actor_profile_id,action,entity_type,entity_id,correlation_id,payload_redacted)
  values(actor_profile_id,'finance.evidence.version_added','documents.document',target_document_id,target_idempotency_key,
    jsonb_build_object('edition_id',target_edition_id,'version',next_version,'size_bytes',target_size_bytes,'mime_type',target_mime_type));
  return version_id;
end;
$$;

revoke all on function finance.create_financial_evidence_document(uuid,text,uuid,text,text,uuid) from public;
revoke all on function finance.add_financial_evidence_version(uuid,uuid,text,bigint,text,text,uuid) from public;
grant execute on function finance.create_financial_evidence_document(uuid,text,uuid,text,text,uuid) to authenticated;
grant execute on function finance.add_financial_evidence_version(uuid,uuid,text,bigint,text,text,uuid) to authenticated;

commit;
