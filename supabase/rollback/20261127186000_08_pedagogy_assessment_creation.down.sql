begin;

drop policy if exists pedagogy_assessment_results_instructor_insert on pedagogy.assessment_results;
revoke insert on pedagogy.assessment_results from authenticated;

drop policy if exists pedagogy_assessments_org_insert on pedagogy.assessments;
revoke insert on pedagogy.assessments from authenticated;

drop policy if exists pedagogy_assessments_org_or_instructor_select on pedagogy.assessments;

commit;
