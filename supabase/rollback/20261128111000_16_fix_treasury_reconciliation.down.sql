begin;

do $$
begin
  raise exception 'Cannot roll back the Treasury reconciliation fix while migration 14 is present';
end;
$$;

commit;
