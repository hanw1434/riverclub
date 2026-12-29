import {startParty,actParty,viewParty,legalParty,autoParty,customPack} from './party.mjs'
import {startMJ,actMJ,legalMJ,viewMJ,autoMJ} from './mahjong.mjs'
const mj=r=>r.settings.variant==='mahjong'
const party=r=>r.settings.variant==='party'
import {startLand,actLand,legalLand,viewLand} from "./landlord.mjs"
import {start,act,legal,view} from './engine.mjs'

const land=r=>['land3','land4'].includes(r.settings.variant)
const lifetime = 24 * 3600 * 1000
const makeCode=()=>String(Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*10000/4294967296)).padStart(4,'0')
function requireThat(ok, message) { if(!ok) throw Error(message) }
function settings(input={}) {
  const {variant, sb, bb, stack, ante, capacity, bounty, straddle}=input
  if(variant==='mahjong')return {variant,capacity:4,stack:0,flowers:input.flowers!==false}
  if(variant==='party')return {variant,capacity:10,stack:0}
  if(variant==='land3'||variant==='land4')return {variant,capacity:4,stack:0}
  const valid=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi
  requireThat(['nlh','plo','bomb','pine','red','drawmaha','draw27'].includes(variant),'Pick a game')
  requireThat(valid(capacity,2,10),'Choose 2 to 10 seats')
  requireThat(valid(bb,1,1000000)&&valid(sb,1,bb),'Set positive blinds, small blind ≤ big blind')
  requireThat(valid(stack,bb*2,100000000),'Starting stack must be 2 BB to 100 million chips')
  requireThat(variant!=='bomb'||valid(ante,1,stack),'Set an ante within the starting stack')
  return {variant,sb,bb,stack,capacity,ante:valid(ante,1,stack)?ante:Math.min(stack,bb*5),
    allowBounty:bounty===true,allowStraddle:straddle===true,
    bounty:['pine','nlh','red'].includes(variant)&&bounty===true,straddle:variant!=='bomb'&&straddle===true}
}
function join(r,token,name,bot=false){
  name=typeof name==='string'?name.trim().replace(/\s+/g,' '):''
  requireThat(name.length&&name.length<=20&&!/[\x00-\x1f\u202a-\u202e]/.test(name),'Choose a name up to 20 characters')
  requireThat(!r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'That name is taken')
  requireThat(r.players.length<r.settings.capacity,'This table is full')
  let seat=0
  while(r.players.some(p=>p.seat===seat)) seat++
  // Only the original per-room browser credential can reclaim a parked score.
  const saved=bot?null:r.balances?.[token]
  requireThat(r.host!==null||saved,'A returning player must reopen this table first')
  r.joinSequence=(r.joinSequence??0)+1
  const p={name,seat,token,memberId:r.joinSequence,stack:saved?.stack??r.settings.stack,
    straddle:false,away:false,bot,buyins:saved?.buyins??1}
  if(saved)delete r.balances[token]
  if(r.host===null)r.host=seat
  r.players.push(p)
  return p
}
function archive(r){
  if(!r.hand)return
  r.history.unshift({number:r.number,log:r.hand.log})
  r.history=r.history.slice(0,10)
  r.hand=null
}
const playing=r=>r.hand&&r.hand.phase!=='complete'
// Keep the current deal's rules fixed. Only players ready for the next
// deal count toward its deck size, regardless of their point totals.
function syncLand(r){
  if(!land(r))return
  r.settings.capacity=4 // also upgrade existing three-seat rooms
  const four=playing(r)?r.hand.four:r.players.filter(p=>!p.away).length===4
  r.settings.variant=four?'land4':'land3'
}
const atSeat=(r,s)=>r.players.find(p=>p.seat===s)
function advance(r, now){
  r.turn++
  if(mj(r)&&r.hand?.phase==='claim'){r.deadline=now+15000;return}
  if(party(r)&&r.hand?.phase==='pick'){r.deadline=now+60000;return}
  r.deadline=playing(r)?now+(atSeat(r,r.hand.actor).bot?1050:60000):0
}
function expire(r,now){
  if(!r.deadline||now<r.deadline)return false
  if(mj(r)){autoMJ(r);advance(r,now);return true}
  if(party(r)){autoParty(r);advance(r,now);return true}
  const s=r.hand.actor,p=atSeat(r,s), l=(land(r)?legalLand:legal)(r,s)
  if(land(r)){
    if(l.bids)actLand(r,s,'bid',p.bot&&!r.hand.bid?1:0)
    else if(l.pass&&(!p.bot||!l.hint?.length))actLand(r,s,'pass')
    else actLand(r,s,'play',l.hint?.length?l.hint:[0])
    advance(r,now)
    return true
  }
  if(!p.bot){r.hand.log.push(p.name+' timed out');p.away=true}
  if(l.draw){
    // On timeout stand pat. Practice seats keep pairs and draw one singleton.
    const cards=r.hand.seats[s].cards
    const i=cards.findIndex(c=>cards.filter(x=>x[0]===c[0]).length===1)
    act(r,s,'draw',p.bot&&i>=0?[i]:[])
    advance(r,now)
    return true
  }
  const action=l.discard?'discard':l.check?'check':p.bot&&l.call<=r.settings.bb*6?'call':'fold'
  act(r,s,action,0)
  advance(r,now)
  return true
}
function change(r,p,b,now){
  const host=p.seat===r.host
  const idle=!playing(r)
  const hostOnly=()=>requireThat(host,'Host only')
  const between=()=>requireThat(idle,'Wait for this hand to finish')
  const current=()=>requireThat(r.turn===b.turn,'The table has changed. Try again.')
  switch(b.op){
    case 'deal':
      hostOnly();between();current()
      archive(r);(mj(r)?startMJ:party(r)?startParty:land(r)?startLand:start)(r);advance(r,now);break
    case 'act':
      current()
      const claims=mj(r)&&r.hand?.phase==='claim'
      ;(mj(r)?actMJ:party(r)?actParty:land(r)?actLand:act)(r,p.seat,b.action,b.amount)
      // All simultaneous submissions share one phase token and deadline.
      if(!(claims&&r.hand.phase==='claim')&&!(party(r)&&r.hand.phase==='pick'))advance(r,now)
      break
    case 'bot':
      hostOnly();between()
      join(r,null,['Aspen','Maple','Cedar','Birch','Larch','Spruce','Alder','Willow','Pine','Fir','Yew'].map(n=>n+' AI').find(n=>!r.players.some(q=>n===q.name)),true)
      break
    case 'away':p.away=!!b.value;break
    case 'flowers':
      hostOnly();between();current()
      requireThat(mj(r)&&typeof b.value==='boolean','Choose a Mahjong tile set')
      r.settings.flowers=b.value
      r.turn++
      break
    case 'straddle':
      requireThat(r.settings.straddle,'Straddles disabled');p.straddle=!!b.value;break
    case 'rebuy':
      between();requireThat(!mj(r)&&!party(r)&&!land(r),'This game uses points')
      { const q=host&&b.seat!=null?atSeat(r,b.seat):p
        requireThat(q?.stack===0,'Rebuy when out of chips')
        q.stack=r.settings.stack;q.buyins++;q.away=false }
      break
    case 'leave':
    case 'remove': {
      between()
      if(b.op==='remove')hostOnly()
      const seat=b.op==='leave'?p.seat:b.seat
      const target=atSeat(r,seat)
      requireThat(target,'Seat is empty')
      if(b.op==='remove'){
        requireThat(target!==p,'Use Leave table to leave your own seat')
        requireThat(b.memberId===(target.memberId??0),'This seat changed. Choose the player again.')
      }
      if(!target.bot){
        r.balances??={}
        r.balances[target.token]={stack:target.stack,buyins:target.buyins}
      }
      archive(r);r.players=r.players.filter(q=>q.seat!==seat)
      if(seat===r.host){
        r.host=r.players.find(q=>!q.bot)?.seat??null
        r.hostSeen=now
      }
      break
    }
    case 'claim':
      requireThat(now-r.hostSeen>90000,'Host still connected')
      r.host=p.seat;r.hostSeen=now;break
    case 'game':
      hostOnly();between()
      {const old=r.settings
       const next=settings({...old,variant:b.settings?.variant,
         ante:b.settings?.ante??Math.min(old.ante,old.stack),
         bounty:b.settings?.bounty??old.allowBounty??old.bounty,
         straddle:b.settings?.straddle??old.allowStraddle??old.straddle})
       requireThat(!mj(r)&&next.variant!=='mahjong'&&!party(r)&&next.variant!=='party'&&!land(r)&&!land({settings:next}),'Start a new table to change game families')
       archive(r);r.settings=next;r.turn++}
      break
    case 'chat': {
      const msg=typeof b.text==='string'?b.text.trim():''
      requireThat(msg.length>0&&msg.length<=200,'Messages can have 1 to 200 characters')
      requireThat(!p.sent||now-p.sent>600,'Please slow down')
      p.sent=now
      const id=(r.chat.at(-1)?.id??r.chat.length)+1
      r.chat.push({id,at:now,name:p.name,text:msg})
      r.chat=r.chat.slice(-40)
      break
    }
    default:throw Error('Unknown request')
  }
}
function snapshot(r,p,now){
  return {code:r.code,me:p.seat,host:r.host,claimable:now-r.hostSeen>90000,
    players:r.players.map(({token,sent,...publicInfo})=>publicInfo),
    settings:r.settings,...(mj(r)?{matchOver:r.mjRotation===16}:{}),turn:r.turn,number:r.number,button:r.button,now,deadline:r.deadline,
    chat:r.chat,history:mj(r)?r.history.map(item=>({...item,log:item.log.map(line=>line.replace(/ · concealed kong · .+$/,' · concealed kong'))})):r.history,hand:(mj(r)?viewMJ:party(r)?viewParty:land(r)?viewLand:view)(r,p.seat),legal:(mj(r)?legalMJ:party(r)?legalParty:land(r)?legalLand:legal)(r,p.seat)}
}
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
export async function handler(request,env){
  if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Use JSON POST'},405)
  let b
  try{
    const text=await request.text()
    if(text.length>135168)throw Error()
    b=JSON.parse(text)
    if(text.length>4096&&!(b?.op==='create'&&b.settings?.variant==='party'))throw Error()
    if(!b||typeof b.token!=='string'||!/^[a-f0-9-]{36}$/i.test(b.token))throw Error()
  }catch{return json({error:'Invalid request'},400)}
  const {DB}=env
  const {token,op}=b
  const now=Date.now()
  if(op==='create'){
    const code=makeCode()
    let r,p
    try{
      r={code,settings:settings(b.settings),players:[],host:0,hostSeen:now,hand:null,button:null,turn:0,number:0,deadline:0,chat:[],history:[]}
      if(party(r)){r.pack=customPack(b.pack);r.settings.custom=!!r.pack}
      p=join(r,token,b.name)
      syncLand(r)
    }catch(e){return json({error:e.message},400)}
    await DB.prepare('DELETE FROM rooms WHERE updated < ?').bind(now-lifetime).run()
    // A concurrent creator must never replace another room.
    for(let attempt=0;attempt<32;attempt++){
      if(attempt)r.code=makeCode()
      const created=await DB.prepare('INSERT INTO rooms VALUES (?, ?, 1, ?) ON CONFLICT(code) DO NOTHING').bind(r.code,JSON.stringify(r),now).run()
      if(created.meta.changes)return json(snapshot(r,p,now))
    }
    return json({error:'No free code found. Try again shortly.'},503)
  }
  if(typeof b.code!=='string'||!/^(?:[0-9]{4}|[A-Z0-9]{8})$/.test(b.code))return json({error:'Enter a 4-digit table code'},400)
  // Compare-and-swap serializes simultaneous requests from multiple Workers.
  for(let attempt=0;attempt<12;attempt++){
    const row=await DB.prepare('SELECT data,rev FROM rooms WHERE code=? AND updated>=?').bind(b.code,now-lifetime).first()
    if(!row)return json({error:'Table not found or expired'},404)
    const r=JSON.parse(row.data)
    syncLand(r)
    let p=r.players.find(q=>q.token===token)
    let dirty=false,left=false,expired=false,restored=false
    try{
      if(!p&&op==='join'){
        restored=!!r.balances?.[token]
        const reopening=r.host===null
        p=join(r,token,b.name)
        if(reopening)r.hostSeen=now
        dirty=true
      }
      if(!p)return json({error:'Join the table first'},403)
      if(p.seat===r.host&&now-r.hostSeen>=20000){r.hostSeen=now;dirty=true}
      expired=expire(r,now);if(expired)dirty=true
      if(!['join','state'].includes(op)&&!(expired&&op==='act')){
        change(r,p,b,now);dirty=true;left=!r.players.includes(p)
      }
    }catch(e){return json({error:e.message},400)}
    if(dirty){
      syncLand(r)
      // Empty rooms retain their balances until the same 24-hour expiry.
      const result=await DB.prepare('UPDATE rooms SET data=?,rev=rev+1,updated=? WHERE code=? AND rev=?')
        .bind(JSON.stringify(r),now,b.code,row.rev).run()
      if(!result.meta.changes)continue
    }
    if(expired&&op==='act')return json({error:'Turn timed out'},409)
    return json(left?{left:true}:{...snapshot(r,p,now),restored})
  }
  return json({error:'Busy table. Try again.'},409)
}
