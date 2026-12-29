const mjWinds=['East','South','West','North']
const mjTile=t=>'<span class="mj-tile" role="img" title="'+mjName(t)+'" aria-label="'+mjName(t)+'">'+mjFace(t)+'</span>'
const mjLine=a=>a.map(mjTile).join('')
function mjRules(section){
 return section('The goal','Build four groups and a pair, with at least three fan including bonuses. A chow is three consecutive ranks of one suit. A pung is three alike, a kong four alike. Winds and dragons cannot form chows. A kong counts as one group. Riverclub also accepts seven distinct pairs and thirteen orphans. The highest scoring valid arrangement wins.',true)+
 section('Flowers & seasons','The host can toggle all eight bonus tiles when creating a room or between hands in Table. With them on, play with 144 tiles. With them off, play with 136 tiles and skip every flower and season bonus, including the one for having none. Scores and the dealer carry over.')+
 section('Set up & play','Four copies each of 1–9 characters, bamboo and dots, four winds and three dragons, plus eight unique flowers and seasons when enabled. Seat 1 starts as East. All players get 13 regular tiles. East draws first. Turns go counterclockwise from East to South, West and North. Draws are automatic. Flowers and seasons are displayed and replaced from the back of the wall. There is no reserved dead wall.<br><br>Drag to arrange tiles, or use Alt + arrow keys. Tap one tile, then Discard. A gold edge marks the latest draw. Select any seat to inspect its discards and public tiles. The four walls show the total tiles left, distributed evenly across the table. A 60-second timeout takes an available self-draw win or discards the new draw. After a call without a draw, it discards the last tile in the original order.')+
 section('Claiming discards','You have 15 seconds to claim a discard when eligible. Only the next player can chow. Any opponent of the discarder can pung, kong or win. Win beats pung or kong, which beat chow. The closest winning seat in turn order takes the tile. Passing or timing out does not block future wins. After a chow or pung, discard without drawing. Play continues from the caller. Only a win can claim the final discard.')+
 section('Kongs','After drawing, declare four matching tiles as a concealed kong, or extend your exposed pung with a fourth tile. Opponents may win by robbing an added kong. Concealed kongs cannot be robbed here. Three matching tiles in hand can take a discard for an exposed kong. Every kong draws a replacement from the back, with no separate points. No kongs after the wall runs out.')+
 section('Fan · bonuses stack','<b>1 each</b> · All chows, concealed hand (concealed kongs allowed), self draw, kong replacement win, robbing a kong, last draw or last discard. One per dragon pung or kong, and one each for seat and round wind pungs or kongs. The same wind can earn both.<br><br><b>Flowers & seasons (when enabled)</b> · One for no bonus tiles, or one each for your own flower and season (East 1, South 2, West 3, North 4). A complete set replaces its seat bonus with two. All eight replace both sets with eight.<br><br><b>3 each</b> · All pungs or kongs, one suit plus honors, or seven distinct pairs.<br><b>5</b> · Two dragon groups with the third dragon as pair.<br><b>7</b> · One suit without honors.<br><b>8</b> · All three dragon groups. The 5 and 8 replace individual dragon bonuses.')+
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
  case 'mjinspect':return mjInspect(n)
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
// Physical seats are fixed on the server. Rotate the world around this viewer.
function mjPositions(me){
 return ['near','right','far','left'].map((side,i)=>({side,seat:(me+i)%4}))
}
// The four visible walls are an exact count of the undrawn tiles, spread
// around the table in pairs. Only their backs are represented here.
function mjStacks(remaining,wind){
 const pairs=Math.floor(remaining/2)
 const count=Math.floor(pairs/4)+(wind<pairs%4?1:0)
 const row=Array(count).fill(2)
 if(remaining%2&&wind===pairs%4)row.push(1)
 return row
}
function mjWall(h,wind){
 const stacks=mjStacks(h?.remaining??(r.settings?.flowers===false?136:144),wind)
 return '<div class="mj-wall" aria-hidden="true">'+stacks.map(n=>'<i class="mj-block '+(n===1?'single':'')+'"><u></u><em></em></i>').join('')+'</div>'
}
function mjInspect(s){
 const p=r.hand?.seats[s]
 if(!p)return
 const row=(title,tiles)=>tiles.length?'<h3>'+title+'</h3><div class="mj-win">'+mjLine(tiles)+'</div>':''
 const own=s===r.me,won=r.hand.result?.winner===s
 const groups=p.melds.map(m=>row(m.concealed?'Concealed kong':m.tiles.length===4?'Kong':m.tiles[0]===m.tiles[1]?'Pung':'Chow',m.tiles)).join('')
 const held=own||won?row(won?'Winning hand':'Your hand',p.tiles):'<p>'+p.tiles.length+' concealed tiles</p>'
 showModal(nameOf(s)+' · '+mjWinds[p.wind],'<div class="mj-detail">'+held+groups+row('Flowers & seasons',p.flowers)+row('Discards',p.river)+'</div>','mjinspect-'+s)
}
function mjPlate({seat,side}){
 const h=r.hand,p=h?.seats[seat],q=player(seat)
 const current=h?.actor===seat||h?.result?.winner===seat
 const wind=mjWinds[p?.wind??seat]
 const display=q?esc(q.name):'Open seat'
 const points=q?q.away&&idle()?'Away':fmt(q.stack)+' pts':''
 const tag=h?'button':'div'
 return '<'+tag+' class="mj-plate '+side+(current?' current':'')+'" '+(h?'data-do="mjinspect:'+seat+'" title="View tiles · '+display+'"':'')+'><i aria-label="'+wind+'">'+wind[0]+'</i><span>'+display+'</span><b>'+points+'</b></'+tag+'>'
}
function mjSide({seat,side}){
 const h=r.hand,p=h?.seats[seat]
 let row='',river=''
 if(p){
  const winner=h.result?.winner===seat
  const visible=winner||seat===r.me&&h.result?mjLine(p.tiles):''
  const backs=seat===r.me||winner?'':'<div class="mj-upright" aria-label="'+p.tiles.length+' concealed tiles">'+
   '<i class="mj-block"><u></u><em></em></i>'.repeat(p.tiles.length)+'</div>'
  const groups=p.melds.map(m=>'<span class="mj-group">'+mjLine(m.tiles)+'</span>').join('')
  const flowers=p.flowers.length?'<span class="mj-group bonus">'+mjLine(p.flowers)+'</span>':''
  const total=p.tiles.length+p.flowers.length+p.melds.reduce((n,m)=>n+m.tiles.length,0)
  row='<div class="mj-row" data-do="mjinspect:'+seat+'" style="--pieces:'+Math.max(17,total+2)+'">'+backs+visible+groups+flowers+'</div>'
  const played=p.river.map((t,i)=>h.latest?.from===seat&&i===p.river.length-1?'<span class="mj-last">'+mjTile(t)+'</span>':mjTile(t)).join('')
  river='<div class="mj-river" data-do="mjinspect:'+seat+'" style="--rows:'+Math.max(3,Math.ceil(p.river.length/6))+'">'+played+'</div>'
 }
 return '<section class="mj-side '+side+'">'+mjWall(h,p?.wind??seat)+row+river+'</section>'
}
function mjStatus(){
 const h=r.hand
 if(!h)return '<div class="mj-start"><h2>Mahjong</h2><small>Hong Kong · '+ready()+' of 4 ready</small>'+(offline?'':btn('invite','Invite players'))+'</div>'
 return '<div class="mj-dial"><small>'+mjWinds[h.round]+' round</small><strong>'+h.remaining+'</strong><small>tiles left</small></div>'
}
function mjActions(){
 const h=r.hand,l=r.legal
 let html=''
 if(idle()){
  if(h?.result){
   const w=h.result.winner
   html+='<div class="mj-outcome">'+(w==null?'Draw':nameOf(w)+' +'+h.result.delta[w]+' pts')+btn('mjscore',h.result.over?'Final standings':'Score details')+'</div>'
  }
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
 const last=h.offer||h.latest
 html+='<div class="mj-bar">'+btn('sortRack','Sort')+(last?'<button class="mj-latest" data-do="mjinspect:'+last.from+'">'+mjTile(last.t)+'<span>'+(last.rob?'Added kong':'Last discard')+'<b>'+mjName(last.t)+'</b></span></button>':'')+'<span class="clock" id="clock"></span>'
 if(l?.claims){
  html+=btn('mjcall:-1','Pass')
  l.claims.forEach((c,i)=>{
   const title=c.type==='win'?'Win · '+c.fan+' fan':c.type==='chow'?'Chow '+c.tiles.map(t=>t%9+1).join('–'):c.type==='kong'?'Kong':'Pung'
   html+=btn('mjcall:'+i,title,'gold')
  })
 }else if(l?.discard){
  if(l.score?.base)html+=btn('mjwin','Win · '+l.score.fan+' fan','gold')
  else if(l.score)html+='<span>'+l.score.fan+' of 3 fan</span>'
  else html+='<span class="mj-turn">Your turn</span>'
  for(const t of l.kongs)html+=btn('mjkong:'+t,'Kong '+mjName(t))
  html+=btn('mjdiscard','Discard',l.score?.base?'':'gold',!selected.length)
 }else html+='<span>'+(h.offer?'Waiting for calls':nameOf(h.actor)+' to discard')+'</span>'
 return html+'</div>'
}
function renderMJ(){
 const stage=$('stage'),h=r.hand
 const positions=mjPositions(r.me)
 stage.className='mj-stage'
 stage.innerHTML='<div class="mj-scene"><div class="mj-table"><div class="mj-cloth"></div>'+positions.map(mjSide).join('')+'</div></div>'+positions.map(mjPlate).join('')+mjStatus()
 $('controls').innerHTML=mjActions()
 tick()
 if(activeModal==='menu')menu()
 if(activeModal==='roster')rosterMenu()
 if(activeModal==='mjscore'&&!h?.result)$('modal').close()
 if(activeModal?.startsWith('mjinspect-')){
  if(!h||r.legal?.claims)$('modal').close()
  else mjInspect(Number(activeModal.split('-')[1]))
 }
}
