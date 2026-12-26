
'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`
const crest='<svg aria-hidden="true"><use href="#crest"/></svg>'
const btn=(a,label,cls='',off=false)=>`<button type="button" data-do="${a}" class="${cls}" ${off?'disabled':''}>${label}</button>`
const games={nlh:'No-Limit Hold’em',plo:'Pot-Limit Omaha',bomb:'Double Board PLO Bomb Pot',pine:'Face-up Pineapple',land3:'Fight the Landlord (斗地主) · 3 players',land4:'Fight the Landlord (斗地主) · 4 players'}
const land=v=>v?.startsWith('land')
const fmt=n=>n.toLocaleString('en-US')
const get=k=>{try{return localStorage.getItem('club:'+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem('club:'+k,v)}catch{}}
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('')
const offline=typeof offlineCall==='function'
const opts=(game,all)=>Object.entries(games).filter(([v])=>all||!land(v)).map(([v,n])=>`<option value="${v}" ${game===v?'selected':''}>${n}</option>`).join('')
const codeFrom=t=>{try{t=new URL(t).searchParams.get('table')||t}catch{}return t.trim().toUpperCase().replace(/[-\s]/g,'')}
const link=()=>location.origin+location.pathname+'?table='+r.code
let joining=false,r=null,token='',polling=false,busy=false,activeModal='',selected=[],stamp=0,offset=0,toastTimer,seenChat=''
function toast(msg){
  clearTimeout(toastTimer)
  const el=$('toast');($('modal').open?$('modal'):document.body).append(el)
  el.hidden=false;el.textContent=msg;toastTimer=setTimeout(()=>{el.hidden=true},3500)
}
function showModal(title,content,type){
  $('toast').hidden=true;document.body.append($('toast'))
  const m=$('modal')
  activeModal=type
  m.innerHTML=`<div class="heading"><h2>${title}</h2><button data-do="close" aria-label="Close">${icon('x')}</button></div>${content}`
  if(!m.open)m.showModal()
}
$('modal').onclose=()=>{activeModal='';document.body.append($('toast'));$('toast').hidden=true}
$('modal').onclick=e=>{if(e.target===$('modal')){const a=e.target.getBoundingClientRect();if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)e.target.close()}}
function rules(){
 const v=r?.settings.variant||$('game').value
 const descriptions={
  nlh:'Two private cards. Use any five of your cards and the five on the board. Play preflop, flop, turn and river. A no-limit raise can put your entire stack in play.',
  plo:'Four private cards. Use exactly two from your hand and three from the board. The maximum raise adds the size of the pot after your call.',
  bomb:'Everyone posts the ante. Four cards each, two flops, no preflop betting. One pot-limit betting round per street for both boards. Use exactly two private cards per board. Each pot splits between boards. The top board gets an odd chip.',
  pine:'Three private cards. Follow no-limit Hold’em betting through the turn. After the river appears, everyone still in, even all-in players, discards one card face up. Start at the small blind and move clockwise, skipping folds. Then bet the river and score as Hold’em.',
  land3:'One 54-card deck. Deal 17 each and reserve three for the landlord. A bomb is four of a kind. A rocket is both jokers. Each doubles the stake. Triples and airplanes can take a single or a pair per triple. Quads can instead take two distinct singles or two distinct pairs, losing bomb status.',
  land4:'Two 54-card decks. Deal 25 each, eight more for the landlord. Bombs have 4–8 cards. Longer beats shorter, then higher rank wins. Only 6+ card bombs and the four-joker rocket double the stake. Same-color jokers can pair. Only pair wings are allowed. No quad attachments, instant-win declarations or bomb limits.'
 }
 const section=(title,body,open=false)=>`<details ${open?'open':''}><summary>${title}</summary><p>${body}</p></details>`
 const common=section('Bidding & scoring','The first bidder rotates counterclockwise each deal. Pass or raise to 1, 2 or 3 points. A 3 wins immediately, otherwise bidding ends after all others pass consecutively. If everyone passes, redeal. Reveal the reserve cards and give them to the winner, who leads. The landlord plays alone. The first side to empty one hand wins. Each farmer wins or loses the final stake against the landlord. Double it for a spring (no farmer plays) or anti-spring (landlord plays only once and loses).')+section('Playing combinations','Play counterclockwise. Pass or beat the same pattern and length. If all others pass, lead fresh. Ranks go from 3 up through A, 2, black joker, colorful joker. Both jokers show a J with a jester’s cap. Suits do not break ties. Play singles, pairs, triples, straights of 5+, consecutive pairs of 3+ ranks or airplanes of 2+ consecutive triples. Runs stop at A. Wings must differ from core ranks. Pair wings must have distinct ranks. Bombs beat ordinary plays and rockets beat everything. A pass does not rule you out later. <a href="https://en.wikipedia.org/wiki/Dou_dizhu" target="_blank" rel="noreferrer">Wikipedia</a> · <a href="https://www.pagat.com/climbing/doudizhu.html" target="_blank" rel="noreferrer">Pagat</a>')
 const extras=section('Straddle & 7–2 bounty','With 3+ players, the seat after the big blind can opt in via Table before a deal for a live 2 BB straddle. No straddles in bomb pots. In Hold’em and Pineapple, win outright with 7–2 offsuit to collect up to 3 BB from each dealt opponent’s remaining stack. Show the winning cards, even after folds. Pineapple requires a completed discard. No bounty on split pots.')
 const general=section('Table controls','Play chips and points only. Share a table code or invite link. The host deals each hand, can add practice players, and can switch poker games between hands. The 60-second timer checks or folds in poker, discards the first card if needed, or passes or leads in Landlord. A poker timeout sits you out next hand. Rejoin from Table. After 90 seconds without the host another player can claim the role.')
 showModal('How to play',section(games[v],descriptions[v],true)+(land(v)?common:extras)+general+Object.keys(games).filter(g=>g!==v).map(g=>section(games[g],descriptions[g])).join('')+(land(v)?extras:common),'rules')
}
const smallMenu=matchMedia('(max-width: 410px)')
function populateGames(){
 const selectedGame=$('game').value||'nlh'
 const options=opts(selectedGame,true)
 $('game').innerHTML=smallMenu.matches?options.replace(/([34]) players/g,'$1P'):options
}
populateGames()
smallMenu.addEventListener('change',populateGames)
$('nickname').value=get('name')||''
function configure(){
 const v=$('game').value,bomb=v==='bomb'
 $('joining').hidden=!joining;$('creating').hidden=joining
 $('poker').hidden=land(v);$('sbl').hidden=bomb;$('bbl').firstChild.data=bomb?'Min bet':'Big blind';$('antel').hidden=!bomb
 $('borow').hidden=!['nlh','pine'].includes(v);$('strow').hidden=bomb
 $('detail').hidden=!(land(v)||v==='pine'||bomb)
 $('detail').textContent=land(v)?(v==='land3'?'One deck · 17 cards each · 3 in reserve.':'Two decks · 25 cards each · 8 in reserve.')+' Bid 1, 2 or 3 points, or pass. The opening bidder rotates each deal.':bomb?'Every hand starts with an ante and two flops.':'Discard one card face up after the river is dealt, starting with the small blind.'
 for(const input of $('creating').querySelectorAll('input'))input.disabled=!!input.closest('[hidden]')
 for(const el of document.querySelectorAll('.tabs button'))el.classList.toggle('on',joining===(el.dataset.do==='join'))
 $('submit').textContent=joining?'Join table':'Create table'
 $('code').required=joining
}
$('game').onchange=configure
function readSettings(){
 const v=$('game').value
 return {variant:v,sb:v==='bomb'?1:+$('sb').value,bb:+$('bb').value,stack:+$('stack').value,ante:+$('ante').value,capacity:+$('cap').value,bounty:$('bounty').checked,straddle:$('straddle').checked}
}
async function post(payload){
 const res=offline?await offlineCall(payload):await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)})
 if(!res.headers.get('Content-Type')?.includes('json'))throw Error('Table server unavailable')
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error),{status:res.status})
 return result
}
function receive(next){
 const old=r
 if(next.left){if(offline)location.reload();else location.replace(location.pathname);return}
 if(!old||old.number!==next.number||(old.hand?.actor===old.me&&old.turn!==next.turn))selected=[]
 r=next;offset=r.now-Date.now()
 $('lobby').hidden=true;$('room').hidden=false
 if(!old||old.turn!==r.turn||old.host!==r.host||old.claimable!==r.claimable||JSON.stringify([old.players,old.settings,old.hand?.phase])!==JSON.stringify([r.players,r.settings,r.hand?.phase]))render()
 if(r.chat.length&&seenChat!==JSON.stringify(r.chat)){
  seenChat=JSON.stringify(r.chat)
  if(activeModal==='chat')messages()
  else if(old)$('chatbtn').style.color='var(--gold)'
 }
}
$('entry').onsubmit=async e=>{
 e.preventDefault();if(busy)return
 const name=$('nickname').value.trim(),code=codeFrom($('code').value)
 token=(joining&&get(code))||uid()
 busy=true;$('submit').disabled=true
 try{
  const res=await post({op:joining?'join':'create',name,settings:readSettings(),code,token})
  save('name',name);save(res.code,token)
  if(!offline)history.replaceState(null,'','?table='+res.code)
  receive(res)
 }catch(err){toast(err.message)}finally{busy=false;$('submit').disabled=false}
}
async function send(op,data={}){
 if(busy||!r)return
 busy=true;stamp++
 try{
  const res=await post({op,token,code:r.code,turn:r.turn,...data})
  receive(res)
  if(activeModal==='menu'&&!res.left)menu()
 }catch(err){toast(err.message)}finally{busy=false}
}
async function poll(){
 if(!r||busy||polling)return
 polling=true;const id=stamp
 try{
  const res=await post({op:'state',token,code:r.code})
  if(id===stamp)receive(res)
 }catch(err){
  if(err.status===403||err.status===404){location.replace(location.pathname);return}
  toast('Connection lost. Reconnecting…')
 }finally{polling=false}
}
setInterval(poll,offline?500:1100)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
function tick(){if($('clock')&&r)$('clock').textContent=Math.max(0,Math.ceil((r.deadline-Date.now()-offset)/1000))+'s'}
setInterval(tick,300)
const player=s=>r.players.find(p=>p.seat===s)
const nameOf=s=>esc(player(s)?.name)
const isHost=()=>r.host===r.me
const isLand=()=>land(r.settings.variant)
const idle=()=>!r.hand||r.hand.phase==='complete'
const ready=()=>r.players.filter(p=>!p.away&&(isLand()||p.stack>0)).length
const jokerCap=`<svg aria-hidden="true" class="cap" viewBox="0 0 32 26">
 <path fill="var(--left,currentColor)" d="M9 20Q9 10 3 10Q9 4 16 14L16 20Z"/>
 <path fill="var(--right,currentColor)" d="M23 20Q23 10 29 10Q23 4 16 14L16 20Z"/>
 <path fill="var(--middle,currentColor)" d="M12 20Q10 9 16 3Q22 9 20 20Z"/>
 <path fill="currentColor" d="M8 21h16v4H8z"/>
 <g fill="var(--bell,currentColor)"><circle cx="3" cy="11" r="2.6"/><circle cx="16" cy="3" r="2.6"/><circle cx="29" cy="11" r="2.6"/></g>
</svg>`
function card(c,index,action){
 const joker=c?.[1]==='j',high=c==='Yj'
 const rank=c?.[0]==='T'?'10':c?.[0]
 const suit={s:'♠',d:'♦',c:'♣',h:'♥'}[c?.[1]]
 const label=joker?(high?'Colorful joker (high)':'Black joker (low)'):c||'Face down'
 const cls='card '+(!c?'back':joker?(high?'joker colorful':'joker black'):'hd'.includes(c[1])?'red':'')
 const body=!c?'':joker?'<span class="joker-rank">J</span>'+jokerCap:rank+'<i>'+suit+'</i>'
 return action?`<button data-do="${action}:${index}" aria-label="${label}" aria-pressed="${selected.includes(index)}" class="${cls} ${selected.includes(index)?'selected':''}">${body}</button>`:`<span class="${cls}" aria-label="${label}">${body}</span>`
}
function cards(a,cls='',action=''){return `<div class="cards ${cls}">${a.map((c,i)=>card(c,i,action)).join('')}</div>`}
function results(h){
 return '<div class="results">'+(h.winners.map(w=>`${nameOf(w.seat)} +${fmt(w.amount)} · ${esc(w.description)}`).join('<br>')||'All passed · Redeal')+'</div>'
}
function middle(){
 const h=r.hand
 if(!h)return crest+`<h2>${games[r.settings.variant]}</h2><div class="hint">${ready()} of ${r.settings.capacity} players ready</div>`+(offline?'':btn('invite',icon('copy')+'Invite players'))
 if(isLand()){
  // The lead survives a trick reset, even though previous becomes empty.
  const reserve=h.leader==null&&h.phase!=='complete'?cards(h.kitty,'mini'):''
  return `<div class="pot">${h.phase==='bid'?'High bid '+(h.bid||'—'):'Stake '+h.pot+' pts'} <small>${h.landlord==null?'Reserve':nameOf(h.landlord)+' · Landlord'}</small></div>`+reserve+(h.previous.length?`<div class="hint">${nameOf(h.leader)} · ${esc(h.label)}</div>`+cards(h.previous,'spread'):!idle()?`<h2>${h.phase==='bid'?'Bidding':'New lead'}</h2>`:'')+(idle()?results(h):'')
 }
 return `<div class="pot">Pot ${fmt(h.pot)}<small>${({preflop:'Preflop',flop:'Flop',turn:'Turn',discard:'Face-up discard',river:'River',complete:'Complete'})[h.phase]}</small></div>`+h.boards.map(b=>b.length?cards(b):'').join('')+(idle()?results(h):h.phase==='preflop'?crest:'')
}
function seat(p,i,n){
 const angle=i*2*Math.PI/n, x=50-49*Math.sin(angle),y=50+49*Math.cos(angle)
 const h=r.hand,st=h?.seats[p.seat],mine=p.seat===r.me
 // Keep corner seats clear of the local hand on tall phones.
 const px=n>=7&&i!==0&&Math.abs(x-50)>12?(x<50?Math.min(9,x):Math.max(91,x)):x
 const py=n===10?[99,85,62,38,15,1,15,38,62,85][i]:y
 const role=isLand()?(p.seat===r.button&&h?.phase==='bid'?'1st':''):[p.seat===r.button?'D':'',p.seat===h?.sb?'SB':p.seat===h?.bb?'BB':p.seat===h?.straddle?'S':''].filter(Boolean).join(' ')
 const badge=isLand()&&p.seat===h?.landlord
  ? '<svg class="crown" role="img" aria-label="Landlord" viewBox="0 0 24 22"><title>Landlord</title><path fill="currentColor" d="M2 6l5.6 4L12 3l4.4 7L22 6l-2 10H4zM4 18h16v2H4z"/><g fill="#ffe7a1"><circle cx="2" cy="5.5" r="1.7"/><circle cx="12" cy="2.5" r="1.9"/><circle cx="22" cy="5.5" r="1.7"/></g></svg>'
  : role?'<span class="tag">'+role+'</span>':''
 let status=st?.last||(st&&!idle()&&!isLand()?(p.stack?'In hand':'All-in'):!st&&p.away?'Sitting out':h&&!st?'Next hand':p.seat===r.host?'Host':p.bot?'Practice':'Ready')
 if(isLand()&&st)status=st.cards.length+' cards'+(st.last?' · '+st.last:'')
 if(!isLand()&&st?.bet&&!st.folded)status=st.last.includes('all-in')?'All-in '+st.bet:st.last.startsWith('Calls')?'Call · '+st.bet:st.last
 return `<section class="seat ${mine?'mine':''} ${p.seat===h?.actor?'active':''} ${st?.folded?'folded':''} ${h?.winners.some(w=>w.seat===p.seat)?'win':''}" style="left:${x}%;top:${y}%;--px:${px}%;--py:${py}%">${!isLand()&&st&&(!st.folded||mine)?cards(st.cards,'hand',mine&&r.legal?.discard?'discard':''):''}<div class="plaque"><span class="name">${badge}${esc(p.name)}${mine?' (you)':''}</span><b>${fmt(p.stack)}${isLand()?' pts':''}</b><small>${esc(status)}</small>${st?.discard?cards([st.discard],'discard mini'):''}</div></section>`
}
function render(){
 const s=r.settings,h=r.hand,p=player(r.me)
 $('bar').innerHTML=`<div class="logo">${crest}${esc(document.title)}</div><div class="meta">${games[s.variant]} ${isLand()?'':s.variant==='bomb'?' · Ante '+s.ante:' · '+s.sb+' / '+s.bb} · #${r.number}</div>`+(offline?'<span class="push">Practice</span>':btn('invite',icon('copy')+r.code,'push')+`<button id="chatbtn" aria-label="Chat" data-do="chat">${icon('chat')}</button>`)+btn('menu',icon('menu')+'Table')
 const ps=r.players.slice().sort((a,b)=>(a.seat-r.me+10)%10-(b.seat-r.me+10)%10)
 $('stage').className=(isLand()?'land ':'')+(ps.length>6?'crowded ':'')+(s.variant==='bomb'?'double':'')
 $('stage').innerHTML=`<div class="felt"><div class="center">${middle()}</div>${ps.map((q,i)=>seat(q,i,ps.length)).join('')}</div>`
 const l=r.legal
 let html=''
 if(idle()){
  const need=(isLand()?s.capacity:2)-ready()
  if(p.away)html+=btn('away','Sit in')
  if(!isLand()&&!p.stack)html+=btn('rebuy','Rebuy '+s.stack)
  if(isHost()){
   if(need>0)html+=`<span>Waiting for ${need} more</span>`
   if(ps.length<s.capacity)html+=btn('bot',icon('plus')+'Add practice player')
   html+=btn('deal',r.number?'Deal next hand':'Deal cards','gold',need>0)
  }else html+=r.claimable?btn('claim','Take over as host'):'Waiting for '+nameOf(r.host)+' to deal'
 }else{
  if(isLand())html+=cards(h.seats[r.me].cards,'rack',h.phase==='play'?'pick':'')
  html+='<span class="clock" id="clock"></span>'
  if(!l)html+=`<span>${nameOf(h.actor)} ${h.phase==='bid'?'is bidding':h.phase==='discard'?'is discarding':'to act'}</span>`
  else if(l.bids)html+=l.bids.map(n=>btn('bid:'+n,n?n+' pt':'Pass',n?'gold':'')).join('')
  else if(isLand())html+=btn('hint','Hint')+btn('pass','Pass','',!l.pass)+btn('play','Play cards','gold',!selected.length)
  else if(l.discard)html+='Choose a card to discard face up'
  else{
   html+=btn('fold','Fold','danger')+btn(l.check?'check':'call',l.check?'Check':'Call '+fmt(l.call))
   if(l.max)html+=`<div class="raise">${btn('half','½ pot')}${btn('pot','Pot')}${btn('max',l.max===p.stack+h.seats[r.me].bet?'All in':'Max')}<input aria-label="Raise slider" type="range" min="${l.min}" max="${l.max}" value="${l.min}" id="slider"><input aria-label="Raise total" type="number" value="${l.min}" min="${l.min}" max="${l.max}" id="amount">${btn('raise',h.target?'Raise to '+fmt(l.min):'Bet '+fmt(l.min),'gold')}</div>`
  }
 }
 $('controls').innerHTML=html
 tick()
 if(activeModal==='menu')menu()
}


function menu(){
 const s=r.settings,me=player(r.me)
 showModal('Table',`<p>${games[s.variant]} · ${r.players.length}/${s.capacity}</p><div class="hint">${isLand()?'Points · First bidder rotates':(s.variant==='bomb'?'Ante '+s.ante+' · Min bet '+s.bb:s.sb+' / '+s.bb)+' · Buy-in '+s.stack+(s.bounty?' · 7–2 bounty':'')}</div>`+
 r.players.map(p=>`<div class="playerrow"><span>${esc(p.name)}${p.seat===r.host?' · Host':''}${p.away?' · Away':''}</span>${fmt(p.stack)} ${isHost()&&idle()&&!isLand()&&!p.stack?btn('buy:'+p.seat,'Rebuy'):''}${isHost()&&p.seat!==r.me&&idle()?btn('kick:'+p.seat,'Remove','danger'):''}</div>`).join('')+
 (s.straddle?`<label class="line">Post when UTG · ${s.bb*2}<input id="mystraddle" class="switch" type="checkbox" ${me.straddle?'checked':''}></label>`:'')+
 `<div class="dialogBtns">${btn('rules','Rules')}${btn('history','Hand history')}${btn('away',me.away?'Sit in':'Sit out next hand')}${!isHost()&&r.claimable?btn('claim','Take over as host'):''}${isHost()&&idle()&&!isLand()?btn('switch','Change game'):''}${btn('leave','Leave table','danger',!idle())}</div>`+
 (!idle()?'<p class="hint">Leave or change games between hands.</p>':''),'menu')
}
function messages(){
 $('messages').innerHTML=r.chat.map(m=>`<p class="notes"><b>${esc(m.name)}</b> ${esc(m.text)}</p>`).join('')||'No messages yet.'
 $('messages').scrollTop=$('messages').scrollHeight
}
function adjust(value){
 const l=r.legal
 const v=Math.max(l.min,Math.min(l.max,Math.round(value)))
 $('amount').value=v;$('slider').value=v
 document.querySelector('[data-do="raise"]').textContent=(r.hand.target?'Raise to ':'Bet ')+fmt(v)
}
document.addEventListener('input',e=>{
 if(e.target.id==='slider')adjust(+e.target.value)
 if(e.target.id==='amount'){
  $('slider').value=e.target.value
  document.querySelector('[data-do="raise"]').textContent=(r.hand.target?'Raise to ':'Bet ')+fmt(+e.target.value)
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='mystraddle')send('straddle',{value:e.target.checked})
 if(e.target.id==='amount')adjust(+e.target.value)
})
document.addEventListener('click',async e=>{
 const hit=e.target.closest('[data-do]');if(!hit)return
 const [a,id]=hit.dataset.do.split(':'), n=+id
 if(a==='close')return $('modal').close()
 if(a==='rules')return rules()
 if(a==='new'||a==='join'){
  joining=a==='join';configure();return
 }
 if(a==='more'||a==='less'){
  $('cap').value=Math.min(10,Math.max(2,+$('cap').value+(a==='more'?1:-1)));return
 }
 if(!r)return
 const me=player(r.me),h=r.hand,l=r.legal
 switch(a){
  case 'menu':return menu()
  case 'history':{
   const hands=[...(h?[{number:r.number,log:h.log}]:[]),...r.history]
   return showModal('Hand history',hands.map((v,i)=>`<details ${i?'':'open'}><summary>Hand #${v.number}</summary><p>${v.log.map(esc).join('<br>')||'Bidding begins'}</p></details>`).join('')||'No hands yet.','history')
  }
  case 'chat':
   hit.style.color=''
   showModal('Table chat','<div id="messages"></div><form id="say" class="row"><input aria-label="Message" id="msg" placeholder="Send a message" required maxlength="200"><button class="gold">Send</button></form>','chat')
   messages()
   $('say').onsubmit=event=>{event.preventDefault();if(busy)return;send('chat',{text:$('msg').value});$('msg').value=''}
   return $('msg').focus()
  case 'switch':
   showModal('Change game',`<label>Next deal<span class="field"><select id="nextgame">${opts(r.settings.variant,false)}</select>${icon('cards')}${icon('down').replace('icon','icon end')}</span></label><p class="hint">Keep stacks and stakes. Bomb pots use a ${r.settings.ante} ante. Options incompatible with the new game turn off.</p><div class="dialogBtns">${btn('savegame','Apply','gold')}</div>`,'switch')
   return
  case 'savegame':{
   const variant=$('nextgame').value
   $('modal').close()
   return send('game',{settings:{variant,ante:Math.min(r.settings.ante,r.settings.stack)}})
  }
  case 'invite':
   try{await navigator.clipboard.writeText(link());toast('Invite link copied · '+r.code)}
   catch{showModal('Invite players',`<label>Share this link<input readonly id="invite" value="${esc(link())}"></label><p class="hint">Table code · ${r.code}</p>`,'invite');$('invite').select()}
   return
  case 'leave':case 'kick':
   showModal(a==='leave'?'Leave table?':'Remove player?',`<p>${a==='leave'?'Your':nameOf(n)+'’s'} seat and balance will be cleared.</p><div class="dialogBtns">${btn('close','Cancel')}${btn(a==='leave'?'exit':'remove:'+n,'Confirm','danger')}</div>`,'confirm')
   return
  case 'exit':return send('leave')
  case 'remove':$('modal').close();return send('remove',{seat:n})
  case 'buy':return send('rebuy',{seat:n})
  case 'away':return send('away',{value:!me.away})
  case 'claim':case 'bot':case 'deal':case 'rebuy':return send(a)
  case 'hint':
   if(!l?.hint?.length)return toast('No higher play. Pass this turn.')
   selected=[...l.hint];render();return
  case 'pick':
   selected=selected.includes(n)?selected.filter(i=>i!==n):[...selected,n]
   hit.classList.toggle('selected',selected.includes(n));hit.setAttribute('aria-pressed',String(selected.includes(n)))
   {const play=document.querySelector('[data-do="play"]');if(play)play.disabled=!selected.length}
   return
  case 'half':case 'max':case 'pot':return adjust(a==='max'?l.max:h.target+(h.pot+l.call)*(a==='half'?.5:1))
  case 'raise':return send('act',{action:a,amount:+$('amount').value})
  case 'bid':case 'discard':return send('act',{action:a,amount:n})
  case 'play':return send('act',{action:a,amount:selected})
  case 'fold':case 'check':case 'call':case 'pass':return send('act',{action:a})
 }
})
async function boot(){
 const code=new URLSearchParams(location.search).get('table')
 joining=!!code
 if(joining)$('code').value=code
 configure()
 const len=document.title.length
 if(len>11)document.querySelector('h1').style.fontSize=Math.min(6,55/len)+'vw'
 if(offline){
  joining=false;configure()
  document.querySelector('[data-do=join]').hidden=true
  document.querySelector('[data-do=new]').textContent='Practice table'
 }
 if(code&&get(code)&&!offline){
  token=get(code)
  try{receive(await post({op:'state',code,token}))}catch(e){toast(e.message)}
 }
}
boot()

