-- ════════════════════════════════════════════════════════════════════════════
-- GỠ DỮ LIỆU DEMO CSKH (do seed-demo-cskh-st.sql / seed-demo-cskh-md.sql tạo). ⚠️ CHỈ LOCAL.
-- MỘT file chạy được ở CẢ HAI DB — tự nhận ra đang ở ST (có cs_customers) hay MD (có customer_care.issue_reports):
--   wsl.exe -e docker exec -i supabase_db_gwt-platform    psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/xoa-demo-cskh.sql
--   wsl.exe -e docker exec -i supabase_db_GWT-Masterdata psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/xoa-demo-cskh.sql
-- Xoá theo id / mã cố định của bộ demo (khách dddd0000-…, ticket TK-DEMO-1xx..6xx trừ TK-DEMO-901, serial S-DEMO-* / TAM-DEMO-103).
-- Kèm cả dòng app sinh ra khi thử trên khách / ticket / máy demo (ticket mới của khách demo, ghi chú, mốc, lần lỗi…) —
-- không xoá thì khoá ngoại chặn. Staff dev.* + mã lỗi demo ở MD: chỉ xoá khi không còn dòng nào trỏ tới.
-- ════════════════════════════════════════════════════════════════════════════
select to_regclass('public.cs_customers') is not null as la_st,
       to_regclass('customer_care.issue_reports') is not null as la_md \gset

begin;

create temp table _kh (id uuid primary key) on commit drop;
insert into _kh select ('dddd0000-0000-4000-8000-00000000000' || n)::uuid from generate_series(1, 7) n;
create temp table _may (serial text primary key) on commit drop;
insert into _may values ('S-DEMO-101'), ('S-DEMO-102'), ('TAM-DEMO-103'), ('S-DEMO-201'), ('S-DEMO-301'), ('S-DEMO-501'), ('S-DEMO-601');
create temp table _tk (ma text primary key) on commit drop;
insert into _tk values ('TK-DEMO-101'), ('TK-DEMO-102'), ('TK-DEMO-103'), ('TK-DEMO-201'), ('TK-DEMO-202'),
                       ('TK-DEMO-301'), ('TK-DEMO-501'), ('TK-DEMO-601'), ('TK-DEMO-602');

\if :la_st
  -- Ticket của khách / máy demo (gồm ticket app tạo thêm khi thử) — con cascade: ticket_may, ticket_note(+tep), ticket_lan_loi, ticket_muc, issue_override.
  insert into _tk select ticket_code from public.tickets
   where customer_id in (select id from _kh) or serial in (select serial from _may) on conflict do nothing;

  delete from public.lich_ky_thuat
   where id in ('dddd0009-0000-4000-8000-000000000001', 'dddd0009-0000-4000-8000-000000000002')
      or customer_id in (select id from _kh);                                   -- viec cascade
  delete from public.maintenance_visit
   where plan_id in (select id from public.maintenance_plan
                      where id::text like 'dddd0006-%' or customer_id in (select id from _kh) or serial in (select serial from _may));
  delete from public.maintenance_plan
   where id::text like 'dddd0006-%' or customer_id in (select id from _kh) or serial in (select serial from _may);
  delete from public.tickets where ticket_code in (select ma from _tk);
  delete from public.ky_thuat where id = 'dddd0008-0000-4000-8000-000000000001';
  delete from public.installed_base where serial in (select serial from _may) or customer_id in (select id from _kh);  -- warranty cascade
  delete from public.serial_registry where source_file = 'demo-seed' and serial like 'S-DEMO-%';
  delete from public.cs_customers where id in (select id from _kh);           -- contacts / addresses / thông tin khác cascade
\elif :la_md
  insert into _tk select ticket_code from public.tickets
   where customer_id in (select id from _kh) or serial in (select serial from _may) on conflict do nothing;

  delete from customer_care.report_entries where ticket_code in (select ma from _tk);
  delete from customer_care.issue_reports  where ticket_code in (select ma from _tk) or serial in (select serial from _may);
  delete from customer_care.ticket_notes   where ticket_code in (select ma from _tk);
  delete from customer_care.ticket_details where ticket_code in (select ma from _tk);
  delete from customization.ticket_extras  where ticket_code in (select ma from _tk);
  delete from public.tickets where ticket_code in (select ma from _tk);       -- issue_override cascade
  delete from public.installed_base where serial in (select serial from _may) or customer_id in (select id from _kh);  -- warranty, machine_details cascade
  delete from customer_care.change_requests where customer_id in (select id from _kh);
  delete from public.customers where id in (select id from _kh);              -- contacts cascade

  delete from customer_care.issue_codes c
   where c.source = 'demo-seed'
     and not exists (select 1 from customer_care.issue_reports r where r.issue_code = c.code);
  delete from customer_care.staff_links
   where source_staff_id in ('40a064ed-8435-4c83-87df-e850da8b93db', '53477c65-4d83-4687-a002-fb00e3713713',
                             'c7cd070a-879d-4d6d-b37e-45a30979ffa8', '7631b363-9d1b-43b1-be44-65863d638ea5')
     and target_email in ('dev.admin@gwt.vn', 'dev.cs@gwt.vn', 'dev.csm@gwt.vn', 'dev.kythuat@gwt.vn');
  -- Staff dev.*: chỉ xoá dòng không còn ai trỏ tới (audits, ghi chú, mốc… do thử app ghi lại thì giữ).
  do $$
  declare e text;
  begin
    foreach e in array array['dev.admin@gwt.vn', 'dev.cs@gwt.vn', 'dev.csm@gwt.vn', 'dev.kythuat@gwt.vn'] loop
      begin
        delete from public.staff where email = e;
      exception when foreign_key_violation then
        raise notice 'Giữ staff % (còn dòng trỏ tới)', e;
      end;
    end loop;
  end $$;
\else
  \echo 'Không nhận ra DB (không thấy cs_customers / customer_care.issue_reports) — không xoá gì.'
\endif

commit;
