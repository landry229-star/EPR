begin;

drop trigger if exists membership_requests_activate_profile on identity.membership_requests;
drop function if exists identity.activate_membership_profile();

alter table identity.membership_requests
  drop column if exists account_user_id,
  drop column if exists activated_at,
  drop column if exists activation_email_sent;

commit;
