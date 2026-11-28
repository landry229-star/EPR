begin;

create extension if not exists pgtap;

select plan(8);

set local role authenticated;
set local "request.jwt.claim.sub" = '34111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::integer from students.students),
  1,
  'Parent verified for one child can read only the linked student dossier'
);
select is(
  (select count(*)::integer from students.registrations),
  1,
  'Parent verified for one child can read the matching registration'
);
reset role;
reset "request.jwt.claim.sub";

set local role authenticated;
set local "request.jwt.claim.sub" = '35111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::integer from students.students),
  0,
  'Ordinary member cannot read student dossiers by role alone'
);
reset role;
reset "request.jwt.claim.sub";

set local role authenticated;
set local "request.jwt.claim.sub" = '31111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::integer from identity.profiles),
  5,
  'President can read profiles in the organization scope'
);
reset role;
reset "request.jwt.claim.sub";

set local role authenticated;
set local "request.jwt.claim.sub" = '32111111-1111-4111-8111-111111111111';
select is(
  (select count(*)::integer from projects.editions),
  1,
  'Organizer organization-level role can see editions'
);
reset role;
reset "request.jwt.claim.sub";

select is(
  (select count(*)::integer
   from students.student_guardians
   where status = 'verifie' and revoked_at is null),
  1,
  'Exactly one verified active guardian link exists in demo seed'
);

select is(
  (select count(*)::integer
   from pg_indexes
   where schemaname = 'students'
     and indexname = 'student_guardians_one_active_idx'),
  1,
  'Only one active guardian link is enforced by a partial unique index'
);

select is(
  (select count(*)::integer
   from students.student_guardians sg
   join students.guardians g on g.id = sg.guardian_id
   where sg.status = 'verifie'
     and sg.revoked_at is null
     and g.profile_id = '24111111-1111-4111-8111-111111111111'),
  1,
  'Verified guardian relation points to the demo parent'
);

select * from finish();
rollback;
