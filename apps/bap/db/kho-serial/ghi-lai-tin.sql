-- Tin Discord kho bị SỬA / XOÁ → ghi lại sổ TẠI CHỖ (review 26/11/2026). Nguồn file này; migration GWT-Masterdata chép NGUYÊN VĂN.
-- Test PGlite: shopee/kho-ghi-lai-tin.test.mjs.
--
-- Trước đây bot xoá vật lý mọi dòng chưa khoá của tin rồi ghi lại → (1) dòng người đã DUYỆT mã (không bấm nhớ tên) quay về chờ
-- duyệt, dòng đã BỎ QUA hiện lại; (2) lịch sử sửa trỏ vào id đã mất; (3) tin xoá → dòng sổ mất hẳn, trái luật "huỷ = rejected,
-- không xoá vật lý" (sua-hai-chieu.sql). Nay một hàm:
--  * Mỗi dòng của tin mới được GHÉP với đúng một dòng cũ CÙNG TÊN HÀNG (bỏ hoa thường + dấu cách), 2 lượt: khớp đủ tên + loại + SL
--    trước, rồi phần còn lại ưu tiên cùng loại → cùng số dòng → số dòng nhỏ (chèn / dịch dòng không tráo id giữa các dòng cùng
--    tên). Một id luôn là một món: KHÔNG đổi line_no, KHÔNG dùng lại id cho hàng khác (cột Portal
--    như khách / serial / đối tác, và lệnh duyệt theo id trên Sheet, luôn trỏ đúng món).
--  * Quyết định nằm ở DÒNG, không lan sang dòng khác: dòng người đã duyệt / bỏ qua (reviewed_by không phải bot… / discord:…) chỉ
--    nhận trường lấy từ tin (ngày, loại, SL, lý do, người gửi, ảnh); mã, trạng thái, ghi chú giữ nguyên. Dòng do bot quyết theo
--    kết quả bot mới. Dòng khoá (sua_tay_luc) không đụng, đếm `khoa` để bot báo ⚠️.
--  * Món không còn trong tin (tin sửa bỏ bớt / đổi tên / tin xoá = dong rỗng) → rejected + ghi chú + lịch sử (giữ quyết định cũ ở
--    `truoc`), KHÔNG xoá. Món đó quay lại trong lần sửa sau → khôi phục quyết định của người từ lịch sử.
--  * Món mới → dòng mới, số dòng sau dòng lớn nhất hiện có của tin. Không cột nào ngoài phần bot quản bị ghi (counterparty, khách…).
--  * Không có gì đổi → không UPDATE (trigger không chạy, updated_at giữ). Mọi thay đổi trường nghiệp vụ ghi wh_nhat_ky_sua nguồn 'discord'.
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
  v_dung bigint[] := '{}'; v_cap jsonb := '{}'; v_lan int; v_id bigint; rec record;
  v_max int; v_line int; n jsonb; r public.wh_master; h jsonb; v_kieu text;
  x_ngay date; x_loai text; x_ten text; x_qty numeric; x_ly text; x_note text; x_ma text; x_rs text; x_rb text; x_ra timestamptz;
  x_map text; x_mk text; x_ms real; x_sc text; x_sn text; x_cand jsonb; x_keeper text; x_kid text; x_ts timestamptz; x_anh text;
  b_ma text; b_rs text; tr jsonb; sa jsonb;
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
  select coalesce(max(line_no), 0) into v_max from public.wh_master where warehouse = v_kho and discord_msg_id = v_tin;

  -- Ghép 2 lượt (cùng tên mới được ghép): lượt 1 chỉ cặp khớp ĐỦ tên + loại + SL (món không đổi — chèn / dịch dòng không làm tráo id
  -- giữa các dòng cùng tên); lượt 2 phần còn lại, ưu tiên cùng loại → cùng số dòng → số dòng nhỏ.
  for v_lan in 1..2 loop
    for rec in select t.x, t.i from jsonb_array_elements(v_ds) with ordinality t(x, i) order by t.i loop
      continue when v_cap ? rec.i::text;
      select m.id into v_id from public.wh_master m
       where m.warehouse = v_kho and m.discord_msg_id = v_tin and not (m.id = any(v_dung))
         and public.wh__ten_khoa(m.raw_name) = public.wh__ten_khoa(rec.x->>'raw_name')
         and (v_lan = 2 or (m.loai = rec.x->>'loai' and m.qty = (rec.x->>'qty')::numeric))
       order by (m.loai = rec.x->>'loai') desc, (m.line_no = (rec.x->>'line_no')::int) desc, m.line_no, m.id
       limit 1;
      if found then v_cap := v_cap || jsonb_build_object(rec.i::text, v_id); v_dung := v_dung || v_id; end if;
    end loop;
  end loop;

  for rec in select t.x, t.i from jsonb_array_elements(v_ds) with ordinality t(x, i) order by t.i loop
    n := rec.x;
    -- Kết quả bot cho dòng này
    b_ma := nullif(btrim(n->>'internal_code'), ''); b_rs := coalesce(nullif(n->>'review_status', ''), 'need_review');
    -- Trường lấy từ tin (luôn theo tin)
    x_ngay := (n->>'ngay')::date; x_loai := n->>'loai'; x_ten := n->>'raw_name'; x_qty := (n->>'qty')::numeric;
    x_ly := nullif(n->>'purpose', ''); x_keeper := n->>'keeper'; x_kid := nullif(n->>'keeper_id', '');

    if v_cap ? rec.i::text then select * into r from public.wh_master where id = (v_cap->>rec.i::text)::bigint; end if;

    if not (v_cap ? rec.i::text) then                      -- món mới → dòng mới, số dòng sau mọi dòng hiện có
      v_line := greatest((n->>'line_no')::int, v_max + 1); v_max := v_line;
      insert into public.wh_master (warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty, purpose, note, counterparty,
             keeper, keeper_id, map_status, match_kind, match_sim, suggest_code, suggest_name, suggest_candidates,
             review_status, reviewed_by, reviewed_at, source_ts, image_folder_url, test_batch)
      values (v_kho, v_tin, v_line, x_ngay, x_loai, b_ma, x_ten, x_qty, x_ly, nullif(n->>'note', ''), nullif(n->>'counterparty', ''),
             x_keeper, x_kid, coalesce(nullif(n->>'map_status', ''), 'pending'), nullif(n->>'match_kind', ''),
             (n->>'match_sim')::real, nullif(n->>'suggest_code', ''), nullif(n->>'suggest_name', ''), nullif(n->'suggest_candidates', 'null'::jsonb),
             b_rs, nullif(n->>'reviewed_by', ''), case when b_rs = 'approved' then now() end, (n->>'source_ts')::timestamptz,
             nullif(n->>'image_folder_url', ''), nullif(n->>'test_batch', ''))
      returning id into r.id;
      v_dung := v_dung || r.id;                          -- dòng vừa ghi không bị vòng huỷ bên dưới bắt nhầm
      c_moi := c_moi + 1;
      continue;
    end if;
    if r.sua_tay_luc is not null then c_khoa := c_khoa + 1; continue; end if;

    x_ts := coalesce((n->>'source_ts')::timestamptz, r.source_ts); x_anh := coalesce(nullif(n->>'image_folder_url', ''), r.image_folder_url);
    -- Mặc định: giữ nguyên quyết định + phần gợi ý của dòng
    x_ma := r.internal_code; x_rs := r.review_status; x_rb := r.reviewed_by; x_ra := r.reviewed_at; x_note := r.note;
    x_map := r.map_status; x_mk := r.match_kind; x_ms := r.match_sim; x_sc := r.suggest_code; x_sn := r.suggest_name; x_cand := r.suggest_candidates;
    h := null;
    if r.review_status = 'rejected' and coalesce(r.reviewed_by, '') ~* '^discord:' then
      select l.truoc into h from public.wh_nhat_ky_sua l
       where l.bang = 'wh_master' and l.khoa = r.id::text and l.nguon = 'discord' and l.hanh_dong = 'huy' order by l.id desc limit 1;
      if not (h->>'trang_thai' in ('approved', 'rejected') and coalesce(h->>'reviewed_by', '') <> '' and h->>'reviewed_by' !~* '^(bot|discord:)') then h := null; end if;
    end if;

    if h is not null then                                -- món quay lại: khôi phục quyết định của người trước khi Discord huỷ
      v_kieu := 'nguoi_khoi_phuc';
      x_ma := h->>'internal_code'; x_rs := h->>'trang_thai'; x_rb := h->>'reviewed_by'; x_ra := (h->>'reviewed_at')::timestamptz; x_note := h->>'note';
    elsif r.review_status in ('approved', 'rejected') and coalesce(r.reviewed_by, '') <> '' and r.reviewed_by !~* '^(bot|discord:)' then
      v_kieu := 'nguoi';                                 -- người đã quyết: chỉ nhận trường lấy từ tin
    else
      v_kieu := 'bot';                                   -- bot quyết (hoặc dòng Discord huỷ không có quyết định người) → theo bot mới
      x_ma := b_ma; x_rs := b_rs; x_note := nullif(n->>'note', '');
      x_map := coalesce(nullif(n->>'map_status', ''), r.map_status); x_mk := nullif(n->>'match_kind', ''); x_ms := (n->>'match_sim')::real;
      x_sc := nullif(n->>'suggest_code', ''); x_sn := nullif(n->>'suggest_name', ''); x_cand := nullif(n->'suggest_candidates', 'null'::jsonb);
      if r.internal_code is distinct from x_ma or r.review_status is distinct from x_rs then
        x_rb := nullif(n->>'reviewed_by', ''); x_ra := case when x_rs = 'approved' then now() end;
      end if;
    end if;

    if (r.ngay, r.loai, r.raw_name, r.qty, r.purpose, r.note, r.internal_code, r.review_status, r.reviewed_by, r.reviewed_at, r.keeper, r.keeper_id,
        r.map_status, r.match_kind, r.match_sim, r.suggest_code, r.suggest_name, r.suggest_candidates, r.source_ts, r.image_folder_url)
       is not distinct from
       (x_ngay, x_loai, x_ten, x_qty, x_ly, x_note, x_ma, x_rs, x_rb, x_ra, x_keeper, x_kid,
        x_map, x_mk, x_ms, x_sc, x_sn, x_cand, x_ts, x_anh) then
      continue;                                          -- không đổi gì → không UPDATE
    end if;

    tr := '{}'; sa := '{}';
    if r.ngay is distinct from x_ngay then tr := tr || jsonb_build_object('ngay', r.ngay); sa := sa || jsonb_build_object('ngay', x_ngay); end if;
    if r.loai is distinct from x_loai then tr := tr || jsonb_build_object('loai', r.loai); sa := sa || jsonb_build_object('loai', x_loai); end if;
    if r.raw_name is distinct from x_ten then tr := tr || jsonb_build_object('raw_name', r.raw_name); sa := sa || jsonb_build_object('raw_name', x_ten); end if;
    if r.qty is distinct from x_qty then tr := tr || jsonb_build_object('qty', r.qty); sa := sa || jsonb_build_object('qty', x_qty); end if;
    if r.purpose is distinct from x_ly then tr := tr || jsonb_build_object('purpose', r.purpose); sa := sa || jsonb_build_object('purpose', x_ly); end if;
    if r.note is distinct from x_note then tr := tr || jsonb_build_object('note', r.note); sa := sa || jsonb_build_object('note', x_note); end if;
    if r.internal_code is distinct from x_ma then tr := tr || jsonb_build_object('internal_code', r.internal_code); sa := sa || jsonb_build_object('internal_code', x_ma); end if;
    if r.review_status is distinct from x_rs then tr := tr || jsonb_build_object('trang_thai', r.review_status); sa := sa || jsonb_build_object('trang_thai', x_rs); end if;

    update public.wh_master set ngay = x_ngay, loai = x_loai, raw_name = x_ten, qty = x_qty, purpose = x_ly, note = x_note,
           internal_code = x_ma, review_status = x_rs, reviewed_by = x_rb, reviewed_at = x_ra, keeper = x_keeper, keeper_id = x_kid,
           map_status = x_map, match_kind = x_mk, match_sim = x_ms, suggest_code = x_sc, suggest_name = x_sn, suggest_candidates = x_cand,
           source_ts = x_ts, image_folder_url = x_anh
     where id = r.id;
    if sa <> '{}' then
      perform public.wh__lich_su(r.id, case when r.review_status = 'rejected' and x_rs <> 'rejected' then 'khoi_phuc' else 'sua' end, tr, sa,
                                 p || jsonb_build_object('ly_do', 'tin Discord sửa'));
      c_cn := c_cn + 1;
    end if;
    if v_kieu <> 'bot' and (b_ma is distinct from x_ma or b_rs is distinct from x_rs) then c_giu := c_giu + 1; end if;
  end loop;

  -- Món không còn trong tin → huỷ (rejected), không xoá vật lý. Quyết định cũ lưu ở `truoc` để khôi phục nếu món quay lại.
  for r in select * from public.wh_master m
            where m.warehouse = v_kho and m.discord_msg_id = v_tin and not (m.id = any(v_dung))
            order by m.line_no, m.id loop
    if r.sua_tay_luc is not null then c_khoa := c_khoa + 1; continue; end if;
    if r.review_status = 'rejected' then continue; end if;
    update public.wh_master set review_status = 'rejected', reviewed_by = v_ai, reviewed_at = now(),
           note = btrim(coalesce(r.note || ' · ', '') || 'huỷ: ' || v_ly_bo)
     where id = r.id;
    perform public.wh__lich_su(r.id, 'huy',
      jsonb_build_object('trang_thai', r.review_status, 'internal_code', r.internal_code, 'reviewed_by', r.reviewed_by, 'reviewed_at', r.reviewed_at, 'note', r.note),
      jsonb_build_object('trang_thai', 'rejected'), p || jsonb_build_object('ly_do', v_ly_bo));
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
