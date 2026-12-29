// A rack changes presentation only. All moves and selections keep server indices.
const rackOrder=(()=>{
 let hand,drag,blockClick=false,announcement
 const items=rack=>Array.from(rack.children).filter(el=>el.hasAttribute('data-index'))
 const index=el=>Number(el.dataset.index)
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
 const moved=(list,from,to)=>{
  const copy=list.slice()
  copy.splice(to,0,...copy.splice(from,1))
  return copy
 }

 function indices(key,values){
  if(hand?.key===key&&same(hand.values,values))return hand.order.slice()
  cancel()
  const order=values.map((_,i)=>i)
  const manual=hand?.key===key&&hand.manual
  if(manual){
   // Match copies by occurrence in the server hand, not their visual order.
   // If a selected copy disappears, prefer to keep the unselected one.
   const used=new Set(),remaining=new Set(order)
   const selected=document.querySelectorAll('[data-rack] > [data-index][aria-pressed="true"]')
   const picked=new Set(Array.from(selected,index))
   const mapping=new Map()
   const old=hand.values.map((_,i)=>i).sort((a,b)=>Number(picked.has(a))-Number(picked.has(b)))
   for(const i of old){
    const j=values.findIndex((v,k)=>v===hand.values[i]&&!used.has(k))
    if(j!==-1){used.add(j);remaining.delete(j);mapping.set(i,j)}
   }
   // Newly drawn tiles and the landlord's reserve join at the right.
   order.splice(0,order.length,...hand.order.filter(i=>mapping.has(i)).map(i=>mapping.get(i)),...remaining)
  }
  hand={key,values:values.slice(),order,manual}
  return order.slice()
 }
 function reset(key){
  if(key===hand?.key){cancel();hand=null}
 }
 function announce(item,pos){
  if(!announcement){
   announcement=document.createElement('span')
   announcement.className='rack-announcement'
   announcement.setAttribute('role','status')
   document.body.append(announcement)
  }
  announcement.textContent=(item.getAttribute('aria-label')||'Item')+', position '+(pos+1)+' of '+hand.order.length
 }
 function commit(rack,nodes,from,to){
  if(from===to)return
  rack.insertBefore(nodes[from],nodes[to+(from<to?1:0)]??null)
  hand.order=moved(hand.order,from,to)
  hand.manual=true
  announce(nodes[from],to)
 }
 function animate(item,x,y){
  if(!item.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  item.animate([{translate:x+'px '+y+'px'},{translate:'0 0'}],{duration:155,easing:'cubic-bezier(.18,.85,.25,1)'})
 }
 function slots(nodes){
  return nodes.map(node=>({x:node.offsetLeft,y:node.offsetTop,w:node.offsetWidth,h:node.offsetHeight}))
 }
 // Choose the row before the column, so the shorter last row is reachable
 // even when the pointer is beyond its first or last tile.
 function nearest(slots,x,y){
  let best=0,dx=Infinity,dy=Infinity
  slots.forEach((s,i)=>{
   const a=Math.abs(x-s.x),b=Math.abs(y-s.y)
   if(b<dy||b===dy&&a<dx){best=i;dx=a;dy=b}
  })
  return best
 }
 function target(e){
  const item=e.target.closest?.('[data-rack] > [data-index]')
  if(!item||item.parentElement.dataset.rack!==hand?.key)return
  const rack=item.parentElement,nodes=items(rack)
  if(nodes.length<2||!same(nodes.map(index),hand.order))return
  return {rack,nodes,from:nodes.indexOf(item)}
 }
 function preview(d,to){
  const slot=d.slots[to]
  d.rack.style.setProperty('--slot-x',slot.x+'px')
  d.rack.style.setProperty('--slot-y',slot.y+'px')
  d.rack.style.setProperty('--slot-w',slot.w+'px')
  d.rack.style.setProperty('--slot-h',slot.h+'px')
  moved(d.nodes,d.from,to).forEach((node,pos)=>{
   if(pos===to)return
   const s=d.slots[pos],base=d.slots[d.nodes.indexOf(node)]
   node.style.translate=(s.x-base.x)+'px '+(s.y-base.y)+'px'
   node.style.zIndex=pos+1
  })
  d.to=to
 }
 function start(d){
  d.slots=slots(d.nodes)
  d.rack.classList.add('rack-moving')
  d.nodes[d.from].classList.add('rack-lift')
  d.to=null
 }
 function move(e){
  const d=drag
  if(!d||d.pointer!==e.pointerId)return
  const dx=e.clientX-d.x,dy=e.clientY-d.y
  if(!d.slots){
   if(Math.hypot(dx,dy)<(e.pointerType==='touch'?8:5))return
   // Capture on a persistent element. Network updates can replace a rack.
   document.documentElement.setPointerCapture(e.pointerId)
   start(d)
  }
  if(!d.rack.isConnected){
   const rack=Array.from(document.querySelectorAll('[data-rack]')).find(el=>el.dataset.rack===hand.key)
   if(!rack||!same(items(rack).map(index),hand.order))return cancel()
   d.rack=rack;d.nodes=items(rack);start(d)
  }
  const s=d.slots[d.from],to=nearest(d.slots,s.x+dx,s.y+dy)
  if(to!==d.to)preview(d,to)
  d.nodes[d.from].style.translate=dx+'px '+(dy-d.lift)+'px'
  d.dx=dx;d.dy=dy
 }
 function finish(apply){
  const d=drag
  drag=null
  if(!d?.slots)return
  blockClick=true
  const root=document.documentElement
  if(root.hasPointerCapture(d.pointer))root.releasePointerCapture(d.pointer)
  const {rack,nodes,slots,from}=d,to=apply?d.to:from
  const item=nodes[from]
  rack.classList.remove('rack-moving')
  item.classList.remove('rack-lift')
  for(const name of ['--slot-x','--slot-y','--slot-w','--slot-h'])rack.style.removeProperty(name)
  for(const node of nodes){node.style.translate='';node.style.zIndex=''}
  if(!rack.isConnected||to==null)return
  commit(rack,nodes,from,to)
  animate(item,slots[from].x+d.dx-slots[to].x,slots[from].y+d.dy-d.lift-slots[to].y)
 }
 function cancel(){finish(false)}
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return
  blockClick=false
  const hit=target(e)
  if(hit)drag={...hit,pointer:e.pointerId,x:e.clientX,y:e.clientY,lift:e.pointerType==='touch'?30:12}
 },true)
 document.addEventListener('pointermove',move,true)
 document.addEventListener('pointerup',e=>{
  if(drag?.pointer!==e.pointerId)return
  if(drag.slots)move(e)
  finish(true)
 },true)
 document.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId)cancel()},true)
 window.addEventListener('blur',cancel)
 window.addEventListener('resize',cancel)
 document.addEventListener('click',e=>{
  if(!blockClick||!e.detail)return
  blockClick=false;e.preventDefault();e.stopImmediatePropagation()
 },true)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drag){cancel();return}
  if(drag||!e.altKey||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  const hit=target(e)
  if(!hit)return
  e.preventDefault()
  const {rack,nodes,from}=hit,last=nodes.length-1
  const to={ArrowLeft:Math.max(0,from-1),ArrowRight:Math.min(last,from+1),Home:0,End:last}[e.key]
  if(from===to)return
  const positions=slots(nodes)
  commit(rack,nodes,from,to)
  moved(nodes,from,to).forEach((node,i)=>{
   const start=positions[nodes.indexOf(node)]
   if(start!==positions[i])animate(node,start.x-positions[i].x,start.y-positions[i].y)
  })
  nodes[from].focus({preventScroll:true})
 })
 return {indices,reset}
})()
