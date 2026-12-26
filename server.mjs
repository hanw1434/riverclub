
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import site from './dist/server/index.js'
const db=new DatabaseSync(process.env.ROOM_DB||'rooms.sqlite')
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;')
if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='rooms'").get()){
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
}
const DB={
 prepare(sql){
  const stmt=db.prepare(sql)
  return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}
 }
}
export async function serve(req,res){
 try{
  const chunks=[]
  let size=0
  for await(const chunk of req){
   size+=chunk.length
   if(size>540672){res.writeHead(413).end();return}
   chunks.push(chunk)
  }
  const request=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined})
  const reply=await site.fetch(request,{DB})
  res.writeHead(reply.status,Object.fromEntries(reply.headers.entries()))
  if(reply.headers.get('Content-Type')?.startsWith('text/html')){
   const brand=JSON.parse(readFileSync('brand.json','utf8')).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
   res.end((await reply.text()).replace(/<(title|h1)>[^<]*<\/(title|h1)>/g,(_,tag)=>'<'+tag+'>'+brand+'</'+tag+'>'))
  }else res.end(Buffer.from(await reply.arrayBuffer()))
 }catch{res.writeHead(400).end('Invalid request')}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
const server=createServer(serve)
server.listen(Number(process.env.PORT||3789),process.env.HOST||'127.0.0.1',()=>{
 console.log('Table server ready at http://127.0.0.1:'+server.address().port)
 if(process.send)process.send(server.address().port)
})

}
