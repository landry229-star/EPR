begin;

alter table pedagogy.assessments enable row level security;

create policy pedagogy_assessments_org_or_instructor_select
on pedagogy.assessments
for select to authenticated
using (
  identity.has_role('ORG', 'edition', pedagogy.assessments.edition_id)
  or identity.has_role('ENC_I', 'group', pedagogy.assessments.group_id)
  or identity.has_role('ENC_E', 'group', pedagogy.assessments.group_id)
);

grant insert on pedagogy.assessments to authenticated;
create policy pedagogy_assessments_org_insert
on pedagogy.assessments
for insert to authenticated
with check (
  status = 'brouillon'
  and identity.has_role('ORG', 'edition', pedagogy.assessments.edition_id)
);

grant insert on pedagogy.assessment_results to authenticated;
create policy pedagogy_assessment_results_instructor_insert
on pedagogy.assessment_results
for insert to authenticated
with check (
  exists (
    select 1
    from pedagogy.assessments a
    where a.id = pedagogy.assessment_results.assessment_id
      and (
        identity.has_role('ENC_I', 'group', a.group_id)
        or identity.has_role('ENC_E', 'group', a.group_id)
      )
  )
  and created_by = identity.auth_profile_id()
  and score is not null
);

commit;
