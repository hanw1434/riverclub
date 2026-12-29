const mjWinds=['East','South','West','North']
const mjTile=t=>'<span class="mj-tile" role="img" title="'+mjName(t)+'" aria-label="'+mjName(t)+'">'+mjFace(t)+'</span>'
const mjLine=a=>a.map(mjTile).join('')
function mjRules(section){
 return section('The goal','Build four groups and a pair, with at least three fan including bonuses. A chow is three consecutive ranks of one suit. A pung is three alike, a kong four alike. Winds and dragons cannot form chows. A kong counts as one group. Riverclub also accepts seven distinct pairs and thirteen orphans. The highest scoring valid arrangement wins.',true)+
 section('Set up & play','Four copies each of 1–9 characters, bamboo and dots, four winds and three dragons, plus eight unique flowers and seasons. Seat 1 starts as East. All players get 13 regular tiles. East draws first. Turns go counterclockwise from East to South, West and North. Draws are automatic. Flowers and seasons are displayed and replaced from the back of the wall. There is no reserved dead wall.<br><br>Drag to arrange tiles, or use Alt + arrow keys. Tap one tile, then Discard. A gold dot marks the latest draw. A 60-second timeout takes an available self-draw win or discards the new draw. After a call without a draw, it discards the last tile in the original order.')+
 section('Claiming discards','You have 15 seconds to claim a discard when eligible. Only the next player can chow. Any opponent of the discarder can pung, kong or win. Win beats pung or kong, which beat chow. The closest winning seat in turn order takes the tile. Passing or timing out does not block future wins. After a chow or pung, discard without drawing. Play continues from the caller. Only a win can claim the final discard.')+
 section('Kongs','After drawing, declare four matching tiles as a concealed kong, or extend your exposed pung with a fourth tile. Opponents may win by robbing an added kong. Concealed kongs cannot be robbed here. Three matching tiles in hand can take a discard for an exposed kong. Every kong draws a replacement from the back, with no separate points. No kongs after the wall runs out.')+
 section('Fan · bonuses stack','<b>1 each</b> · All chows, concealed hand (concealed kongs allowed), self draw, kong replacement win, robbing a kong, last draw or last discard. One per dragon pung or kong, and one each for seat and round wind pungs or kongs. The same wind can earn both.<br><br><b>Flowers</b> · One for no bonus tiles, or one each for your own flower and season (East 1, South 2, West 3, North 4). A complete set replaces its seat bonus with two. All eight replace both sets with eight.<br><br><b>3 each</b> · All pungs or kongs, one suit plus honors, or seven distinct pairs.<br><b>5</b> · Two dragon groups with the third dragon as pair.<br><b>7</b> · One suit without honors.<br><b>8</b> · All three dragon groups. The 5 and 8 replace individual dragon bonuses.')+
 section('Limit hands · 10 fan','First self draw before any calls or kongs (heaven for East, earth for others), four kongs, all honors, all terminals (1s and 9s), four wind groups, or three wind groups and the fourth wind as a pair. Nine gates is a closed 1112345678999 plus one more in the same suit. Thirteen orphans needs all six suited 1s and 9s, all seven honors and a duplicate of any one of those tiles.')+
 section('Payments & match','<b>Fan → base points</b><br>3 → 8 · 4 → 16 · 5 → 24 · 6 → 32<br>7 → 48 · 8 → 64 · 9 → 96 · 10+ → 128<br><br>On a discard or robbed kong, the supplier pays double and the other two pay the base. On a self draw everyone pays double. A draw scores zero. East repeats on a win by East or a draw. Otherwise the next player becomes East. After four dealer changes the round wind advances. The highest score after North wins, with ties shared. Starting another match resets scores.<br><br>Based on <a href="https://mahjong.wikidot.com/rules:hong-kong-old-style-scoring" target="_blank" rel="noreferrer">Mahjong Wiki</a> and <a href="https://mahjong-planet.com/rules/hong-kong/" target="_blank" rel="noreferrer">Mahjong Planet</a>, with Riverclub scoring and special hands.')
}
function mjClick(action,n){
 const l=r.legal
 switch(action){
  case 'mjpick':
   if(!l?.discard)return
   selected=selected[0]===n?[]:[n]
   for(const el of $('controls').querySelectorAll('[data-index]')){
    const chosen=+el.dataset.index===selected[0]
    el.classList.toggle('selected',chosen);el.setAttribute('aria-pressed',chosen)
   }
   $('controls').querySelector('[data-do=mjdiscard]').disabled=!selected.length
   return
  case 'mjdiscard':if(l?.discard&&selected.length)return send('act',{action:'discard',amount:selected[0]});return
  case 'mjwin':return send('act',{action:'win'})
  case 'mjkong':return send('act',{action:'kong',amount:n})
  case 'mjcall':return send('act',{action:'claim',amount:n})
  case 'mjscore':return mjResult()
 }
}
function mjResult(){
 const h=r.hand,{winner,source,score,delta,over}=h.result
 const p=h.seats[winner]
 const breakdown=p?'<div class="mj-win">'+mjLine(p.tiles)+p.melds.map(m=>'<span>'+mjLine(m.tiles)+'</span>').join('')+mjLine(p.flowers)+'</div><p>'+score.patterns.map(esc).join(' · ')+'</p><p class="notes">'+score.fan+' fan · '+score.base+' base points · '+(source==null?'Self draw':'From '+nameOf(source))+'</p>':'<p>Wall exhausted. No points exchanged.</p>'
 const standings=r.players.slice().sort((a,b)=>b.stack-a.stack)
 const rows=standings.map(q=>'<div class="playerrow"><span>'+esc(q.name)+'</span><b>'+(delta[q.seat]>0?'+':'')+delta[q.seat]+'</b> '+fmt(q.stack)+' pts</div>').join('')
 showModal(p?nameOf(winner)+' wins':'Draw',breakdown+rows+'<p class="hint">'+(over?'Match winner · '+standings.filter(q=>q.stack===standings[0].stack).map(q=>esc(q.name)).join(' & '):nameOf(winner==null||winner===h.dealer?h.dealer:(h.dealer+1)%4)+' deals next')+'</p>','mjscore')
}
function mjSeat(s){
 const h=r.hand,q=player(s),p=h?.seats[s]
 const wind=mjWinds[p?.wind??s]
 const head='<div class="mj-head"><strong>'+wind+'</strong><span>'+(q?esc(q.name)+(s===r.me?' (you)':''):'Open seat')+'</span><b>'+(q?fmt(q.stack)+' pts':'')+'</b></div>'
 let body='<div class="mj-empty">'+(!q?'Waiting for player':q.away?'Sitting out':q.bot?'Practice player':s===r.host?'Host':'Ready')+'</div>'
 if(p){
  const backs='<div class="mj-backs" aria-hidden="true">'+mjLine(p.tiles.map(()=>null))+'</div>'
  const groups=p.melds.map(m=>'<span class="mj-set" title="'+(m.concealed?'Concealed kong':'Exposed set')+'">'+mjLine(m.tiles)+'</span>').join('')
  const played=p.river.map((t,i)=>h.latest?.from===s&&i===p.river.length-1?'<span class="mj-last">'+mjTile(t)+'</span>':mjTile(t)).join('')
  body=backs+'<div class="mj-sets"><small>'+p.tiles.length+' held</small>'+groups+(p.flowers.length?'<span class="mj-set">'+mjLine(p.flowers)+'</span>':'')+'</div><div class="mj-river">'+played+'</div>'
 }
 return '<section class="mj-seat '+(h?.actor===s||h?.result?.winner===s?'current':'')+'">'+head+body+'</section>'
}
function mjStatus(){
 const h=r.hand
 if(!h)return '<div class="mj-intro">'+mjLine([27,31,32])+'</div><div><h2>Mahjong</h2><small>Hong Kong · '+ready()+' of 4 ready</small></div>'+(offline?'':btn('invite','Invite players'))
 const badge='<div class="mj-wind">'+mjWinds[h.round]+' round<small>'+h.remaining+' in wall</small></div>'
 if(h.result){
  const w=h.result.winner
  return badge+'<b>'+(w==null?'Draw':nameOf(w)+' +'+h.result.delta[w]+' pts')+'</b>'+btn('mjscore',h.result.over?'Final standings':'Score details')
 }
 const offer=h.offer||h.latest
 const desc=offer?mjTile(offer.t)+'<div><small>'+nameOf(offer.from)+(offer.rob?' · Added kong':' · Discard')+'</small><b>'+mjName(offer.t)+'</b></div>':'<b>'+(h.log.length===1?'Opening draw':esc(h.log.at(-1)))+'</b>'
 return badge+'<div class="mj-focus">'+desc+'</div><span class="clock" id="clock"></span>'
}
function mjActions(){
 const h=r.hand,l=r.legal
 let html=''
 if(idle()){
  if(player(r.me).away)html+=btn('away','Sit in')
  if(isHost()){
   html+=removeButton()
   if(r.players.length<4)html+=btn('bot',icon('plus')+'Add practice player')
   html+=btn('deal',r.matchOver?'New match':r.number?'Deal next hand':'Deal tiles','gold',ready()!==4)
  }else html+=r.claimable?btn('claim','Take over as host'):'Waiting for '+nameOf(r.host)+' to deal'
  return html+btn('rules','Rules')
 }
 const values=h.seats[r.me].tiles,key=rackKey()
 html='<div data-rack="'+key+'" class="mj-rack" aria-label="Drag tiles to rearrange">'+rackOrder.indices(key,values).map(i=>{
  const t=values[i],fresh=h.drawn!==null&&i===values.length-1
  return '<button class="mj-tile '+(fresh?'drawn ':'')+(selected.includes(i)?'selected':'')+'" data-index="'+i+'" data-do="mjpick:'+i+'" aria-pressed="'+selected.includes(i)+'" aria-label="'+mjName(t)+(fresh?' · New draw':'')+'" title="'+mjName(t)+'">'+mjFace(t)+'</button>'
 }).join('')+'</div>'
 html+=btn('sortRack','Sort')
 if(l?.claims){
  html+=btn('mjcall:-1','Pass')
  l.claims.forEach((c,i)=>{
   const title=c.type==='win'?'Win · '+c.fan+' fan':c.type==='chow'?'Chow '+c.tiles.map(t=>t%9+1).join('–'):c.type==='kong'?'Kong':'Pung'
   html+=btn('mjcall:'+i,title,'gold')
  })
 }else if(l?.discard){
  if(l.score?.base)html+=btn('mjwin','Win · '+l.score.fan+' fan','gold')
  else if(l.score)html+='<span>'+l.score.fan+' of 3 fan</span>'
  else html+='<span>Tap to select · Drag to arrange</span>'
  for(const t of l.kongs)html+=btn('mjkong:'+t,'Kong '+mjName(t))
  html+=btn('mjdiscard','Discard',l.score?.base?'':'gold',!selected.length)
 }else html+='<span>'+(h.offer?'Waiting for calls':nameOf(h.actor)+' to discard')+'</span>'
 return html
}
function renderMJ(){
 const stage=$('stage'),h=r.hand
 const offsets=[2,1,3,0]
 stage.className='mj-stage'
 stage.innerHTML='<div class="mj-table"><div class="mj-band">'+mjStatus()+'</div><div class="mj-players">'+offsets.map(i=>mjSeat((r.me+i)%4)).join('')+'</div></div>'
 $('controls').innerHTML=mjActions()
 tick()
 if(activeModal==='menu')menu()
 if(activeModal==='roster')rosterMenu()
 if(activeModal==='mjscore'&&!h?.result)$('modal').close()
}
