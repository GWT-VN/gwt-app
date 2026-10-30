// Google auth stays inside the server process; tools never return credentials or raw API errors.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { google } from 'googleapis'
import { getAuthClient } from '../bo-may/lib/google-auth.mjs'
import { voiKhoa } from '../chung/khoa.mjs'
import { taoWriter, BOOK } from './writer.mjs'

export function taoGoogleWriter({ channelId, channelDir, message, imageSeen }) {
  const admin=dirname(dirname(fileURLToPath(import.meta.url)))
  for(const [key,name] of [['GOOGLE_OAUTH_CREDENTIALS_JSON','credentials.json'],['GOOGLE_OAUTH_TOKEN_JSON','token.json']]) {
    const p=join(admin,'bo-may',name)
    if(!process.env[key]&&existsSync(p)) process.env[key]=readFileSync(p,'utf8')
  }
  const api=google.sheets({version:'v4',auth:getAuthClient()})
  const stateFile=join(channelDir,'.don-tang-state.json')
  const load=()=>existsSync(stateFile)?JSON.parse(readFileSync(stateFile,'utf8')):{}
  return taoWriter({
    channelId,
    message,
    imageSeen,
    allowedAuthors:()=>JSON.parse(readFileSync(join(admin,'..','kenh','nguoi-goi.json'),'utf8')).ids,
    lock:fn=>voiKhoa(join(homedir(),'Bots','.khoa','don-tang-ghi'),fn,{choMs:10000}),
    load:async key=>load()[key],
    pending:async()=>Object.entries(load()).filter(([,v])=>v.status==='PREPARED').map(([id,v])=>({id,...v})),
    save:async(key,v)=>{
      const state=load(); state[key]=v
      writeFileSync(`${stateFile}.tmp`,JSON.stringify(state),{encoding:'utf8',mode:0o600})
      renameSync(`${stateFile}.tmp`,stateFile)
    },
    read:async()=> (await api.spreadsheets.get({spreadsheetId:BOOK,ranges:['DON_TANG','REF_MASP!A1:C1000'],includeGridData:true,
      fields:'spreadsheetId,sheets(properties(sheetId,title,gridProperties),data(startRow,startColumn,rowData(values(userEnteredValue,effectiveValue))))'},{timeout:30000,retry:false})).data,
    write:async requests=>{await api.spreadsheets.batchUpdate({spreadsheetId:BOOK,requestBody:{requests}},{timeout:30000,retry:false})},
  })
}
