import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export function capNhatNhanTin(file) {
  const data=JSON.parse(readFileSync(file,'utf8'))
  const group=data.groups?.['1491298082510475264']
  if(!group || !Array.isArray(group.allowFrom) || !group.allowFrom.length) throw new Error('THIEU_DANH_SACH_NGUOI_GOI')
  if(group.requireMention===false) return
  group.requireMention=false
  writeFileSync(`${file}.tmp`,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',mode:0o600})
  renameSync(`${file}.tmp`,file)
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href) capNhatNhanTin(process.argv[2])
