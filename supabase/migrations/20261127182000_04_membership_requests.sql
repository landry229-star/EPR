begin;

create table identity.membership_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references core.organizations(id),
  full_name text not null,
  email text not null,
  phone text not null,
  profession text,
  motivation text not null,
  consent_accepted boolean not null default false,
  status text not null default 'soumise',
  identity_verified boolean not null default false,
  requested_role text not null default 'MEM',
  assigned_role text,
  reviewer_profile_id uuid references identity.profiles(id),
  reviewer_motive text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint membership_requests_status_check check (
    status in ('brouillon','soumise','en_verification','approuvee','rejetee','annulee')
  ),
  constraint membership_requests_consent_check check (consent_accepted),
  constraint membership_requests_email_unique unique (organization_id, email),
  constraint membership_requests_role_check check (requested_role = 'MEM' and (assigned_role is null or assigned_role = 'MEM'))
);

create index membership_requests_review_idx
on identity.membership_requests(organization_id, status, created_at);

create trigger membership_requests_set_updated_at
before update on identity.membership_requests
for each row execute function core.set_updated_at();

alter table identity.membership_requests enable row level security;

grant usage on schema identity to anon, authenticated;
grant insert (organization_id, full_name, email, phone, profession, motivation, consent_accepted, status, identity_verified, requested_role)
  on identity.membership_requests to anon;
grant select, update on identity.membership_requests to authenticated;

create policy membership_requests_public_insert
on identity.membership_requests
for insert
to anon
with check (
  consent_accepted = true
  and status = 'soumise'
  and requested_role = 'MEM'
);

create policy membership_requests_organizer_select
on identity.membership_requests
for select
to authenticated
using (
  identity.has_role('ORG', 'organization', organization_id)
);

create policy membership_requests_organizer_update
on identity.membership_requests
for update
to authenticated
using (
  identity.has_role('ORG', 'organization', organization_id)
)
with check (
  identity.has_role('ORG', 'organization', organization_id)
);

commit;
