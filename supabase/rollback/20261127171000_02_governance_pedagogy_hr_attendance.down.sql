begin;

drop table if exists attendance.record_history cascade;
drop table if exists attendance.justifications cascade;
drop table if exists attendance.attendance_records cascade;
drop table if exists attendance.sessions cascade;
drop table if exists hr.instructor_assignment_history cascade;
drop table if exists hr.instructor_assignments cascade;
drop table if exists hr.instructors cascade;
drop table if exists pedagogy.report_cards cascade;
drop table if exists pedagogy.assessment_results cascade;
drop table if exists pedagogy.assessments cascade;
drop table if exists governance.disciplinary_cases cascade;
drop table if exists governance.vote_participations cascade;
drop table if exists governance.votes cascade;
drop table if exists governance.decisions cascade;
drop table if exists governance.minutes_versions cascade;
drop table if exists governance.minutes cascade;
drop table if exists governance.meeting_participants cascade;
drop table if exists governance.meetings cascade;

drop schema if exists attendance cascade;
drop schema if exists hr cascade;
drop schema if exists pedagogy cascade;
drop schema if exists governance cascade;

commit;
