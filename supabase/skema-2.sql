-- Penanda revisi per baris, supaya server cukup mengambil baris yang berubah. Aman dijalankan berulang.
alter table app_records add column if not exists rev bigint;
create index if not exists records_rev_idx on app_records(rev);
create or replace function tandai_revisi() returns trigger language plpgsql set search_path = public as $$
begin
  new.rev := (select revision from public.app_meta where id = 1);
  return new;
end $$;
drop trigger if exists tandai_revisi on app_records;
create trigger tandai_revisi before insert or update on app_records for each row execute function tandai_revisi();
