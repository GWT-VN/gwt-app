import { createHash } from 'node:crypto'

export const CHANNEL = '1491298082510475264'
export const BOOK = '1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk'
export const SHEET = 457279497
export const HEADERS = ['Mã đơn nội bộ','Mã đơn đối tác','Ngày nhận đơn','Kênh','Chi tiết kênh','Khách hàng','SĐT','Địa chỉ','Tỉnh/Thành','Mã SP','Mã chuẩn','Tên SP','Số lượng','Đơn giá sau VAT','VAT %','Đơn giá trước VAT','Thành tiền sau VAT','Thành tiền trước VAT','Tình trạng hàng','Tình trạng thanh toán','Tháng lắp đặt','Ghi chú','Kích hoạt BH']
export const FORMULAS = {
  10: '=ARRAYFORMULA(IF($J2:$J="","",IFERROR(VLOOKUP($J2:$J,REF_MASP!$A:$B,2,FALSE),"⚠ chưa chuẩn")))',
  11: '=ARRAYFORMULA(IF($J2:$J="","",IFERROR(VLOOKUP($J2:$J,REF_MASP!$A:$C,3,FALSE),"")))',
  15: '=ARRAYFORMULA(IF(($N2:$N="")+($O2:$O="")>0,"",IF(ISNUMBER($O2:$O),$N2:$N/(1+$O2:$O),$N2:$N)))',
  16: '=ARRAYFORMULA(IF(($M2:$M="")+($N2:$N="")>0,"",$M2:$M*$N2:$N))',
  17: '=ARRAYFORMULA(IF(($M2:$M="")+($P2:$P="")>0,"",$M2:$M*$P2:$P))',
}
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ','d').replaceAll('Đ','D').toLowerCase().replace(/\s+/g,' ').trim()
const val = c => { const v = c?.userEnteredValue ?? c?.effectiveValue ?? {}; return v.stringValue ?? v.numberValue ?? v.boolValue ?? '' }
const hash = o => createHash('sha256').update(JSON.stringify(o)).digest('hex')
const fail = code => { throw new Error(code) }
const dayVN = s => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(s))
const serialDate = d => (Date.parse(`${d}T00:00:00Z`) - Date.UTC(1899,11,30)) / 86400000
const marker = (id, n) => `[Bap:${id}:${n}]`
// W has an unchecked warranty checkbox pre-filled down the live grid; preserve it but it is not an order.
const occupied=row=>(row?.values??[]).some((c,j)=>!FORMULAS[j]&&c?.userEnteredValue&&val(c)!==''&&!(j===22&&c.userEnteredValue.boolValue===false))
const rowHash=row=>hash((row?.values??[]).map((c,j)=>FORMULAS[j]?null:c?.userEnteredValue))
const GENERIC_NAMES=new Set(['bo','loc','loi','may','nuoc','uong','ge','cho','cua','va','dung','voi','the','filter','water','system'])
function tenNguonKhopDuyNhat(refs,content,canonical) {
  const words=new Set(content.split(/[^a-z0-9]+/)), scores=new Map()
  for(const r of refs) {
    const tokens=[...new Set(norm(r[2]).split(/[^a-z0-9]+/).filter(t=>t.length>=2&&!GENERIC_NAMES.has(t)))]
    if(tokens.length&&tokens.every(t=>words.has(t))) scores.set(norm(r[1]),Math.max(scores.get(norm(r[1]))??0,tokens.length))
  }
  const max=Math.max(0,...scores.values()), best=[...scores].filter(([,n])=>n===max).map(([code])=>code)
  // "NF + DN810" cụ thể hơn máy "DN810"; ngang điểm khác mã thì không đoán.
  return best.length===1&&best[0]===norm(canonical)
}

// Chỉ snapshot có hợp đồng đã đo: công thức khác/đổi vị trí phải được Sales xem lại trước.
export function inspect(snapshot) {
  if (snapshot.spreadsheetId !== BOOK) fail('SAI_WORKBOOK')
  const s = snapshot.sheets.find(x => x.properties.sheetId === SHEET && x.properties.title === 'DON_TANG')
  if (!s || s.data?.length !== 1 || s.data[0].startRow || s.data[0].startColumn) fail('CAU_TRUC_SHEET')
  const rows = s.data[0].rowData ?? []
  if (HEADERS.some((h,c) => val(rows[0]?.values?.[c]) !== h)) fail('CAU_TRUC_HEADER')
  if ((rows[0]?.values ?? []).slice(23).some(c => val(c) !== '')) fail('CAU_TRUC_COT_MOI')
  for (const [c,f] of Object.entries(FORMULAS))
    if (rows[1]?.values?.[c]?.userEnteredValue?.formulaValue !== f) fail('CONG_THUC_NGUON_DOI')
  for (let r=1;r<rows.length;r++) for (let c=0;c<(rows[r].values?.length??0);c++) {
    const cell=rows[r].values[c], formula=cell?.userEnteredValue?.formulaValue
    if (formula && !(r===1 && FORMULAS[c]===formula)) fail('CONG_THUC_NGOAI_HOP_DONG')
    if (cell?.effectiveValue?.errorValue) fail('CONG_THUC_DANG_LOI')
    if (r>1 && FORMULAS[c] && cell?.userEnteredValue && val(cell)!=='') fail('CONG_THUC_SPILL_BI_CHAN')
  }
  const refSheet=snapshot.sheets.find(x => x.properties.title==='REF_MASP')
  const refs=(refSheet?.data?.[0]?.rowData??[]).slice(1).map(r=>(r.values??[]).map(val)).filter(r=>r[0])
  if (!refs.length) fail('THIEU_REF_MASP')
  return { rows, refs, capacity:s.properties.gridProperties.rowCount }
}

export function taoWriter(io) {
  const verifySource=async a=>{
    if(io.channelId!==CHANNEL) fail('SAI_KENH')
    const m=await io.message(a.message_id)
    if(!m || m.id!==a.message_id || m.channel_id!==CHANNEL || m.author?.bot || !io.allowedAuthors().includes(m.author?.id)) fail('TIN_NGUON_KHONG_HOP_LE')
    if(m.message_reference && m.message_reference.type!==1) fail('TIN_BO_SUNG_CAN_DOI_SOAT')
    if(a.tu_anh && !io.imageSeen?.(m)) fail('ANH_CHUA_DOC_BANG_BOT')
    if(!a.tu_anh&&!m.content?.trim()) fail('TIN_CHI_CO_ANH_CAN_BO_SUNG_CHU')
    return m
  }
  return {
    async xem(tu_khoa='') {
      if(io.channelId!==CHANNEL) fail('SAI_KENH')
      const s=inspect(await io.read()), q=norm(tu_khoa)
      return {
        ma_sp:s.refs.filter(r=>!q||norm(r.join(' ')).includes(q)).slice(0,25).map(r=>({ma:r[0],ma_chuan:r[1],ten:r[2]})),
        don:s.rows.slice(1).map((r,i)=>({dong:i+2,ma_don:val(r.values?.[0]),thieu_ma_don:!val(r.values?.[0]),nguoi_nhan:val(r.values?.[5]),ma_sp:val(r.values?.[9]),so_luong:val(r.values?.[12])}))
          .filter(r=>(r.ma_don||r.nguoi_nhan||r.ma_sp)&&q&&norm(`${r.nguoi_nhan} ${r.ma_sp}`).includes(q)).slice(0,25),
        cho_doi_soat:(await io.pending()).map(x=>x.id),
      }
    },
    async ghi(a) {
      return io.lock(async()=>{
        const m=await verifySource(a), content=norm(m.content)
        // Nhóm này báo việc đã làm; không ép thêm chữ "đã", nhưng lời hỏi/dự kiến vẫn bị chặn.
        if((!a.tu_anh&&!/(?:^|\W)tang(?:\W|$)/.test(content)) || /\?|khong ghi so|(?:chua|se|du kien|xin|de xuat|khong|can|muon|nen|co the)\s.{0,20}tang/.test(content)) fail('CHUA_PHAI_BAO_DA_TANG')
        if(!a.nguoi_nhan?.trim() || (!a.tu_anh&&!content.includes(norm(a.nguoi_nhan)))) fail('NGUOI_NHAN_KHONG_CO_TRONG_TIN')
        if(!Array.isArray(a.hang)||!a.hang.length||a.hang.length>20) fail('THIEU_HANG')
        const sourceHash=hash({content:m.content,edited:m.edited_timestamp,attachments:(m.attachments??[]).map(x=>x.id),items:a.hang,recipient:a.nguoi_nhan,purpose:a.muc_dich,cost:a.nguon_chi_phi})
        let plan=await io.load(a.message_id)
        if(plan && plan.hash!==sourceHash) fail('DA_GHI_KHAC_NOI_DUNG_CAN_DOI_SOAT')
        if(!plan&&(await io.pending()).length) fail('DANG_CO_LUOT_CHUA_XAC_MINH')
        const before=await io.read(), s=inspect(before)
        if(plan) {
          const hits=plan.lines.map(x=>s.rows[x.row]?.values?.[21]).filter((x,i)=>String(val(x)).includes(marker(a.message_id,i+1)))
          if(hits.length===plan.lines.length) {
            for(const line of plan.lines) for(const [c,v] of Object.entries(line.cells))
              if(JSON.stringify(s.rows[line.row]?.values?.[c]?.userEnteredValue)!==JSON.stringify(v)) fail('DONG_DA_GHI_BI_SUA_CAN_DOI_SOAT')
            await io.save(a.message_id,{...plan,status:'DONE'})
            return {ma_don:plan.code,dong:plan.lines.map(x=>x.row+1),da_co:true,bo_sung_dong_co_san:plan.mode==='LINK_EXISTING'}
          }
          if(hits.length || plan.status==='DONE') fail('TRANG_THAI_KHONG_KHOP_CAN_DOI_SOAT')
        } else {
          const date=dayVN(m.timestamp)
          // Không tự nhập lại kho lịch sử lúc khởi động; tin cũ phải đối soát riêng.
          const now=io.now?.()??Date.now()
          if(now-Date.parse(m.timestamp)>7*86400000 || Date.parse(m.timestamp)>now+300000) fail('TIN_CU_CAN_DOI_SOAT')
          const goods=a.hang.map(it=>{
            if(!Number.isSafeInteger(it.so_luong)||it.so_luong<1||it.so_luong>1000) fail('SO_LUONG_KHONG_HOP_LE')
            const quantityText=content.replace(/\b\d{1,2}[/.\-]\d{1,2}(?:[/.\-]\d{2,4})?\b/g,'')
            if(!a.tu_anh&&!new RegExp(`(?:^|[^a-z0-9])0?${it.so_luong}(?:$|[^a-z0-9])`).test(quantityText)) fail('SO_LUONG_KHONG_CO_TRONG_TIN')
            const matches=s.refs.filter(r=>norm(r[0])===norm(it.ma_sp))
            if(matches.length!==1 || !matches[0][1] || String(matches[0][1]).startsWith('⚠')) fail('MA_SP_CHUA_RO')
            if(!a.tu_anh&&!content.replace(/[^a-z0-9]/g,'').includes(norm(it.ma_sp).replace(/[^a-z0-9]/g,''))&&!tenNguonKhopDuyNhat(s.refs,content,matches[0][1])) fail('MA_SP_KHONG_CO_TRONG_TIN')
            if(it.serial && !a.tu_anh&&!content.includes(norm(it.serial))) fail('SERIAL_KHONG_CO_TRONG_TIN')
            return {...it,ma_sp:String(matches[0][0]),ma_chuan:String(matches[0][1])}
          })
          for(let i=0;i<goods.length;i++) for(let j=0;j<i;j++) {
            const a=goods[i],b=goods[j]
            if((a.serial&&b.serial&&norm(a.serial)===norm(b.serial)) || (norm(a.ma_chuan)===norm(b.ma_chuan)&&(!a.serial||!b.serial))) fail('HANG_LAP_TRONG_TIN')
          }
          for(const k of ['muc_dich','nguon_chi_phi']) if(a[k]&&!a.tu_anh&&!content.includes(norm(a[k]))) fail('NOI_DUNG_KHONG_CO_TRONG_TIN')
          const existing=goods.map(item=>s.rows.slice(1).flatMap((r,i)=>{
            const existing=val(r.values?.[9]),ref=s.refs.find(x=>norm(x[0])===norm(existing))
            return norm(val(r.values?.[5]))===norm(a.nguoi_nhan)&&norm(ref?.[1]||existing)===norm(item.ma_chuan)&&Number(val(r.values?.[12]))===item.so_luong?[i+1]:[]
          }))
          let linkRow=null
          if(existing.some(x=>x.length)) {
            if(goods.length!==1||existing[0].length!==1) fail('NGHI_TRUNG_DON_CU_CAN_DOI_SOAT')
            linkRow=existing[0][0]
            const v=s.rows[linkRow].values
            if(val(v[0])!==''||val(v[21])!==''||Number(val(v[2]))!==serialDate(date)) fail('NGHI_TRUNG_DON_CU_CAN_DOI_SOAT')
          }
          const prefix=date.slice(2).replaceAll('-','')+'-T'
          const max=Math.max(0,...s.rows.map(r=>String(val(r.values?.[0]))).filter(x=>x.startsWith(prefix)).map(x=>Number(x.slice(prefix.length))||0))
          if(max>=999) fail('HET_MA_DON_TRONG_NGAY')
          const code=prefix+String(max+1).padStart(3,'0')
          const row=linkRow??Math.max(1,...s.rows.map((r,i)=>occupied(r)?i:0))+1
          if(row+goods.length>s.capacity) fail('HET_HANG_TRONG_GRID')
          const lines=goods.map((it,i)=>{
            const note=[marker(a.message_id,i+1),`Nguồn: https://discord.com/channels/1484009253831315456/${CHANNEL}/${a.message_id}`,
              `Ngày nhận thông báo tặng: ${date}; ngày xuất thực tế chưa xác minh.`,linkRow!==null&&'Đối soát dòng nhập sẵn; chỉ bổ sung mã đơn và nguồn.',a.tu_anh&&'Dữ liệu trích từ ảnh nguồn; chưa xác minh độc lập.',a.muc_dich&&`Mục đích: ${a.muc_dich}`,
              a.nguon_chi_phi&&`Nguồn chi phí: ${a.nguon_chi_phi}`,it.serial&&`Serial: ${it.serial}`].filter(Boolean).join('\n')
            const cells=linkRow!==null?{0:{stringValue:code},21:{stringValue:note}}:{0:{stringValue:code},2:{numberValue:serialDate(date)},5:{stringValue:a.nguoi_nhan.trim()},9:{stringValue:it.ma_sp},12:{numberValue:it.so_luong},21:{stringValue:note}}
            return {row:row+i,cells,...(linkRow!==null?{expected:rowHash(s.rows[linkRow])}:{})}
          })
          plan={hash:sourceHash,code,lines,status:'PREPARED',mode:linkRow!==null?'LINK_EXISTING':'NEW'}
          await io.save(a.message_id,plan)
        }
        // Re-read before the atomic batch; never overwrite an existing input value, including manual price/note.
        const current=inspect(await io.read())
        for(const line of plan.lines) {
          if(line.expected) {
            if(rowHash(current.rows[line.row])!==line.expected) fail('DONG_DICH_VUA_THAY_DOI')
          } else if(occupied(current.rows[line.row])) fail('DONG_DICH_DA_CO_DU_LIEU')
        }
        const fresh=await verifySource(a)
        if(fresh.content!==m.content || fresh.edited_timestamp!==m.edited_timestamp || hash((fresh.attachments??[]).map(x=>x.id))!==hash((m.attachments??[]).map(x=>x.id))) fail('TIN_NGUON_VUA_THAY_DOI')
        const requests=plan.lines.flatMap(line=>Object.entries(line.cells).map(([c,v])=>({updateCells:{start:{sheetId:SHEET,rowIndex:line.row,columnIndex:Number(c)},rows:[{values:[{userEnteredValue:v}]}],fields:'userEnteredValue'}})))
        await io.write(requests)
        const after=inspect(await io.read())
        for(const line of plan.lines) for(const [c,v] of Object.entries(line.cells))
          if(JSON.stringify(after.rows[line.row]?.values?.[c]?.userEnteredValue)!==JSON.stringify(v)) fail('CHUA_XAC_MINH_GHI_SHEET')
        await io.save(a.message_id,{...plan,status:'DONE'})
        return {ma_don:plan.code,dong:plan.lines.map(x=>x.row+1),da_co:false,bo_sung_dong_co_san:plan.mode==='LINK_EXISTING'}
      })
    },
  }
}
