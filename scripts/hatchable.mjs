
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import './build.mjs'
const read=p=>readFileSync(p,'utf8')
const dest='outputs/hatchable/'
for(const folder of ['api','public','migrations','lib'])mkdirSync(dest+folder,{recursive:true})
const put=(f,s)=>writeFileSync(dest+f,s)
const worker=read('dist/server/index.js')
const logic=worker.slice(0,worker.indexOf('\nconst page='))
if(!logic.endsWith('})()\n'))throw Error('Check worker format')
const code=logic
 .replace("Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})",'({body,status})')
 .replace('export async function handler(request,env)','async function handler(request,env)')
if(code.includes('Response.json'))throw Error('Check hosting adapter')
put('lib/table.js',code+'\nexport {handler}\n')
put('api/table.js',`import {db,events} from 'hatchable'
import {handler} from 'lib/table.js'
export const access='public'
export const methods=['POST']

// Preserve optimistic concurrency when two players arrive or act concurrently.
const DB={
 prepare(sql){
  let i=0
  const text=sql.replace(/\\?/g,()=>'$'+(++i))
  return {bind(...values){
   return {
    async first(){return (await db.query(text,values)).rows[0]},
    async run(){const result=await db.query(text,values);return {meta:{changes:Number(result.rowCount)}}}
   }
  }}
 }
}
export default async function table(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const contentType=req.headers?.['content-type']||req.headers?.['Content-Type']||''
 const request={method:req.method,headers:{get:()=>contentType},text:async()=>typeof req.body==='string'?req.body:JSON.stringify(req.body??null)}
 try{
  const input=req.body
  let updated=false
  const scopedDB={prepare(sql){
    return {bind(...args){
      const statement=DB.prepare(sql).bind(...args)
      return {first:statement.first,async run(){
        const result=await statement.run()
        if(result.meta.changes&&sql.startsWith('UPDATE')){
          const room=JSON.parse(args[0])
          updated=input.op!=='state'||room.deadline>0||room.hand?.phase==='complete'
        }else if(result.meta.changes&&sql.startsWith('DELETE FROM rooms WHERE code'))updated=true
        return result
      }}
    }}
  }}
  const {body,status}=await handler(request,{DB:scopedDB})
  if(updated&&input.code){
    try{await events.publish('table-'+input.code,'changed',{turn:body.turn??null})}catch{}
  }
  if(status!==200)return res.status(status).json(body)
  return res.json(body)
 }catch{
  return res.status(500).json({error:'Unable to load the table. Try again.'})
 }
}
`)
const [rooms,index]=read('drizzle/0000_rooms.sql').replace('updated INTEGER','updated BIGINT').split('--> statement-breakpoint')
put('migrations/0001_rooms.sql',rooms.trimEnd()+'\n\n')
put('migrations/0002_expiry.sql',index.trim()+'\n')
copyFileSync('scripts/live-channel.js',dest+'api/events-token.js')
const page=JSON.parse(worker.split('\nconst page=')[1].split(';\nconst art=')[0])
const html=page.replace("fetch('/api',","fetch('/api/table',")
 .replace('<script>', '<script src="/__hatchable/events.js"></script><script>')
 .replace('setInterval(poll,offline?500:1100)',()=>read('scripts/live-client.js'))
 .replace('r=next;offset=r.now-Date.now()', 'r=next;offset=r.now-Date.now();liveUpdates()')
 .replaceAll('finally{busy=false','finally{if(refreshPending)syncAfterChange();busy=false')
 .replace('finally{polling=false}', 'finally{polling=false;if(refreshPending)syncAfterChange()}')
 .replace("btn('history','Hand history')","btn('history','Hand history')+btn('refresh','Refresh table')")
 .replace("case 'menu':return menu()", "case 'refresh':$('modal').close();return poll()\n  case 'menu':return menu()")
put('public/index.html',html)
copyFileSync('river.jpg',dest+'public/river.jpg')
put('hatchable.toml','# Riverclub uses anonymous invitation codes and a public POST endpoint.\n')
