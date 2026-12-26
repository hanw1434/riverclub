
let connection,deadlineTimer,changeTimer,refreshPending=false
function syncAfterChange(){
 clearTimeout(changeTimer)
 changeTimer=setTimeout(async()=>{
  if(polling||busy){refreshPending=true;return}
  refreshPending=false
  await poll()
 },140)
}
function liveUpdates(){
 if(!connection&&window.hatchable?.events){
  connection=window.hatchable.events.connect({authUrl:'/api/events-token?code='+r.code})
  const channel=connection.channel('table-'+r.code)
  channel.on('changed',syncAfterChange)
  channel.on('$reset',syncAfterChange)
  setTimeout(syncAfterChange,850)
 }
 clearTimeout(deadlineTimer)
 if(r.deadline){
  const lag=isHost()?90:700+r.me*90
  deadlineTimer=setTimeout(syncAfterChange,Math.max(0,r.deadline-r.now)+lag)
 }
}
// Renew the host lease only. Move updates are delivered by the table channel.
setInterval(()=>{if(r&&isHost()&&!busy&&!polling)poll()},55000)
window.addEventListener('online',syncAfterChange)

