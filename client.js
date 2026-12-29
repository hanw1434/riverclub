
'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`
const crest='<svg aria-hidden="true"><use href="#crest"/></svg>'
const btn=(a,label,cls='',off=false)=>`<button type="button" data-do="${a}" class="${cls}" ${off?'disabled':''}>${label}</button>`
const games={land3:'Fight the Landlord (斗地主) · 3 players',land4:'Fight the Landlord (斗地主) · 4 players',nlh:'No-Limit Hold’em',mahjong:'Mahjong (麻将) · 4 players',plo:'Pot-Limit Omaha',bomb:'Double Board PLO Bomb Pot',pine:'Face-up Pineapple',drawmaha:'Drawmaha',draw27:'Drawmaha · 2–7 Low',red:'Red River Hold’em',party:'Double Take · Party cards'}
const drawGame=v=>v==='drawmaha'||v==='draw27'
const land=v=>v?.startsWith('land')
const fmt=n=>n.toLocaleString('en-US')
const get=k=>{try{return localStorage.getItem('club:'+k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem('club:'+k,v)}catch{}}
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('')
const offline=typeof offlineCall==='function'
const opts=(game,all,choices=games)=>Object.entries(choices).filter(([v])=>all||(!land(v)&&v!=='mahjong'&&v!=='party')).map(([v,n])=>`<option value="${v}" ${game===v?'selected':''}>${n}</option>`).join('')
const codeFrom=t=>{try{t=new URL(t).searchParams.get('table')||t}catch{}return t.trim().toUpperCase().replace(/[-\s]/g,'')}
const link=()=>location.origin+location.pathname+'?table='+r.code
let joining=false,r=null,token='',polling=false,busy=false,activeModal='',selected=[],stamp=0,offset=0,toastTimer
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
function rules(v=r?.settings.variant||$('game').value){
 const drawRules='Five private cards, pot-limit betting. After flop betting, starting left of the dealer, everyone still in can stand pat or exchange up to five cards face down, even when all-in. Only counts are public. After all choices, replacements are dealt, then the turn and river with betting on each. Half of each pot goes to Omaha high using exactly two private and three board cards. '
 const descriptions={
  drawmaha:drawRules+'The other half goes to the best high hand using all five private cards. You can win both halves.',
  draw27:drawRules+'The other half goes to the lowest five private cards. Aces are high. Pairs, straights and flushes count against you. An unsuited 7–5–4–3–2 is best. There is no qualifying cutoff.',
  red:'Play no-limit Hold’em through the turn. Bet on every river card. A heart or diamond adds another community card after betting. A club or spade ends the run after its betting round. Use the best five cards from your two cards and the entire board. <a target="_blank" rel="noreferrer" href="https://www.theasianpokertour.com/info/poker-rules/redriverholdem">Asian Poker Tour rules</a>',
  mahjong:'Hong Kong Old Style · Riverclub house rules. Four players, 136 or 144 tiles and a three-fan minimum. Win the match by finishing four wind rounds with the most points.',
  party:'3–10 players. Each round offers two prompts. Everyone except the judge chooses one prompt and one private answer. Submit before the timer runs out. The judge sees the shuffled pairs without names and awards one point to a favorite. The judge rotates each round. First to five wins. Practice players and expired timers make random choices.',
  nlh:'Two private cards. Use any five of your cards and the five on the board. Play preflop, flop, turn and river. A no-limit raise can put your entire stack in play.',
  plo:'Four private cards. Use exactly two from your hand and three from the board. The maximum raise adds the size of the pot after your call.',
  bomb:'Everyone posts the ante. Four cards each, two flops, no preflop betting. One pot-limit betting round per street for both boards. Use exactly two private cards per board. Each pot splits between boards. The top board gets an odd chip.',
  pine:'Three private cards. Follow no-limit Hold’em betting through the turn. After the river appears, everyone still in, even all-in players, discards one card face up. Start at the small blind and move clockwise, skipping folds. Then bet the river and score as Hold’em.',
  land3:'One 54-card deck. Deal 17 each and reserve three for the landlord. A bomb is four of a kind. A rocket is both jokers. Each doubles the stake. Triples and airplanes can take a single or a pair per triple. Quads can instead take two distinct singles or two distinct pairs, losing bomb status.',
  land4:'Two 54-card decks. Deal 25 each, eight more for the landlord. Bombs have 4–8 cards. Longer beats shorter, then higher rank wins. Only 6+ card bombs and the four-joker rocket double the stake. Same-color jokers can pair. Only pair wings are allowed. No quad attachments, instant-win declarations or bomb limits.'
 }
 const section=(title,body,open=false)=>`<details ${open?'open':''}><summary>${title}</summary><p>${body}</p></details>`
 const common=section('Table size','Each deal uses one deck for three active players or two decks for four. Anyone joining mid-hand plays from the next deal. Points carry over when the table size changes.')+section('Bidding & scoring','The first bidder rotates counterclockwise each deal. Pass or raise to 1, 2 or 3 points. A 3 wins immediately, otherwise bidding ends after all others pass consecutively. If everyone passes, redeal. Reveal the reserve cards and give them to the winner, who leads. The landlord plays alone. The first side to empty one hand wins. Each farmer wins or loses the final stake against the landlord. Double it for a spring (no farmer plays) or anti-spring (landlord plays only once and loses).')+section('Playing combinations','Play counterclockwise. Pass or beat the same pattern and length. If all others pass, lead fresh. Ranks go from 3 up through A, 2, black joker, colorful joker. Both jokers show a J with a jester’s cap. Suits do not break ties. Play singles, pairs, triples, straights of 5+, consecutive pairs of 3+ ranks or airplanes of 2+ consecutive triples. Runs stop at A. Wings must differ from core ranks. Pair wings must have distinct ranks. Bombs beat ordinary plays and rockets beat everything. A pass does not rule you out later. <a href="https://en.wikipedia.org/wiki/Dou_dizhu" target="_blank" rel="noreferrer">Wikipedia</a> · <a href="https://www.pagat.com/climbing/doudizhu.html" target="_blank" rel="noreferrer">Pagat</a>')
 const extras=v==='bomb'?'':(v==='plo'||drawGame(v))?section('Straddle','With 3+ players, opt in via Table to post a live 2 BB straddle after the big blind.'):section('Straddle & 7–2 bounty','With 3+ players, the seat after the big blind can opt in via Table before a deal for a live 2 BB straddle. No straddles in bomb pots. Win outright with 7–2 offsuit to collect up to 3 BB from each dealt opponent’s remaining stack. Show the winning cards, even after folds. No bounty on split pots.'+(v==='pine'?' A completed discard is required.':''))
 const drawInfo=drawGame(v)?section('Rotation and the draw','Up to eight players are dealt in. The extra seats before the button rest, rotating each deal. If the deck runs short, earlier discards are shuffled back in for later players. You cannot redraw your own discards. The Omaha half gets any odd chip. A draw timeout stands pat. <a target="_blank" rel="noreferrer" href="https://www.countingouts.com/drawmaha-rules-and-basic-strategy/">Counting Outs guide</a>'):''
 const controls=section('Table controls','Share the table code or invite link. The host can remove players between deals. Rejoin the same room in this browser to recover your score or chips. If the host disconnects for 90 seconds, another player can claim the role.'+(v==='party'||v==='mahjong'?'':land(v)?' Drag cards to reorder, or use Alt + arrow keys. Sort restores their original order. After 60 seconds, the table passes or leads an available card.':' The host can switch poker games between hands. The 60-second timer checks or folds, then sits you out next hand. Rejoin from Table.'+(v==='pine'?' On a discard timeout, the first card is shown.':'')))
 const {land3,land4,mahjong,...otherRules}=games
 const picker='<label>Game<span class="field"><select id="rulegame">'+opts(v,true,{land3,land4,mahjong,...otherRules})+'</select>'+icon('book')+icon('down').replace('icon','icon end')+'</span></label>'
 showModal('How to play',picker+'<p class="notes">'+descriptions[v]+'</p>'+(v==='mahjong'?mjRules(section):land(v)?common:v==='party'?'':extras)+drawInfo+controls,'rules')
 $('rulegame').onchange=e=>{rules(e.target.value);$('rulegame').focus()}
 $('modal').scrollTop=0
}
const smallMenu=matchMedia('(max-width: 410px)')
function populateGames(){
 const selectedGame=$('game').value||'land3'
 // Both rulesets stay individually selectable in How to play.
 const {land4,...choices}=games
 choices.land3='Fight the Landlord (斗地主) · 3–4 players'
 const options=opts(selectedGame,true,choices)
 $('game').innerHTML=smallMenu.matches?options.replace(/([34]) players/g,'$1P'):options
}
populateGames()
smallMenu.addEventListener('change',populateGames)
$('nickname').value=get('name')||''
function configure(){
 const v=$('game').value,bomb=v==='bomb'
 $('joining').hidden=!joining;$('creating').hidden=joining
 $('mjOptions').hidden=v!=='mahjong'
 $('tileCount').textContent=$('flowers').checked?'144 tiles':'136 tiles'
 $('custom').hidden=v!=='party';$('poker').hidden=land(v)||v==='party'||v==='mahjong';$('sbl').hidden=bomb;$('bbl').firstChild.data=bomb?'Min bet':'Big blind';$('antel').hidden=!bomb
 $('borow').hidden=!['nlh','pine','red'].includes(v);$('strow').hidden=bomb
 $('detail').hidden=!(land(v)||v==='mahjong'||v==='pine'||v==='party'||v==='red'||drawGame(v)||bomb)
 $('detailIcon').setAttribute('href',v==='mahjong'?'#tiles':land(v)?'#pack':'#cards')
 $('gameNote').textContent=v==='mahjong'?'Hong Kong Old Style · 3 fan to win. Switching off flowers and seasons removes all eight tiles and their bonuses.':drawGame(v)?'Pot-limit · Draw after flop betting. Split between Omaha high and '+(v==='draw27'?'2–7 low':'five-card high')+'. Up to eight players per hand. Extra players take turns sitting out.':v==='red'?'No-limit Hold’em · Each red river adds another card and betting round. The first black river ends the run.':v==='party'?'3–10 players · Pick one of two prompts and pair it with your funniest answer. A rotating judge picks the winner. First to five points wins.':land(v)?'One deck for three players, two for four. Scores carry over when the table size changes.':bomb?'Every hand starts with an ante and two flops.':'Discard one card face up after the river is dealt, starting with the small blind.'
 for(const input of $('creating').querySelectorAll('input'))input.disabled=!!input.closest('[hidden]')
 for(const el of document.querySelectorAll('.tabs button')){
  const active=joining===(el.dataset.do==='join')
  el.classList.toggle('on',active)
  el.setAttribute('aria-pressed',String(active))
 }
 $('submitText').textContent=joining?'Join table':'Create table'
 $('code').required=joining
}
$('game').onchange=configure
$('flowers').onchange=configure
function readSettings(){
 const v=$('game').value
 if(v==='mahjong')return {variant:v,flowers:$('flowers').checked}
 return {variant:v,sb:v==='bomb'?Math.max(1,Math.floor(+$('bb').value/2)):+$('sb').value,bb:+$('bb').value,stack:+$('stack').value,ante:v==='bomb'?+$('ante').value:Math.min(+$('stack').value,5 * +$('bb').value),capacity:+$('cap').value,bounty:$('bounty').checked,straddle:$('straddle').checked}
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
 if(next.left){
  if(offline)location.reload()
  else location.replace(link()+'&left=1')
  return
 }
 if(next.settings.variant==='mahjong'&&old?.turn!==next.turn)selected=[]
 if(!old||old.number!==next.number||(old.hand?.actor===old.me&&old.turn!==next.turn))selected=[]
 r=next;offset=r.now-Date.now()
 $('lobby').hidden=true;$('room').hidden=false
 if(!old||old.turn!==r.turn||old.host!==r.host||old.claimable!==r.claimable||JSON.stringify([old.players,old.settings,old.hand?.phase,old.hand?.submitted,old.legal?.claims])!==JSON.stringify([r.players,r.settings,r.hand?.phase,r.hand?.submitted,r.legal?.claims]))render()
 updateChat(r.chat)
}
$('entry').onsubmit=async e=>{
 e.preventDefault();if(busy)return
 const name=$('nickname').value.trim(),code=codeFrom($('code').value)
 token=(joining&&get(code))||uid()
 busy=true;$('submit').disabled=true
 try{
  let pack
  const file=$('pack').files[0]
  if(!joining&&$('game').value==='party'&&file){
   if(file.size>131072)throw Error('Choose a JSON deck up to 128 KB')
   try{pack=JSON.parse(await file.text());if(!pack)throw Error()}catch{throw Error('Choose a valid JSON deck')}
  }
  const res=await post({pack,op:joining?'join':'create',name,settings:readSettings(),code,token})
  save('name',name);save(res.code,token)
  if(!offline)history.replaceState(null,'','?table='+res.code)
  receive(res)
  if(res.restored)toast('Welcome back · '+fmt(player(r.me).stack)+(isLand()||isParty()||r.settings.variant==='mahjong'?' points':' chips')+' restored')
  if(!offline&&get(res.code)!==token)toast('Browser storage is unavailable. This seat cannot be restored after leaving.')
 }catch(err){toast(err.message)}finally{busy=false;$('submit').disabled=false}
}
async function send(op,data={}){
 if(busy||!r)return
 busy=true;stamp++
 try{
  const res=await post({op,token,code:r.code,turn:r.turn,...data})
  receive(res)
  if(op==='remove')toast('Player removed · Seat available')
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
  if(err.status===403||err.status===404){
   location.replace(location.pathname+(err.status===403?'?unseated=1':''))
   return
  }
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
const isParty=()=>r.settings.variant==='party'
const ready=()=>r.players.filter(p=>!p.away&&(isParty()||isLand()||r.settings.variant==='mahjong'||p.stack>0)).length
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
 const body=!c?'<svg class="back-mark" aria-hidden="true"><use href="#crest"/></svg>':joker?'<span class="joker-rank">J</span>'+jokerCap:rank+'<i>'+suit+'</i>'
 return action?`<button data-index="${index}" data-do="${action}:${index}" aria-label="${label}" aria-pressed="${selected.includes(index)}" class="${cls} ${selected.includes(index)?'selected':''}">${body}</button>`:`<span class="${cls}" aria-label="${label}">${body}</span>`
}
function cards(a,cls='',action=''){return `<div class="cards ${cls}">${a.map((c,i)=>card(c,i,action)).join('')}</div>`}
function rackKey(){return r.code+'-'+r.me+'-'+r.number}
function landRack(values,action){
 const key=rackKey()
 return '<div class="cards rack" style="--count:'+values.length+';--half:'+Math.ceil(values.length/2)+'" aria-label="Drag cards to rearrange" data-rack="'+key+'">'+rackOrder.indices(key,values).map(i=>card(values[i],i,action)).join('')+'</div>'
}
function results(h){
 return '<div class="results">'+(h.winners.map(w=>`${nameOf(w.seat)} +${fmt(w.amount)} · ${esc(w.description)}`).join('<br>')||'All passed · Redeal')+'</div>'
}
function landStatus(){
 const n=ready()
 if(n<3)return n+' of 3 players ready'
 return n===4?'4 ready · Two decks':'3 ready · One deck'+(r.players.length===4?'':' · 1 open seat')
}
function middle(){
 const h=r.hand
 if(!h)return crest+`<h2>${isLand()?games[r.settings.variant].split(' · ')[0]:games[r.settings.variant]}</h2><div class="hint">${isLand()?landStatus():ready()+' of '+r.settings.capacity+' players ready'}</div>`+(offline?'':btn('invite',icon('copy')+'Invite players'))
 if(isLand()){
  // The lead survives a trick reset, even though previous becomes empty.
  const reserve=h.leader==null&&h.phase!=='complete'?cards(h.kitty,'mini'):''
  return `<div class="pot">${h.phase==='bid'?'High bid '+(h.bid||'—'):'Stake '+h.pot+' pts'} <small>${h.landlord==null?'Reserve':nameOf(h.landlord)+' · Landlord'}</small></div>`+reserve+(h.previous.length?`<div class="hint">${nameOf(h.leader)} · ${esc(h.label)}</div>`+cards(h.previous,'spread'):!idle()?`<h2>${h.phase==='bid'?'Bidding':'New lead'}</h2>`:'')+(idle()?results(h):'')
 }
 const red=r.settings.variant==='red',board=h.boards[0]
 const river=red&&h.phase==='river'?'River '+(board.length-4)+('hd'.includes(board.at(-1)?.[1])?' · Another follows':' · Final'):'River'
 return `<div class="pot">Pot ${fmt(h.pot)}<small>${({preflop:'Preflop',flop:'Flop',turn:'Turn',discard:'Face-up discard',draw:'Draw',river,complete:'Complete'})[h.phase]}</small></div>`+h.boards.map(b=>b.length?cards(b,red&&b.length>5?'extended':''):'').join('')+(idle()?results(h):h.phase==='preflop'?crest:'')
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
 if(h?.resting?.includes(p.seat))status='Resting this deal'
 if(isLand()&&st)status=st.cards.length+' cards'+(st.last?' · '+st.last:'')
 if(!isLand()&&st?.bet&&!st.folded)status=st.last.includes('all-in')?'All-in '+st.bet:st.last.startsWith('Calls')?'Call · '+st.bet:st.last
 return `<section class="seat ${mine?'mine':''} ${p.seat===h?.actor?'active':''} ${st?.folded?'folded':''} ${h?.winners.some(w=>w.seat===p.seat)?'win':''}" style="left:${x}%;top:${y}%;--px:${px}%;--py:${py}%">${!isLand()&&st&&(!st.folded||mine)?cards(st.cards,'hand',mine&&r.legal?.discard?'discard':mine&&r.legal?.draw?'swap':''):''}<div class="plaque"><span class="seat-mark" aria-hidden="true" style="--tone:${[163,209,24,339,251,188,51,127,352,197][p.seat]}">${esc(Array.from(p.name)[0]?.toUpperCase())}</span><span class="name">${badge}${esc(p.name)}${mine?'<span class="self-label"> (you)</span>':''}</span><b>${fmt(p.stack)}${isLand()?' pts':''}</b><small>${esc(status)}</small>${st?.discard?cards([st.discard],'discard mini'):''}</div></section>`
}
function renderParty(){
 const h=r.hand,l=r.legal,me=player(r.me),stage=$('stage')
 const roster=r.players.map(p=>`<span class="${p.seat===h?.actor?'judge':''}">${p.seat===h?.actor?'Judge · ':''}${esc(p.name)}${p===me?' (you)':''}${p.away?' · Away':''} <b>${p.stack}</b></span>`).join('')
 let title='',body='',actions='',hint=''
 const choice=(action,i,content,cls,slot=0)=>`<button class="${cls}" data-do="${action}:${i}" aria-pressed="${selected[slot]===i}">${content}</button>`
 const label=i=>'<small>Prompt '+(i?'B':'A')+'</small>'
 const pair=e=>label(e.prompt)+'<span>'+esc(h.pair[e.prompt])+'</span><strong>'+esc(e.answer)+'</strong>'
 if(!h){
  title='Double Take'
  hint='Two prompts. One answer. First to five wins.'
  body='<div class="partyStart">'+crest+'<p>'+ready()+' of 10 seats ready · '+(r.settings.custom?'Custom':'House')+' deck</p>'+(offline?'':btn('invite',icon('copy')+'Invite players'))+'</div>'
 }else if(h.phase==='pick'){
  title=l?'Pick a prompt and an answer':h.mine?'Answer locked in':r.me===h.actor?'You’re the judge':'Joining next round'
  hint=h.submitted+' of '+h.total+' answers in · '+nameOf(h.actor)+' judges'
  body=h.mine?'<div class="duet chosen">'+pair(h.mine)+'</div>':'<div class="duo">'+h.pair.map((t,i)=>l?choice('prompt',i,label(i)+esc(t),'question'):'<div class="question">'+label(i)+esc(t)+'</div>').join('')+'</div>'
  if(l){
   body+='<div class="replies">'+h.cards.map((t,i)=>choice('answer',i,esc(t),'reply',1)).join('')+'</div>'
   actions=btn('submitPair','Submit pair','gold',selected[0]==null||selected[1]==null)
  }else actions='Waiting for answers'
 }else{
  const win=h.entries[h.winner],champ=win&&player(win.seat).stack>=5
  title=win?nameOf(win.seat)+(champ?' wins the game!':' wins the round!'):l?'Choose your favorite':nameOf(h.actor)+' is judging'
  hint=win?'One point awarded · First to five':h.entries.length+' anonymous entries'
  body='<div class="gallery">'+h.entries.map((e,i)=>l?choice('favorite',i,pair(e),'duet'):`<div class="duet ${i===h.winner?'chosen':''}">${pair(e)}${win?'<em>'+(i===h.winner?'★ ':'')+nameOf(e.seat)+'</em>':''}</div>`).join('')+'</div>'
  if(l)actions=btn('givePoint','Award point','gold',selected[0]==null)
  else if(!win)actions='Waiting for the judge'
 }
 if(idle()){
  if(me.away)actions+=btn('away','Sit in')
  if(isHost()){
   actions+=removeButton()
   if(ready()<3)actions+='<span>Need '+(3-ready())+' more</span>'
   if(r.players.length<10)actions+=btn('bot',icon('plus')+'Add practice player')
   actions+=btn('deal',!h?'Start round':r.players.some(p=>p.stack>=5)?'New game':'Next round','gold',ready()<3)
  }else actions+=r.claimable?btn('claim','Take over as host'):'Waiting for '+nameOf(r.host)
 }else actions='<span class="clock" id="clock" aria-label="Time remaining"></span>'+actions
 const reset=stage.dataset.phase!==h?.phase
 stage.dataset.phase=h?.phase||''
 stage.className='party'
 stage.innerHTML=`<section class="partyWrap"><div class="scores">${roster}</div><h2>${title}</h2><p class="partyHint">${hint}</p>${body}</section>`
 if(reset)stage.scrollTop=0
 $('controls').innerHTML=actions.replace('data-do="submitPair"','id="confirmParty" data-do="submitPair"').replace('data-do="givePoint"','id="confirmParty" data-do="givePoint"')
 tick()
 if(activeModal==='menu')menu()
 if(activeModal==='roster')rosterMenu()
}

function render(){
 const s=r.settings,h=r.hand,p=player(r.me)
 $('bar').innerHTML=`<div class="logo">${crest}${esc(document.title)}</div><div class="meta">${games[s.variant]} ${isLand()||isParty()||r.settings.variant==='mahjong'?'':s.variant==='bomb'?' · Ante '+s.ante:' · '+s.sb+' / '+s.bb} · #${r.number}</div>`+(offline?'<span class="push">Practice</span>':btn('invite',icon('copy')+r.code,'push'))+`<button id="chatbtn" type="button" aria-controls="tableChat" data-do="chat">${icon('chat')}<span>Chat</span><b id="chatCount" hidden></b></button>`+btn('menu',icon('menu')+'Table')
 chatBadge()
 if(isParty())return renderParty()
 if(s.variant==='mahjong')return renderMJ()
 const ps=r.players.slice().sort((a,b)=>(a.seat-r.me+10)%10-(b.seat-r.me+10)%10)
 $('stage').className=(isLand()?'land ':'')+(ps.length>6?'crowded ':'')+(s.variant==='bomb'?'double':drawGame(s.variant)?'drawtable':s.variant==='red'?'redtable':'')
 $('stage').innerHTML=`<div class="felt"><div class="center">${middle()}</div>${ps.map((q,i)=>seat(q,i,ps.length)).join('')}</div>`
 const l=r.legal
 let html=''
 if(idle()){
  const need=(isLand()?3:2)-ready()
  if(isLand()&&h&&need<=0)html+='<span>Next deal · '+landStatus()+'</span>'
  if(p.away)html+=btn('away','Sit in')
  if(!isLand()&&!p.stack)html+=btn('rebuy','Rebuy '+s.stack)
  if(isHost()){
   if(!isLand())html+=btn('switch','Change game')
   html+=removeButton()
   if(need>0)html+=`<span>Waiting for ${need} more</span>`
   if(ps.length<s.capacity)html+=btn('bot',icon('plus')+'Add practice player')
   html+=btn('deal',r.number?'Deal next hand':'Deal cards','gold',need>0)
  }else html+=r.claimable?btn('claim','Take over as host'):'Waiting for '+nameOf(r.host)+' to deal'
 }else{
  if(isLand()){
   const mine=h.seats[r.me]
   if(mine)html+=landRack(mine.cards,h.phase==='play'?'pick':'arrange')
   else html+='<span>'+(p.away?'Sitting out':'Joining next deal · '+(ready()===4?'Two decks':'One deck'))+'</span>'
  }
  if(isLand()&&h.seats[r.me])html+=btn('sortRack','Sort')
  html+='<span class="clock" id="clock" aria-label="Time remaining"></span>'
  if(!l)html+=`<span>${nameOf(h.actor)} ${h.phase==='bid'?'is bidding':h.phase==='discard'?'is discarding':h.phase==='draw'?'is drawing':'to act'}</span>`
  else if(l.bids)html+=l.bids.map(n=>btn('bid:'+n,n?n+' pt':'Pass',n?'gold':'')).join('')
  else if(isLand())html+=btn('hint','Hint')+btn('pass','Pass','',!l.pass)+btn('play','Play cards','gold',!selected.length)
  else if(l.draw)html+='<span>Tap cards to replace</span>'+btn('draw',selected.length?'Draw '+selected.length:'Stand pat','gold')
  else if(l.discard)html+='Choose a card to discard face up'
  else{
   html+=btn('fold','Fold','danger')+btn(l.check?'check':'call',l.check?'Check':'Call '+fmt(l.call))
   if(l.max)html+=`<div class="raise">${btn('half','½ pot')}${btn('pot','Pot')}${btn('max',l.max===p.stack+h.seats[r.me].bet?'All in':'Max')}<input aria-label="Raise slider" type="range" min="${l.min}" max="${l.max}" value="${l.min}" id="slider"><input aria-label="Raise total" type="number" value="${l.min}" min="${l.min}" max="${l.max}" id="amount">${btn('raise',h.target?'Raise to '+fmt(l.min):'Bet '+fmt(l.min),'gold')}</div>`
  }
 }
 $('controls').innerHTML=html
 tick()
 if(activeModal==='menu')menu()
 if(activeModal==='roster')rosterMenu()
}


function removeButton(){
 return isHost()&&idle()&&r.players.length>1?btn('roster','Remove player','danger'):''
}
function rosterMenu(){
 if(!removeButton())return $('modal').close()
 const rows=r.players.filter(p=>p.seat!==r.me).map(p=>
  `<div class="playerrow"><span>${esc(p.name)}${p.bot?' · Practice':''}</span>${fmt(p.stack)} ${btn('kick:'+p.seat,'Remove','danger')}</div>`
 ).join('')
 showModal('Remove player',rows+'<p class="hint">Removing a player frees their seat. They can rejoin with their saved balance.</p>','roster')
}
function menu(){
 const s=r.settings,me=player(r.me)
 showModal('Table',`<p>${games[s.variant]} · ${r.players.length}/${s.capacity}</p><div class="hint">${isParty()?(s.custom?'Custom deck':'House deck')+' · First to five':s.variant==='mahjong'?'Hong Kong · 3 fan minimum':isLand()?'Next deal · '+landStatus():(s.variant==='bomb'?'Ante '+s.ante+' · Min bet '+s.bb:s.sb+' / '+s.bb)+' · Buy-in '+s.stack+(s.bounty?' · 7–2 bounty':'')}</div>`+
 r.players.map(p=>`<div class="playerrow"><span>${esc(p.name)}${p.seat===r.host?' · Host':''}${p.away?' · Away':''}</span>${fmt(p.stack)} ${isHost()&&idle()&&!isLand()&&!isParty()&&s.variant!=='mahjong'&&!p.stack?btn('buy:'+p.seat,'Rebuy'):''}${isHost()&&p.seat!==r.me&&idle()?btn('kick:'+p.seat,'Remove','danger'):''}</div>`).join('')+
 (s.variant==='mahjong'?`<label class="line">Flowers &amp; seasons <small>${s.flowers===false?136:144} tiles</small><input id="tableFlowers" class="switch" type="checkbox" ${s.flowers===false?'':'checked'} ${isHost()&&idle()?'':'disabled'}></label>`:'')+
 (s.straddle?`<label class="line">Post when UTG · ${s.bb*2}<input id="mystraddle" class="switch" type="checkbox" ${me.straddle?'checked':''}></label>`:'')+
 `<div class="dialogBtns">${btn('rules','Rules')}${btn('history','Hand history')}${btn('away',me.away?'Sit in':'Sit out next hand')}${!isHost()&&r.claimable?btn('claim','Take over as host'):''}${isHost()&&idle()&&!isLand()&&!isParty()&&s.variant!=='mahjong'?btn('switch','Change game'):''}${btn('leave','Leave table','danger',!idle())}</div>`+
 (!idle()?'<p class="hint">Leave or change games between hands.</p>':''),'menu')
}
// The composer lives outside the game renderer so deals never clear a draft.
const wideChat=matchMedia('(min-width: 960px)')
const chatPanel=$('tableChat'),chatLog=$('messages'),chatInput=$('msg')
let chatSending=false,unread=0,lastChatId=0,chatStarted=false
const chatTime=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'})
function chatBadge(){
 const toggle=$('chatbtn')
 if(!toggle)return
 toggle.setAttribute('aria-expanded',String(!chatPanel.hidden))
 toggle.setAttribute('aria-label',unread?'Chat, '+unread+' unread':'Chat')
 $('chatCount').hidden=!unread
 $('chatCount').textContent=unread||''
}
function readLatest(){
 chatLog.scrollTop=chatLog.scrollHeight
 $('jumpChat').hidden=true
 unread=0
 chatBadge()
}
function showChat(open){
 chatPanel.hidden=!open
 $('room').classList.toggle('withChat',open)
 if(open)readLatest()
 else chatBadge()
}
function defaultChat(){
 showChat(wideChat.matches&&get('sidebar')!=='closed')
}
wideChat.addEventListener('change',defaultChat)
$('jumpChat').onclick=readLatest
const atBottom=()=>chatLog.scrollHeight-chatLog.scrollTop-chatLog.clientHeight<36
chatLog.onscroll=()=>{
 if(!chatPanel.hidden&&atBottom())$('jumpChat').hidden=true
}
chatPanel.onkeydown=e=>{
 if(e.key==='Escape')$('hideChat').click()
}
function updateChat(list){
 const first=!chatStarted
 if(first){
  chatStarted=true
  defaultChat()
  if(offline)$('emptyChat').querySelector('p').textContent='This practice chat stays in this tab.'
 }
 const mine=player(r.me).name
 const follow=first||atBottom()
 let added=0,own=false
 for(const [index,message] of list.entries()){
  // Old rooms may still contain messages from before the sequence field.
  const id=message.id??index+1
  if(id<=lastChatId)continue
  lastChatId=id
  const self=message.name===mine
  const item=document.createElement('div')
  item.className='chatLine'+(self?' self':'')
  const time=message.at?'<time>'+esc(chatTime.format(message.at))+'</time>':''
  item.innerHTML='<div><b>'+esc(message.name)+(self?' (you)':'')+'</b>'+time+'</div><p dir="auto">'+esc(message.text)+'</p>'
  chatLog.append(item)
  if(self)own=true
  else added++
 }
 while(chatLog.childElementCount>40)chatLog.firstElementChild.remove()
 $('emptyChat').hidden=!!chatLog.childElementCount
 if(chatPanel.hidden){
  if(!first)unread+=added
  chatBadge()
 }else if(follow||own)readLatest()
 else if(added)$('jumpChat').hidden=false
}
function chatReady(){
 $('sendChat').disabled=chatSending||!chatInput.value.trim()
}
chatInput.oninput=chatReady
$('say').onsubmit=async event=>{
 event.preventDefault()
 const draft=chatInput.value
 if(!r||chatSending||!draft.trim())return
 chatSending=true
 chatReady()
 try{
  // Sending chat must not lock betting controls or replay stale game state.
  const result=await post({op:'chat',token,code:r.code,text:draft})
  updateChat(result.chat)
  if(chatInput.value===draft)chatInput.value=''
  if(result.turn!==r.turn)poll()
 }catch(err){toast(err.message)}
 finally{chatSending=false;chatReady()}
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
 if(e.target.id==='tableFlowers'){
  if(busy){menu();return}
  e.target.disabled=true
  send('flowers',{value:e.target.checked}).finally(()=>{
   if(activeModal==='menu'&&$('tableFlowers')?.disabled&&idle()&&isHost()){
    $('tableFlowers').checked=r.settings.flowers!==false
    $('tableFlowers').disabled=false
   }
  })
 }
 if(e.target.id==='mystraddle')send('straddle',{value:e.target.checked})
 if(e.target.id==='amount')adjust(+e.target.value)
})
document.addEventListener('click',async e=>{
 const hit=e.target.closest('[data-do]');if(!hit)return
 const [a,id,memberId]=hit.dataset.do.split(':'), n=+id
 if(a==='clearpack'){$('pack').value='';$('custom').open=false;return}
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
  case 'sortRack':rackOrder.reset(rackKey());render();return
  case 'mjinspect':case 'mjpick':case 'mjdiscard':case 'mjwin':case 'mjkong':case 'mjcall':case 'mjscore':
   return mjClick(a,n)
  case 'prompt':case 'answer':case 'favorite':{
   const slot=a==='answer'?1:0
   selected[slot]=n
   for(const item of $('stage').querySelectorAll('[data-do^="'+a+':"]'))item.setAttribute('aria-pressed',item===hit?'true':'false')
   $('confirmParty').disabled=selected[0]==null||(l?.pick&&selected[1]==null)
   return
  }
  case 'submitPair':return send('act',{action:'submit',amount:selected})
  case 'givePoint':return send('act',{action:'award',amount:selected[0]})
  case 'menu':return menu()
  case 'history':{
   const hands=[...(h?[{number:r.number,log:h.log}]:[]),...r.history]
   return showModal('Hand history',hands.map((v,i)=>`<details ${i?'':'open'}><summary>Hand #${v.number}</summary><p>${v.log.map(esc).join('<br>')||'Bidding begins'}</p></details>`).join('')||'No hands yet.','history')
  }
  case 'chat':{
   const open=chatPanel.hidden
   if(wideChat.matches)save('sidebar',open?'open':'closed')
   showChat(open)
   if(open){
    chatPanel.scrollIntoView({block:'nearest'})
    if(wideChat.matches)chatInput.focus({preventScroll:true})
   }else $('chatbtn').focus({preventScroll:true})
   return
  }
  case 'switch':{
   const s=r.settings
   showModal('Change game',`<label>Next deal<span class="field"><select id="nextgame">${opts(s.variant,false)}</select>${icon('cards')}${icon('down').replace('icon','icon end')}</span></label>
   <p class="hint">Everyone keeps their seat and chip stack. The invite code stays the same.</p>
   <p id="rotation" class="hint">Eight hands per deal maximum. Extra seats take turns resting.</p>
   <label id="switchAnte" class="line">Bomb pot ante<input id="nextante" type="number" min="1" max="${s.stack}" value="${Math.min(s.ante,s.stack)}"></label>
   <label id="switchStraddle" class="line">Allow straddle<input class="switch" type="checkbox" id="nextstraddle" ${(s.allowStraddle??s.straddle)?'checked':''}></label>
   <label id="switchBounty" class="line">7–2 bounty · 3 BB<input class="switch" type="checkbox" id="nextbounty" ${(s.allowBounty??s.bounty)?'checked':''}></label>
   <div class="dialogBtns">${btn('savegame','Apply','gold')}${btn('close','Cancel')}</div>`,'switch')
   const update=()=>{
    const v=$('nextgame').value
    $('rotation').hidden=!drawGame(v)
    $('switchAnte').hidden=v!=='bomb'
    $('switchStraddle').hidden=v==='bomb'
    $('switchBounty').hidden=!['nlh','pine','red'].includes(v)
   }
   $('nextgame').onchange=update
   update()
   return
  }
  case 'savegame':{
   const variant=$('nextgame').value
   const ante=variant==='bomb'?+$('nextante').value:Math.min(r.settings.ante,r.settings.stack)
   if(!Number.isSafeInteger(ante)||ante<1||ante>r.settings.stack)return toast('Set an ante within the starting stack')
   const settings={variant,ante,bounty:$('nextbounty').checked,straddle:$('nextstraddle').checked}
   $('modal').close()
   return send('game',{settings})
  }
  case 'invite':
   try{await navigator.clipboard.writeText(link());toast('Invite link copied · '+r.code)}
   catch{showModal('Invite players',`<label>Share this link<input readonly id="invite" value="${esc(link())}"></label><p class="hint">Table code · ${r.code}</p>`,'invite');$('invite').select()}
   return
  case 'roster':return rosterMenu()
  case 'leave':{
   const note=offline?'Leaving ends this practice session.':`Your seat will open. Rejoin table <b>${r.code}</b> in this browser to restore your ${isLand()||isParty()||r.settings.variant==='mahjong'?'score':'chip stack'}. Rooms expire after 24 hours of inactivity.`
   showModal('Leave table?',`<p>${note}</p><div class="dialogBtns">${btn('close','Cancel')}${btn('exit','Leave table','danger')}</div>`,'confirm')
   return
  }
  case 'kick':{
   const target=player(n)
   if(!target||target.seat===r.me||!isHost()||!idle())return
   const note=target.bot?'This frees the practice seat.':'They can rejoin from the same browser with their saved balance.'
   showModal('Remove player?',`<p>Remove <b>${esc(target.name)}</b> from this room?</p><p class="hint">${note}</p><div class="dialogBtns">${btn('close','Cancel')}${btn('remove:'+n+':'+(target.memberId??0),'Confirm removal','danger')}</div>`,'confirm')
   return
  }
  case 'exit':return send('leave')
  case 'remove':$('modal').close();return send('remove',{seat:n,memberId:+memberId})
  case 'buy':return send('rebuy',{seat:n})
  case 'away':return send('away',{value:!me.away})
  case 'claim':case 'bot':case 'deal':case 'rebuy':return send(a)
  case 'hint':
   if(!l?.hint?.length)return toast('No higher play. Pass this turn.')
   selected=[...l.hint];render();return
  case 'draw':return send('act',{action:'draw',amount:selected})
  case 'swap':
   selected=selected.includes(n)?selected.filter(i=>i!==n):[...selected,n]
   hit.classList.toggle('selected',selected.includes(n))
   hit.setAttribute('aria-pressed',String(selected.includes(n)))
   document.querySelector('[data-do="draw"]').textContent=selected.length?'Draw '+selected.length:'Stand pat'
   return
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
 const params=new URLSearchParams(location.search)
 const code=params.get('table')
 joining=!!code
 if(joining)$('code').value=code
 configure()
 const len=document.title.length
 if(len>11)document.querySelector('h1').style.fontSize='min('+Math.min(140,845/len)+'px, '+(matchMedia('(max-width:900px)').matches?122:69)/len+'vw)'
 if(offline){
  joining=false;configure()
  document.querySelector('[data-do=join]').hidden=true
  document.querySelector('[data-do=new]').textContent='Practice table'
 }
 if(params.has('unseated')){
  history.replaceState(null,'',location.pathname)
  toast('Your seat was removed. Your balance is saved for this room.')
 }
 if(params.has('left')&&code){
  history.replaceState(null,'','?table='+encodeURIComponent(code))
  toast('Seat released · Rejoin here to resume')
  return
 }
 if(code&&get(code)&&!offline){
  token=get(code)
  try{receive(await post({op:'state',code,token}))}catch(e){if(e.status!==403)toast(e.message)}
 }
}
boot()

