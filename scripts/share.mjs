
import {fork,spawn,spawnSync} from 'node:child_process'
if(spawnSync('cloudflared',['--version']).error){
 if(process.platform!=='darwin'||spawnSync('brew',['--version']).error)throw Error('Install cloudflared and run npm run share again.')
 console.log('Installing Cloudflare Tunnel with Homebrew…')
 const result=spawnSync('brew',['install','cloudflared'],{stdio:'inherit'})
 if(result.status!==0)process.exit(1)
}
const child=fork('server.mjs',{env:{...process.env,HOST:'127.0.0.1',PORT:'0'}})
let tunnel
function end(){tunnel?.kill();child.kill()}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,end)
child.once('exit',code=>{tunnel?.kill();process.exitCode=code||0})
child.once('message',port=>{
 tunnel=spawn('cloudflared',['tunnel','--url','http://127.0.0.1:'+port,'--no-autoupdate'],{stdio:['ignore','pipe','pipe']})
 let opened=false
 function output(chunk){
  const text=chunk.toString()
  const url=text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i)?.[0]
  if(url&&!opened){
   opened=true
   console.log('\nOpen '+url+' to create a table, then use Invite players. Keep this terminal running. Ctrl+C stops sharing.\n')
   if(process.platform==='darwin')setTimeout(()=>spawn('open',[url]),3500)
  }else if(!opened||text.includes('ERR'))console.log(text.trim())
 }
 tunnel.stderr.on('data',output);tunnel.stdout.on('data',output)
 tunnel.on('exit',()=>child.kill())
 tunnel.on('error',err=>{console.error(err.message);child.kill()})
})

