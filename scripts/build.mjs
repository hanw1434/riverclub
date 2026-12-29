
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir,copyFileSync,existsSync} from 'node:fs'
const source=f=>read(f,'utf8')
const mod=(f,names)=>`const {${names}}=(()=>{\n${source(f+'.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'')}\nreturn {${names}}})()\n`
const server=mod('settle','settle')+mod('engine','start,act,legal,view')+mod('combos','combo,beats,suggest')+mod('landlord','startLand,actLand,legalLand,viewLand')+mod('party','startParty,actParty,viewParty,legalParty,autoParty,customPack')+mod('mahjong-score','scoreMJ')+mod('mahjong','startMJ,actMJ,legalMJ,viewMJ,autoMJ')+mod('service','handler')
const brand=JSON.parse(source('brand.json')).replaceAll('&','&amp;')
const html=source('index.html').replaceAll('__BRAND__',()=>brand).replace('/*STYLE*/',()=>['app.css','tiles.css','mahjong.css','rack.css'].map(source).join('\n'))
const app=['tiles.js','rack.js','mahjong-ui.js','client.js'].map(source).join('\n;\n')
const jpg=read('river.jpg').toString('base64')
mkdir('dist/server',{recursive:true})
mkdir('dist/.openai',{recursive:true})
mkdir('outputs',{recursive:true})
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
const shell=html.replace('/*CLIENT*/',()=>app)
write('dist/server/index.js',server+'\nconst page='+JSON.stringify(shell)+';\nconst art='+JSON.stringify(jpg)+';\n'+source('worker.js'))
const demo=server+source('scripts/offline.js')
write('outputs/Practice.html',html.replace('/river.jpg','data:image/jpeg;base64,'+jpg).replace('/*CLIENT*/',()=>demo+'\n;(()=>{\n'+app+'\n})()'))

