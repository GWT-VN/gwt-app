import test from 'node:test'
import assert from 'node:assert/strict'
import { taoWriter } from './writer.mjs'

// Literal contract, independent of the implementation's header/formula constants.
const HEADERS = ['Mã đơn nội bộ','Mã đơn đối tác','Ngày nhận đơn','Kênh','Chi tiết kênh','Khách hàng','SĐT','Địa chỉ','Tỉnh/Thành','Mã SP','Mã chuẩn','Tên SP','Số lượng','Đơn giá sau VAT','VAT %','Đơn giá trước VAT','Thành tiền sau VAT','Thành tiền trước VAT','Tình trạng hàng','Tình trạng thanh toán','Tháng lắp đặt','Ghi chú','Kích hoạt BH']
const FORMULAS = {
  10:'=ARRAYFORMULA(IF($J2:$J="","",IFERROR(VLOOKUP($J2:$J,REF_MASP!$A:$B,2,FALSE),"⚠ chưa chuẩn")))',
  11:'=ARRAYFORMULA(IF($J2:$J="","",IFERROR(VLOOKUP($J2:$J,REF_MASP!$A:$C,3,FALSE),"")))',
  15:'=ARRAYFORMULA(IF(($N2:$N="")+($O2:$O="")>0,"",IF(ISNUMBER($O2:$O),$N2:$N/(1+$O2:$O),$N2:$N)))',
  16:'=ARRAYFORMULA(IF(($M2:$M="")+($N2:$N="")>0,"",$M2:$M*$N2:$N))',
  17:'=ARRAYFORMULA(IF(($M2:$M="")+($P2:$P="")>0,"",$M2:$M*$P2:$P))',
}

const CH = '1491298082510475264', MSG = '1564828421220077610'
const text = (s) => ({ userEnteredValue: { stringValue: s }, effectiveValue: { stringValue: s } })
function fixture() {
  const rows = Array.from({ length: 20 }, () => ({ values: [] }))
  rows[0].values = HEADERS.map(text)
  for (const [c, f] of Object.entries(FORMULAS)) rows[1].values[Number(c)] = { userEnteredValue: { formulaValue: f } }
  rows[1].values[0] = text('261028-T001')
  rows[1].values[5] = text('Khách cũ')
  const snapshot = { spreadsheetId: '1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk', sheets: [
    { properties: { title: 'DON_TANG', sheetId: 457279497, gridProperties: { rowCount: 20, columnCount: 40 } }, data: [{ startRow: 0, startColumn: 0, rowData: rows }] },
    { properties: { title: 'REF_MASP' }, data: [{ rowData: [{ values: ['Mã SP', 'Mã chuẩn', 'Tên SP'].map(text) }, { values: ['CTS10NB', 'CTS10NB', 'Máy CTS10'].map(text) }] }] },
  ] }
  let writes = 0, failAfterWrite = false
  const state = new Map()
  let chain = Promise.resolve()
  const io = {
    read: async () => structuredClone(snapshot),
    write: async (requests) => {
      writes++
      for (const { updateCells: u } of requests) {
        assert.equal(u.start.sheetId, 457279497)
        assert.equal(u.fields, 'userEnteredValue')
        assert.ok(![10, 11, 15, 16, 17].includes(u.start.columnIndex), 'never touch formula columns or spill')
        rows[u.start.rowIndex].values[u.start.columnIndex] = structuredClone(u.rows[0].values[0])
      }
      if (failAfterWrite) { failAfterWrite = false; throw new Error('NETWORK_TIMEOUT') }
    },
    load: async (key) => structuredClone(state.get(key)),
    save: async (key, value) => state.set(key, structuredClone(value)),
    pending: async () => [...state.entries()].filter(([,v])=>v.status==='PREPARED').map(([id,v])=>({id,...v})),
    lock: (fn) => { const result = chain.then(fn); chain = result.catch(() => {}); return result },
    message: async () => ({ id: MSG, channel_id: CH, author: { id: '1600000000000000001' }, timestamp: '2026-10-30T05:00:00Z', content: 'Đã tặng khách thử CTS10NB SL 2. Serial SN0001. Mục đích: hỗ trợ.' }),
    allowedAuthors: () => ['1600000000000000001'],
    now: () => Date.parse('2026-10-30T06:00:00Z'),
  }
  const writer = taoWriter({ ...io, channelId: CH })
  return { writer, io, rows, snapshot, state, writes: () => writes, failNext: () => { failAfterWrite = true } }
}
const input = { message_id: MSG, nguoi_nhan: 'khách thử', hang: [{ ma_sp: 'CTS10NB', so_luong: 2, serial: 'SN0001' }], muc_dich: 'hỗ trợ' }

test('adds only typed input cells, keeps formula anchors/spill and existing rows untouched', async () => {
  const f = fixture(), before = structuredClone(f.rows)
  const r = await f.writer.ghi(input)
  assert.equal(r.ma_don, '261030-T001')
  assert.equal(f.rows[2].values[0].userEnteredValue.stringValue, '261030-T001')
  assert.equal(f.rows[2].values[9].userEnteredValue.stringValue, 'CTS10NB')
  assert.equal(f.rows[2].values[12].userEnteredValue.numberValue, 2)
  assert.match(f.rows[2].values[21].userEnteredValue.stringValue, /SN0001/)
  assert.deepEqual(f.rows[1], before[1])
  for (const c of [10, 11, 15, 16, 17]) assert.equal(f.rows[2].values[c], undefined)
})

test('repeating the message and retrying after a lost response do not create a second order', async () => {
  const f = fixture(); f.failNext()
  await assert.rejects(f.writer.ghi(input), /NETWORK_TIMEOUT/)
  const r = await f.writer.ghi(input)
  assert.equal(r.ma_don, '261030-T001')
  await f.writer.ghi(input)
  assert.equal(f.writes(), 1)
})

test('changed source/payload after recording is rejected rather than silently overwritten', async () => {
  const f = fixture(); await f.writer.ghi(input)
  await assert.rejects(f.writer.ghi({ ...input, hang: [{ ma_sp: 'CTS10NB', so_luong: 1 }] }), /DA_GHI_KHAC_NOI_DUNG/)
  assert.equal(f.writes(), 1)
})

test('wrong channel, bot source, missing quantity, invented item or recipient never writes', async () => {
  const f = fixture()
  await assert.rejects(taoWriter({ ...f.io, channelId: '1600000000000000999' }).ghi(input), /SAI_KENH/)
  await assert.rejects(taoWriter({ ...f.io, channelId: CH, message: async () => ({ author: { bot: true } }) }).ghi(input), /TIN_NGUON/)
  for (const bad of [
    { ...input, nguoi_nhan: 'người không có trong tin' },
    { ...input, hang: [{ ma_sp: 'WH30A', so_luong: 2 }] },
    { ...input, hang: [{ ma_sp: 'CTS10NB', so_luong: 0 }] },
  ]) await assert.rejects(f.writer.ghi(bad))
  assert.equal(f.writes(), 0)
})

test('header change, missing anchor, formula added to an input column stop before writing', async () => {
  for (const mutate of [
    (f) => { f.rows[0].values[9] = text('Mã mới') },
    (f) => { f.rows[1].values[10] = {} },
    (f) => { f.rows[3].values[9] = { userEnteredValue: { formulaValue: '=1' } } },
  ]) { const f = fixture(); mutate(f); await assert.rejects(f.writer.ghi(input), /CAU_TRUC|CONG_THUC/); assert.equal(f.writes(), 0) }
})

test('a row containing manual data outside the write whitelist is never considered empty', async () => {
  const f = fixture(); f.rows[2].values[13] = { userEnteredValue: { numberValue: 123 } }
  await f.writer.ghi(input)
  assert.equal(f.rows[2].values[0], undefined)
  assert.equal(f.rows[3].values[0].userEnteredValue.stringValue, '261030-T001')
})

test('legacy data beyond the current headers is preserved and makes that row occupied', async () => {
  const f=fixture(); f.rows[2].values[33]=text('legacy value')
  await f.writer.ghi(input)
  assert.equal(f.rows[2].values[33].userEnteredValue.stringValue,'legacy value')
  assert.equal(f.rows[2].values[0],undefined)
  assert.equal(f.rows[3].values[0].userEnteredValue.stringValue,'261030-T001')
})

test('pre-filled unchecked warranty boxes do not make every unused row look occupied',async()=>{
  const f=fixture()
  for(const r of f.rows.slice(1)) r.values[22]={userEnteredValue:{boolValue:false}}
  await f.writer.ghi(input)
  assert.equal(f.rows[2].values[0].userEnteredValue.stringValue,'261030-T001')
  assert.equal(f.rows[2].values[22].userEnteredValue.boolValue,false)
})

test('an exact unnumbered manual row is linked by filling only its empty order code and source note',async()=>{
  const f=fixture()
  f.rows[2].values[2]={userEnteredValue:{numberValue:46325}}
  f.rows[2].values[5]=text('khách thử')
  f.rows[2].values[9]=text('CTS10NB')
  f.rows[2].values[12]={userEnteredValue:{numberValue:2}}
  f.rows[2].values[13]={userEnteredValue:{numberValue:123}}
  const before=structuredClone(f.rows[2])
  const found=await f.writer.xem('khách thử')
  assert.equal(found.don[0]?.thieu_ma_don,true)
  const r=await f.writer.ghi(input)
  assert.equal(r.bo_sung_dong_co_san,true)
  assert.deepEqual(r.dong,[3])
  assert.equal(f.rows[2].values[0].userEnteredValue.stringValue,'261030-T001')
  assert.match(f.rows[2].values[21].userEnteredValue.stringValue,/Bap:1564828421220077610:1/)
  for(const c of [2,5,9,12,13])assert.deepEqual(f.rows[2].values[c],before.values[c])
  assert.equal(f.rows[3].values[0],undefined)
})

test('manual rows with a different date or existing code/note stay untouched for reconciliation',async()=>{
  for(const extra of [{2:{numberValue:46324}},{0:{stringValue:'EXISTING'}},{21:{stringValue:'manual note'}}]){
    const f=fixture()
    const cells={2:{numberValue:46325},5:{stringValue:'khách thử'},9:{stringValue:'CTS10NB'},12:{numberValue:2},...extra}
    for(const [c,v]of Object.entries(cells))f.rows[2].values[c]={userEnteredValue:v}
    await assert.rejects(f.writer.ghi(input),/NGHI_TRUNG/)
    assert.equal(f.writes(),0)
  }
})

test('a manual row changed after matching is not linked with stale information',async()=>{
  const f=fixture()
  for(const[c,v]of Object.entries({2:{numberValue:46325},5:{stringValue:'khách thử'},9:{stringValue:'CTS10NB'},12:{numberValue:2}}))f.rows[2].values[c]={userEnteredValue:v}
  let reads=0
  const w=taoWriter({...f.io,channelId:CH,read:async()=>{if(++reads===2)f.rows[2].values[12]={userEnteredValue:{numberValue:3}};return f.io.read()}})
  await assert.rejects(w.ghi(input),/DONG_DICH_VUA_THAY_DOI/)
  assert.equal(f.writes(),0)
  assert.equal(f.rows[2].values[12].userEnteredValue.numberValue,3)
})

test('parallel reports use different rows and increment order codes', async () => {
  const f = fixture(), base=await f.io.message()
  const w=taoWriter({...f.io,channelId:CH,message:async id=>({...base,id,content:id===MSG?base.content:base.content.replace('khách thử','khách khác')})})
  const r = await Promise.all([w.ghi(input), w.ghi({ ...input, message_id: '1564828421220077611',nguoi_nhan:'khách khác' })])
  assert.equal(r[0].ma_don, '261030-T001')
  assert.equal(r[1].ma_don, '261030-T002')
  assert.deepEqual(r.map(x=>x.dong),[[3],[4]])
  assert.equal(f.writes(), 2)
})

test('image extraction must first be read through the bot; model digits/dates are not quantities', async () => {
  const f=fixture(), base=await f.io.message()
  const photo={...base,content:'',attachments:[{id:'1600000000000000001',content_type:'image/png'}]}
  await assert.rejects(taoWriter({...f.io,channelId:CH,message:async()=>photo}).ghi({...input,tu_anh:true}),/ANH_CHUA_DOC/)
  const w=taoWriter({...f.io,channelId:CH,message:async()=>photo,imageSeen:()=>true})
  assert.equal((await w.ghi({...input,tu_anh:true})).ma_don,'261030-T001')
  const g=fixture()
  const noQty={...base,content:'Đã tặng khách thử CTS10NB ngày 2/10.'}
  await assert.rejects(taoWriter({...g.io,channelId:CH,message:async()=>noQty}).ghi({...input,muc_dich:undefined,hang:[{ma_sp:'CTS10NB',so_luong:2}]}),/SO_LUONG_KHONG_CO/)
  assert.equal(g.writes(),0)
})

test('a question, planned gift or opt-out message is not a report of a completed gift', async () => {
  for (const content of ['Chưa tặng khách thử CTS10NB SL 2', 'Sẽ tặng khách thử CTS10NB SL 2', 'Tặng khách thử CTS10NB SL 2 được không?', 'Không ghi sổ: đã tặng khách thử CTS10NB SL 2', 'Cần tặng khách thử CTS10NB SL 2']) {
    const f=fixture(), base=await f.io.message()
    const w=taoWriter({...f.io,channelId:CH,message:async()=>({...base,content})})
    await assert.rejects(w.ghi({...input,hang:[{ma_sp:'CTS10NB',so_luong:2}],muc_dich:undefined}),/CHUA_PHAI_BAO_DA_TANG/)
    assert.equal(f.writes(),0)
  }
})

test('a plain gift report in this reporting channel does not need to contain the word da',async()=>{
  const f=fixture(), m=await f.io.message()
  const w=taoWriter({...f.io,channelId:CH,message:async()=>({...m,content:m.content.replace('Đã tặng','Tặng')})})
  assert.equal((await w.ghi(input)).ma_don,'261030-T001')
})

test('descriptive filter plus machine name resolves only a unique more-specific REF product',async()=>{
  const f=fixture(), m=await f.io.message()
  const refs=f.snapshot.sheets[1].data[0].rowData
  refs.push({values:['GT-NF800-F01G','GT-NF800-F01G','Bộ lọc GE NF cho máy DN810'].map(text)})
  refs.push({values:['DN810','GTUN-8500XDS-G','Máy lọc nước GE DN810'].map(text)})
  const source={...m,content:'Tặng khách thử 1 lõi NF cho máy DN810.'}
  const w=taoWriter({...f.io,channelId:CH,message:async()=>source})
  assert.equal((await w.ghi({...input,hang:[{ma_sp:'GT-NF800-F01G',so_luong:1}],muc_dich:undefined})).ma_don,'261030-T001')
  const g=fixture(), r=g.snapshot.sheets[1].data[0].rowData
  r.push(...structuredClone(refs.slice(2)))
  r.push({values:['OTHER-NF','OTHER-NF','Bộ lọc GE NF cho máy DN810'].map(text)})
  await assert.rejects(taoWriter({...g.io,channelId:CH,message:async()=>source}).ghi({...input,hang:[{ma_sp:'GT-NF800-F01G',so_luong:1}],muc_dich:undefined}),/MA_SP_KHONG_CO_TRONG_TIN/)
  assert.equal(g.writes(),0)
})

test('reply additions and a repeated item cannot become extra gift order lines', async()=>{
  const f=fixture(), m=await f.io.message()
  const w=taoWriter({...f.io,channelId:CH,message:async()=>({...m,message_reference:{message_id:'1564828421220077609'}})})
  await assert.rejects(w.ghi(input),/TIN_BO_SUNG/)
  await assert.rejects(f.writer.ghi({...input,hang:[input.hang[0],input.hang[0]]}),/HANG_LAP/)
  assert.equal(f.writes(),0)
})

test('a PREPARED request that failed before mutation keeps its reservation until reconciled', async()=>{
  const f=fixture(), base=await f.io.message(); let first=true
  const w=taoWriter({...f.io,channelId:CH,
    message:async id=>({...base,id,content:id===MSG?base.content:base.content.replace('khách thử','khách khác')}),
    write:async r=>{if(first){first=false;throw new Error('FAILED_BEFORE_WRITE')}return f.io.write(r)},
  })
  const b={...input,message_id:'1564828421220077611',nguoi_nhan:'khách khác'}
  await assert.rejects(w.ghi(input),/FAILED_BEFORE_WRITE/)
  await assert.rejects(w.ghi(b),/DANG_CO_LUOT_CHUA_XAC_MINH/)
  assert.equal(f.writes(),0)
  assert.equal((await w.ghi(input)).ma_don,'261030-T001')
  assert.equal((await w.ghi(b)).ma_don,'261030-T002')
})
