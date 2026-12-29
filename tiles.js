// Original vector tile artwork. Each design is generated once and can be
// repeated in rivers, melds and hands without shared SVG IDs or emoji fonts.
function mjName(tile){
 if(tile==null)return 'Face down'
 if(tile<27)return (1+tile%9)+' of '+['characters','bamboo','dots'][Math.floor(tile/9)]
 if(tile<34)return ['East wind','South wind','West wind','North wind','Red dragon','Green dragon','White dragon'][tile-27]
 return (tile<38?'Flower ':'Season ')+(1+(tile-34)%4)+' · '+['Plum','Orchid','Chrysanthemum','Bamboo','Spring','Summer','Autumn','Winter'][tile-34]
}

const mjFace=(()=>{
 const red='#ba2736', jade='#00694e', blue='#164e91', ink='#172d41', gold='#c58821', bone='#fff9e9'
 const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>'
 const line=(d,c,w=3)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" fill="none"/>'
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const wrap=(transform,body)=>'<g transform="'+transform+'">'+body+'</g>'
 const petals=(n,shape)=>Array.from({length:n},(_,i)=>wrap('rotate('+i*360/n+')',shape)).join('')
 // Generous margins keep each symbol distinct even on the discard rows.
 const glyph=(letter,y,size,c)=>'<text class="mj-glyph" text-anchor="middle" x="36" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+letter+'</text>'
 const index=(letter,y,size,c)=>'<text class="mj-index" text-anchor="middle" x="36" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+letter+'</text>'
 function honors(i){
  if(i===6)return line('M16 20H56V80H16Z',blue,5)+line('M22 26H50V74H22Z',blue,1.5)
  if(i>=4)return glyph(i===4?'中':'發',70,56,i===4?red:jade)
  return glyph('東南西北'[i],56,52,ink)+index('ESWN'[i],84,23,ink)
 }
 function suit(n,bam){
  if(n===1&&!bam)return circle(36,50,25,blue)+circle(36,50,20,bone)+circle(36,50,16,blue)+circle(36,50,12,bone)+circle(36,50,8,red)
  if(n===1)return wrap('translate(0 -3)',path('M14 74Q19 48 42 45C54 43 37 24 47 20Q53 18 56 25L64 29L55 30Q51 32 54 46Q61 72 25 66L14 79Z',jade)+path('M15 74Q24 51 46 49Q40 66 15 74',blue)+line('M35 67V81M45 65V80M25 81H53',jade,3)+circle(50,19,4,red)+circle(52,25,1.8,bone))
  // Uniform two- or three-column grids. The three of each suit is diagonal.
  const rows=[[],[],[1,1],[1,1,1],[2,2],[2,1,2],[2,2,2],[3,2,2],[2,2,2,2],[3,3,3]][n]
  const color=bam?jade:blue
  return rows.map((width,row)=>Array.from({length:width},(_,col)=>{
   const x=n===3?18+row*18:36+(col-(width-1)/2)*(width===3?19:25)
   const y=50+(row-(rows.length-1)/2)*(rows.length===4?19:rows.length===2?32:25)
   const c=(n===3&&row===1||n===5&&row===1||n===7&&row===0||n===9&&row===1)?red:color
   if(bam){
    const k=n===8?.75:n<=4?1.18:.94
    return wrap('translate('+x+' '+y+') scale('+k+')',line('M0 -8V8',c,6.5)+line('M-4 -8H4M-4 8H4M-4 0H4',c,3.2))
   }
   const radius=n===2?13:n<=4?10.6:n===8?8:n===9||width===3?7.9:9.2
   return circle(x,y,radius,c)+circle(x,y,radius*.48,bone)
  }).join('')).join('')
 }
 function bonus(i){
  const c=[red,blue,gold,jade,red,gold,red,blue][i]
  const sprig=line('M18 86Q30 75 34 42M28 72L55 50',jade)+path('M26 78Q3 69 8 48Q25 62 26 78M29 76Q45 63 63 65Q53 80 29 76',jade)
  const bloom=(x,y,s,n)=>wrap('translate('+x+' '+y+') scale('+s+')',petals(n,
   '<ellipse cy="-10" rx="'+(n>8?3:6)+'" ry="10" fill="'+c+'"/>')+circle(0,0,7,bone)+circle(0,0,5,gold))
  const design=[
   sprig+bloom(31,41,.9,5)+bloom(55,52,.55,5),
   sprig+bloom(31,42,1,4)+bloom(54,55,.52,4),
   sprig+bloom(35,43,1.12,12),
   line('M23 87L30 55L34 22M22 73L29 75M26 54L34 55M29 35L36 36',jade,4)+
    path('M32 36Q46 12 65 28Q44 25 32 36M30 53Q42 32 63 39Q44 41 30 53M28 60Q5 47 10 28Q13 43 28 60M27 63Q57 48 58 81Q44 61 27 63',jade),
   sprig+bloom(33,40,.8,6)+circle(54,50,7,red),
   wrap('translate(36 56)',petals(12,line('M0 -22V-28',red,3))+circle(0,0,18,gold)),
   path('M35 78L10 64L17 59L6 44L24 49L20 35L31 42L37 21L44 41L54 34L49 51L66 44L55 60L62 64Z',red)+line('M35 85L38 46',gold),
   wrap('translate(36 56)',petals(6,line('M0 0V-30M-7 -23L0 -15L7 -23',blue,3.8)))
  ][i]
  return wrap('translate(6 -7) scale(.83)',design)+index((i<4?'F':'S')+(i%4+1),92,18,c)
 }
 const faces=Array.from({length:43},(_,t)=>{
  const n=t%9+1
  const art=t===42?path('M0 0H72V100H0Z','#256381')+line('M6 7H66V93H6Z','#7fa5b8',1.8):
   t>=34?bonus(t-34):t>=27?honors(t-27):t<9?index(n,42,45,ink)+glyph('萬',86,44,red):suit(n,t<18)
  return '<svg aria-hidden="true" viewBox="0 0 72 100" focusable="false">'+art+'</svg>'
 })
 return tile=>faces[tile??42]
})();
