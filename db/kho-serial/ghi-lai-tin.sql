-- Tin Discord kho bị SỬA / XOÁ → ghi lại sổ TẠI CHỖ (review 26/11/2026). Nguồn file này; migration GWT-Masterdata chép NGUYÊN VĂN.
-- Test PGlite: shopee/kho-ghi-lai-tin.test.mjs.
--
-- Trước đây bot xoá vật lý mọi dòng chưa khoá của tin rồi ghi lại → (1) dòng người đã DUYỆT mã (không bấm nhớ tên) quay về chờ
-- duyệt, dòng đã BỎ QUA hiện lại; (2) lịch sử sửa trỏ vào id đã mất; (3) tin xoá → dòng sổ mất hẳn, trái luật "huỷ = rejected,
-- không xoá vật lý" (sua-hai-chieu.sql). Nay một hàm:
--  * Dòng khớp theo (tin, số dòng) → cập nhật tại chỗ, giữ id. Dòng khoá (sua_tay_luc) không đụng, chỉ đếm `khoa` để bot báo ⚠️.
--  * Quyết định của NGƯỜI (duyệt / bỏ qua — reviewed_by không phải bot / discord) đi theo TÊN HÀNG (bỏ hoa thường + dấu cách),
--    không theo số dòng: thêm dòng ở đầu tin không làm mất quyết định. Đổi tên hàng → theo kết quả bot (chờ duyệt lại nếu tên lạ).
--  * Dòng không còn trong tin (tin sửa bỏ bớt / tin xoá = dong rỗng) → rejected + ghi chú + lịch sử, KHÔNG xoá.
--  * Mọi thay đổi trường nghiệp vụ ghi wh_nhat_ky_sua nguồn 'discord'. Gọi lại cùng nội dung = không đổi gì.
-- Ai gọi: service_role (bot). Bot ghi tin MỚI vẫn bằng insert như cũ; hàm này cho tin sửa / xoá (gọi cho tin mới cũng đúng).
-- Cách lùi: drop function public.wh_ghi_lai_tin(jsonb), public.wh__ten_khoa(text); chạy lại wh__kiem_nguon bản trong sua-hai-chieu.sql
--           (bot tự quay về đường xoá + ghi lại cũ khi không thấy hàm).

-- Nguồn 'discord' (ràng buộc wh_nhat_ky_sua_nguon_ck đã cho phép từ sua-hai-chieu.sql, riêng hàm kiểm còn thiếu).
create or replace function public.wh__kiem_nguon(p jsonb) returns void language plpgsql as $$
begin
  if coalesce(p->>'nguon','') not in ('discord','sheet','app','portal','bot') then raise exception 'Thiếu / sai nguồn sửa (discord | sheet | app | portal | bot)'; end if;
  if coalesce(btrim(p->>'nguoi'),'') = '' then raise exception 'Thiếu người sửa'; end if;
end $$;

-- Khoá so tên hàng: như chuanTen + bỏ dấu cách của bot (nx-so.mjs) ở mức DB làm được — hoa thường, khoảng trắng.
create or replace function public.wh__ten_khoa(t text) returns text language sql immutable as $$
  select lower(regexp_replace(coalesce(t, ''), '\s+', '', 'g'))
$$;

-- p = { kho, discord_msg_id, nguon: 'discord', nguoi (tên người gửi tin), ly_do?, dong: [dòng như dungDongSo dựng] }.
-- Trả { ghi_moi, cap_nhat, huy, khoa, giu_quyet_dinh }.
create or replace function public.wh_ghi_lai_tin(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_kho text := nullif(btrim(p->>'kho'), ''); v_tin text := nullif(btrim(p->>'discord_msg_id'), '');
  v_ds jsonb := coalesce(p->'dong', '[]'); v_ai text; v_ly_bo text := coalesce(nullif(btrim(p->>'ly_do'), ''), 'tin Discord sửa: bỏ dòng');
  v_qd jsonb; q jsonb; n jsonb; r public.wh_master; v_co boolean;
  v_ma text; v_rs text; v_rb text; v_ra timestamptz; v_giu boolean; v_note text; tr jsonb; sa jsonb;
  c_moi int := 0; c_cn int := 0; c_huy int := 0; c_khoa int := 0; c_giu int := 0;
begin
  perform public.wh__kiem_nguon(p);
  if v_kho is null or v_tin is null then raise exception 'Thiếu kho / mã tin Discord'; end if;
  if jsonb_typeof(v_ds) <> 'array' then raise exception 'dong phải là mảng'; end if;
  if exists (select 1 from jsonb_array_elements(v_ds) e
              where e->>'discord_msg_id' is distinct from v_tin or coalesce(nullif(e->>'warehouse', ''), v_kho) <> v_kho) then
    raise exception 'Có dòng không thuộc tin % (kho %)', v_tin, v_kho;
  end if;
  v_ai := 'discord:' || btrim(p->>'nguoi');
  perform 1 from public.wh_master where warehouse = v_kho and discord_msg_id = v_tin for update;

  -- Quyết định của người theo tên hàng (chụp TRƯỚC khi đổi; nhiều dòng cùng tên → quyết định mới nhất).
  select coalesce(jsonb_object_agg(k, d), '{}') into v_qd from (
    select distinct on (public.wh__ten_khoa(m.raw_name)) public.wh__ten_khoa(m.raw_name) k,
           jsonb_build_object('ma', m.internal_code, 'rs', m.review_status, 'rb', m.reviewed_by, 'ra', m.reviewed_at) d
      from public.wh_master m
     where m.warehouse = v_kho and m.discord_msg_id = v_tin and m.review_status in ('approved', 'rejected')
       and coalesce(m.reviewed_by, '') <> '' and m.reviewed_by !~* '^(bot|discord:)'
     order by public.wh__ten_khoa(m.raw_name), m.reviewed_at desc nulls last, m.id desc) x;

  for n in select * from jsonb_array_elements(v_ds) loop
    v_ma := nullif(btrim(n->>'internal_code'), ''); v_rs := coalesce(nullif(n->>'review_status', ''), 'need_review');
    v_rb := nullif(n->>'reviewed_by', ''); v_ra := case when v_rs = 'approved' then now() end; v_giu := false;
    q := v_qd->public.wh__ten_khoa(n->>'raw_name');
    if q is not null then
      v_giu := (q->>'ma') is distinct from v_ma or (q->>'rs') is distinct from v_rs;
      v_ma := q->>'ma'; v_rs := q->>'rs'; v_rb := q->>'rb'; v_ra := (q->>'ra')::timestamptz;
    end if;

    select * into r from public.wh_master where warehouse = v_kho and discord_msg_id = v_tin and line_no = (n->>'line_no')::int;
    v_co := found;
    if not v_co then
      insert into public.wh_master (warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty, purpose, note, counterparty,
             keeper, keeper_id, map_status, match_kind, match_sim, suggest_code, suggest_name, suggest_candidates,
             review_status, reviewed_by, reviewed_at, source_ts, image_folder_url, test_batch)
      values (v_kho, v_tin, (n->>'line_no')::int, (n->>'ngay')::date, n->>'loai', v_ma, n->>'raw_name', (n->>'qty')::numeric,
             nullif(n->>'purpose', ''), nullif(n->>'note', ''), nullif(n->>'counterparty', ''),
             n->>'keeper', nullif(n->>'keeper_id', ''), coalesce(nullif(n->>'map_status', ''), 'pending'), nullif(n->>'match_kind', ''),
             (n->>'match_sim')::real, nullif(n->>'suggest_code', ''), nullif(n->>'suggest_name', ''), nullif(n->'suggest_candidates', 'null'::jsonb),
             v_rs, v_rb, v_ra, (n->>'source_ts')::timestamptz, nullif(n->>'image_folder_url', ''), nullif(n->>'test_batch', ''));
      c_moi := c_moi + 1; c_giu := c_giu + v_giu::int;
      continue;
    end if;
    if r.sua_tay_luc is not null then c_khoa := c_khoa + 1; continue; end if;

    v_note := nullif(n->>'note', '');
    -- Quyết định không đổi → giữ cả người + lúc duyệt cũ.
    if r.internal_code is not distinct from v_ma and r.review_status = v_rs then v_rb := r.reviewed_by; v_ra := r.reviewed_at; end if;
    tr := '{}'; sa := '{}';
    if r.ngay is distinct from (n->>'ngay')::date then tr := tr || jsonb_build_object('ngay', r.ngay); sa := sa || jsonb_build_object('ngay', (n->>'ngay')::date); end if;
    if r.loai is distinct from n->>'loai' then tr := tr || jsonb_build_object('loai', r.loai); sa := sa || jsonb_build_object('loai', n->>'loai'); end if;
    if r.raw_name is distinct from n->>'raw_name' then tr := tr || jsonb_build_object('raw_name', r.raw_name); sa := sa || jsonb_build_object('raw_name', n->>'raw_name'); end if;
    if r.qty is distinct from (n->>'qty')::numeric then tr := tr || jsonb_build_object('qty', r.qty); sa := sa || jsonb_build_object('qty', (n->>'qty')::numeric); end if;
    if r.purpose is distinct from nullif(n->>'purpose', '') then tr := tr || jsonb_build_object('purpose', r.purpose); sa := sa || jsonb_build_object('purpose', nullif(n->>'purpose', '')); end if;
    if r.note is distinct from v_note then tr := tr || jsonb_build_object('note', r.note); sa := sa || jsonb_build_object('note', v_note); end if;
    if r.internal_code is distinct from v_ma then tr := tr || jsonb_build_object('internal_code', r.internal_code); sa := sa || jsonb_build_object('internal_code', v_ma); end if;
    if r.review_status is distinct from v_rs then tr := tr || jsonb_build_object('trang_thai', r.review_status); sa := sa || jsonb_build_object('trang_thai', v_rs); end if;

    update public.wh_master set ngay = (n->>'ngay')::date, loai = n->>'loai', raw_name = n->>'raw_name', qty = (n->>'qty')::numeric,
           purpose = nullif(n->>'purpose', ''), note = v_note, counterparty = nullif(n->>'counterparty', ''),
           keeper = n->>'keeper', keeper_id = nullif(n->>'keeper_id', ''), map_status = coalesce(nullif(n->>'map_status', ''), r.map_status),
           match_kind = nullif(n->>'match_kind', ''), match_sim = (n->>'match_sim')::real, suggest_code = nullif(n->>'suggest_code', ''),
           suggest_name = nullif(n->>'suggest_name', ''), suggest_candidates = nullif(n->'suggest_candidates', 'null'::jsonb),
           internal_code = v_ma, review_status = v_rs, reviewed_by = v_rb, reviewed_at = v_ra,
           source_ts = coalesce((n->>'source_ts')::timestamptz, r.source_ts),
           image_folder_url = coalesce(nullif(n->>'image_folder_url', ''), r.image_folder_url)
     where id = r.id;
    if sa <> '{}' then
      perform public.wh__lich_su(r.id, case when r.review_status = 'rejected' and v_rs <> 'rejected' then 'khoi_phuc' else 'sua' end, tr, sa,
                                 p || jsonb_build_object('ly_do', 'tin Discord sửa'));
      c_cn := c_cn + 1; c_giu := c_giu + v_giu::int;
    end if;
  end loop;

  -- Dòng không còn trong tin → huỷ (rejected), không xoá vật lý.
  for r in select * from public.wh_master m
            where m.warehouse = v_kho and m.discord_msg_id = v_tin
              and m.line_no not in (select (e->>'line_no')::int from jsonb_array_elements(v_ds) e)
            order by m.line_no loop
    if r.sua_tay_luc is not null then c_khoa := c_khoa + 1; continue; end if;
    if r.review_status = 'rejected' then continue; end if;
    update public.wh_master set review_status = 'rejected', reviewed_by = v_ai, reviewed_at = now(),
           note = btrim(coalesce(r.note || ' · ', '') || 'huỷ: ' || v_ly_bo)
     where id = r.id;
    perform public.wh__lich_su(r.id, 'huy', jsonb_build_object('trang_thai', r.review_status), jsonb_build_object('trang_thai', 'rejected'),
                               p || jsonb_build_object('ly_do', v_ly_bo));
    c_huy := c_huy + 1;
  end loop;

  return jsonb_build_object('ghi_moi', c_moi, 'cap_nhat', c_cn, 'huy', c_huy, 'khoa', c_khoa, 'giu_quyet_dinh', c_giu);
end $$;

do $$
declare f text; r text;
begin
  foreach f in array array['public.wh_ghi_lai_tin(jsonb)', 'public.wh__ten_khoa(text)', 'public.wh__kiem_nguon(jsonb)'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.wh_ghi_lai_tin(jsonb) to service_role; end if;
end $$;
