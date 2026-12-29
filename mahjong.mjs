import {scoreMJ} from './mahjong-score.mjs'

const winds=['East','South','West','North']
const name=(r,s)=>r.players.find(p=>p.seat===s).name
const next=(s,i=1)=>(s+i)%4
const sorted=a=>a.sort((a,b)=>a-b)
const count=(a,t)=>a.filter(x=>x===t).length
const label=t=>t<27?(t%9+1)+' '+['characters','bamboo','dots'][Math.floor(t/9)]:
  [...winds,'red dragon','green dragon','white dragon'][t-27]
function wall(withFlowers){
 const a=Array.from({length:withFlowers?144:136},(_,i)=>i<136?Math.floor(i/4):i-102)
 const buf=new Uint32Array(160)
 let pos=0
 for(let i=a.length;i>1;i--){
  let x
  do{
   if(!pos){crypto.getRandomValues(buf);pos=buf.length}
   x=buf[--pos]
  }while(x>=2**32-2**32%i)
  const j=x%i
  ;[a[i-1],a[j]]=[a[j],a[i-1]]
 }
 return a
}
function drawTile(h,p,tail=false){
 while(h.wall.length){
  const t=tail?h.wall.pop():h.wall.shift()
  if(t<34){p.tiles.push(t);return t}
  p.flowers.push(t)
  tail=true
 }
 return null
}
function draw(r,s,replacement=false){
 const h=r.hand,p=h.seats[s]
 h.phase='discard';h.actor=s;h.pending=null;h.replacement=replacement
 sorted(p.tiles)
 h.drawn=drawTile(h,p,replacement)
 if(h.drawn==null)return finish(r,null)
 p.draws++
}
export function startMJ(r){
 if(r.hand&&r.hand.phase!=='complete')throw Error('Finish the current hand')
 if(r.players.length!==4||r.players.some(p=>p.away))throw Error('Mahjong needs four active players')
 if(r.mjRotation===16){
  r.players.forEach(p=>p.stack=0)
  for(const p of Object.values(r.balances||{}))p.stack=0
  r.mjRotation=0
 }
 const rotation=r.mjRotation??0, dealer=rotation%4, round=Math.floor(rotation/4)
 r.button=dealer;r.number++
 const withFlowers=r.settings?.flowers!==false
 const h=r.hand={dealer,round,withFlowers,wall:wall(withFlowers),seats:{},calls:0,log:[winds[round]+' round · '+name(r,dealer)+' is East · '+(withFlowers?'144 tiles':'136 tiles')],result:null,latest:null}
 for(let s=0;s<4;s++)h.seats[s]={wind:next(s,4-dealer),tiles:[],melds:[],flowers:[],river:[],draws:0}
 for(let i=0;i<52;i++)drawTile(h,h.seats[next(dealer,i)])
 for(const p of Object.values(h.seats))sorted(p.tiles)
 draw(r,dealer)
}
function value(h,s,t=null,rob=false){
 const p=h.seats[s],self=t==null
 const first=self&&!h.calls&&p.draws===1
 return scoreMJ({tiles:self?p.tiles:[...p.tiles,t],melds:p.melds,flowers:p.flowers,withFlowers:h.withFlowers!==false,
  wind:p.wind,round:h.round,self,last:!h.wall.length,replacement:self&&h.replacement,rob,
  heaven:first&&s===h.dealer,earth:first&&s!==h.dealer})
}
function finish(r,winner,score,source=null){
 const h=r.hand
 h.actor=null;h.phase='complete';h.pending=null
 const delta=[0,0,0,0]
 if(winner!==null){
  for(const p of r.players)if(p.seat!==winner){
   const cost=score.base*(source===null||source===p.seat?2:1)
   p.stack-=cost;delta[p.seat]=-cost;delta[winner]+=cost
  }
  r.players.find(p=>p.seat===winner).stack+=delta[winner]
  h.log.push(name(r,winner)+' wins '+delta[winner]+' pts · '+score.patterns.join(' · '))
  if(winner!==h.dealer)r.mjRotation=(r.mjRotation??0)+1
 }else h.log.push('Wall exhausted · Draw')
 h.result={winner,source,score,delta,over:r.mjRotation===16}
 h.log.push(h.result.over?'Match complete':winner==null||winner===h.dealer?'East stays':'Dealer rotates')
}
function options(h,s,from,t,rob){
 const tiles=h.seats[s].tiles,choices=[]
 const win=value(h,s,t,rob)
 if(win?.base)choices.push({type:'win',fan:win.fan})
 if(rob||!h.wall.length)return choices
 const n=count(tiles,t)
 if(n===3)choices.push({type:'kong',tiles:[t,t,t,t]})
 if(n>=2)choices.push({type:'pung',tiles:[t,t,t]})
 if(s===next(from)&&t<27){
  for(let a=t-2;a<=t;a++){
   const seq=[a,a+1,a+2]
   if(Math.floor(a/9)===Math.floor((a+2)/9)&&seq.every(x=>x===t||tiles.includes(x)))
    choices.push({type:'chow',tiles:seq})
  }
 }
 return choices
}
function remove(p,t){
 const i=p.tiles.indexOf(t)
 if(i<0)throw Error('Missing tile')
 p.tiles.splice(i,1)
}
// Hold submissions privately until everyone with a legal call responds.
function offer(r,from,t,rob=false){
 const h=r.hand
 h.phase='claim';h.actor=null;h.drawn=null
 const q=h.pending={from,t,rob,choices:{},answers:{}}
 for(let i=1;i<4;i++){
  const s=next(from,i),a=options(h,s,from,t,rob)
  if(!a.length)continue
  q.choices[s]=a
  if(r.players.find(p=>p.seat===s).bot)q.answers[s]=0
 }
 resolve(r)
}
function resolve(r){
 const h=r.hand,q=h.pending
 if(Object.keys(q.choices).some(s=>q.answers[s]==null))return
 let best=null,s=null
 const priority={win:3,pung:2,kong:2,chow:1}
 for(let i=1;i<4;i++){
  const seat=next(q.from,i),choice=q.choices[seat]?.[q.answers[seat]]
  if(choice&&(!best||priority[choice.type]>priority[best.type])){best=choice;s=seat}
 }
 h.pending=null
 const src=h.seats[q.from],t=q.t
 if(!best&&!q.rob)return draw(r,next(q.from))
 if(q.rob)remove(src,t)
 else{src.river.pop();h.latest=null}
 if(!best){
  src.melds.find(m=>m.tiles.length===3&&m.tiles.every(x=>x===t)).tiles.push(t)
  h.calls++;h.log.push(name(r,q.from)+' upgrades a kong')
  return draw(r,q.from,true)
 }
 const p=h.seats[s]
 if(best.type==='win'){
  const score=value(h,s,t,q.rob)
  p.tiles.push(t)
  h.log.push(name(r,s)+(q.rob?' robs a kong':' wins on discard')+' · '+label(t))
  return finish(r,s,score,q.from)
 }
 h.calls++
 p.tiles.push(t)
 for(const x of best.tiles)remove(p,x)
 p.melds.push({tiles:best.tiles,concealed:false})
 h.log.push(name(r,s)+' · '+best.type+' · '+label(t))
 if(best.type==='kong')return draw(r,s,true)
 h.actor=s;h.phase='discard';h.drawn=null;h.replacement=false
}
export function legalMJ(r,s){
 const h=r.hand
 if(!h||h.phase==='complete'||!h.seats[s])return null
 if(h.phase==='claim'){
  const q=h.pending
  return q.choices[s]&&q.answers[s]==null?{claims:q.choices[s]}:null
 }
 if(h.actor!==s)return null
 const p=h.seats[s],kongs=[]
 if(h.drawn!==null&&h.wall.length){
  for(const t of new Set(p.tiles)){
   if(count(p.tiles,t)===4||p.melds.some(m=>m.tiles.length===3&&m.tiles.every(x=>x===t)))kongs.push(t)
  }
 }
 return {discard:true,kongs,score:h.drawn===null?null:value(h,s)}
}
export function actMJ(r,s,action,amount){
 const h=r.hand,l=legalMJ(r,s)
 if(!l)throw Error('Wait for your turn')
 const p=h.seats[s]
 if(l.claims){
  if(action!=='claim'||!Number.isInteger(amount)||amount< -1||amount>=l.claims.length)throw Error('Choose a valid call or pass')
  h.pending.answers[s]=amount
  return resolve(r)
 }
 if(action==='win'&&l.score?.base)return finish(r,s,l.score)
 if(action==='kong'&&l.kongs.includes(amount)){
  if(count(p.tiles,amount)!==4)return offer(r,s,amount,true)
  p.tiles=p.tiles.filter(t=>t!==amount)
  p.melds.push({tiles:Array(4).fill(amount),concealed:true})
  h.calls++;h.log.push(name(r,s)+' · concealed kong')
  return draw(r,s,true)
 }
 if(action!=='discard'||!Number.isInteger(amount)||amount<0||amount>=p.tiles.length)throw Error('Choose a tile to discard')
 const [t]=p.tiles.splice(amount,1)
 sorted(p.tiles);p.river.push(t);h.latest={from:s,t}
 h.log.push(name(r,s)+' discards '+label(t))
 offer(r,s,t)
}
export function autoMJ(r){
 const h=r.hand
 if(h.phase==='claim'){
  for(const s of Object.keys(h.pending.choices))h.pending.answers[s]??=-1
  return resolve(r)
 }
 const s=h.actor,p=h.seats[s],l=legalMJ(r,s)
 if(l.score?.base)return actMJ(r,s,'win')
 if(!r.players.find(x=>x.seat===s).bot)return actMJ(r,s,'discard',p.tiles.length-1)
 if(l.kongs.length)return actMJ(r,s,'kong',l.kongs[0])
 // Keep pairs, neighboring suited tiles and value honors.
 const fit=t=>count(p.tiles,t)*5+(t>=27?Number(t>=31||t===27+p.wind||t===27+h.round):
  p.tiles.reduce((n,x)=>n+(Math.floor(x/9)===Math.floor(t/9)&&x!==t?Math.max(0,3-Math.abs(x-t)):0),0))
 const weights=p.tiles.map(fit)
 return actMJ(r,s,'discard',weights.indexOf(Math.min(...weights)))
}
export function viewMJ(r,s){
 const h=r.hand
 if(!h)return null
 const {phase,actor,round,dealer,log,result,latest}=h
 const seats={}
 for(const [id,p] of Object.entries(h.seats)){
  const {wind,melds,flowers,river,tiles}=p
  const revealed=+id===s||result?.winner===+id
  seats[id]={wind,flowers,river,tiles:revealed?tiles:tiles.map(()=>null),
   melds:melds.map(m=>revealed||!m.concealed?m:{concealed:true,tiles:[null,null,null,null]})}
 }
 const q=h.pending
 // Older in-progress hands recorded the rank in the kong message.
 const publicLog=log.map(entry=>entry.replace(/ · concealed kong · .+$/,' · concealed kong'))
 return {phase,actor,round,dealer,log:publicLog,result,latest,seats,remaining:h.wall.length,
  drawn:actor===s?h.drawn:null,offer:q?{from:q.from,t:q.t,rob:q.rob}:null}
}
