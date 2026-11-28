begin;

do $$
begin
  raise exception 'Cannot roll back the Treasury receipt-scope fix while migrations 14-16 are present';
end;
$$;

commit;
