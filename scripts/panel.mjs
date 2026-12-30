import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
const dir=join(dirname(fileURLToPath(import.meta.url)),'../panel-src')
const files=readdirSync(dir).filter(f=>f.endsWith('.inc')).sort()
const code='// Meanwhile 设置面板\n'+files.map(f=>readFileSync(join(dir,f),'utf8')).join('')
new Function('React','h','ui','call',code)
writeFileSync(join(dir,'../modules/meanwhile/panel.js'),code)
