// Original vector tile artwork. Each design is generated once and can be
// repeated in rivers, melds and hands without shared SVG IDs or emoji fonts.
function mjName(tile){
 if(tile==null)return 'Face down'
 if(tile<27)return (1+tile%9)+' of '+['characters','bamboo','dots'][Math.floor(tile/9)]
 if(tile<34)return ['East wind','South wind','West wind','North wind','Red dragon','Green dragon','White dragon'][tile-27]
 return (tile<38?'Flower ':'Season ')+(1+(tile-34)%4)+' · '+['Plum','Orchid','Chrysanthemum','Bamboo','Spring','Summer','Autumn','Winter'][tile-34]
}

const mjFace=(()=>{
 const red='#bf1c2b', jade='#006c48', blue='#154682', ink='#101c2a', gold='#c58821', bone='#fff9e9'
 const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>'
 const line=(d,c,w=3)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" fill="none"/>'
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const wrap=(transform,body)=>'<g transform="'+transform+'">'+body+'</g>'
 const petals=(n,shape)=>Array.from({length:n},(_,i)=>wrap('rotate('+i*360/n+')',shape)).join('')
 // Generous margins keep each symbol distinct even on the discard rows.
 const glyph=(letter,y,size,c)=>'<text class="mj-glyph" text-anchor="middle" x="36" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+letter+'</text>'
 const index=(letter,y,size,c)=>'<text class="mj-index" text-anchor="middle" x="36" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+letter+'</text>'
 // Adapted from figures 1–4 of Babcock's Rules for Mah-Jongg (1923).
 // https://en.wikisource.org/wiki/Babcock%27s_Rules_for_Mah-Jongg/Chapter_1
 // The historical character suit uses 伍 for five and the short form 万.
 // Trace the strokes as shapes so the rank never depends on a CJK font.
 const ranks='一二三四伍六七八九'
 const strokes=[
  'M17 32Q35 31 56 26L64 31Q53 31 23 37Z',
  'M25 21L49 16L55 21L29 25Z M14 40Q35 38 55 33L64 39L20 45Z',
  'M27 13L50 9L55 14L30 18Z M27 25L48 21L53 26L31 30Z M13 41Q35 39 55 34L64 40L19 46Z',
  'M18 22L25 24L27 45L22 44Z M24 24L56 17L63 21L57 42L51 43L55 23L25 28Z M32 26L38 25Q38 34 27 39Q33 32 32 26Z M41 24L47 23L46 32L53 31L53 35Q40 38 41 32Z M25 40L54 36L54 41L25 45Z',
  'M32 10L37 15Q30 28 13 36Q26 23 32 10Z M23 29L29 26L28 47L23 46Z M36 17L56 12L61 17L38 21Z M43 18L49 17L42 41L36 42Z M34 29L54 24L59 27L56 39L50 39L52 30L36 33Z M30 41L60 36L66 41L32 46Z',
  'M36 9Q48 11 46 21L41 22Z M20 26Q36 25 55 20L63 25L24 31Z M32 31L39 34Q32 42 13 46Q27 38 32 31Z M46 31Q62 33 62 44L57 45Z',
  'M14 31L57 17L64 22L20 36Z M31 10L39 12Q37 26 38 35Q39 41 54 38L58 28L62 41Q59 47 38 45Q31 44 31 35Z',
  'M26 23L34 27Q29 39 10 45Q23 34 26 23Z M33 12L41 13Q50 29 68 38L56 42Q46 36 33 12Z',
  'M35 9L42 12Q34 42 11 47Q30 33 35 9Z M19 27L53 17L59 21Q48 34 49 38Q50 42 59 39L62 30L66 42Q63 47 48 46Q35 45 49 24L23 32Z'
 ]
 const wanMark='M8 57Q30 56 56 49L65 55Q45 56 14 63Z M32 57L41 57Q34 80 9 94Q26 76 32 57Z M34 65L48 62L55 66Q52 88 41 96L29 84L40 87Q46 81 46 69L33 71Z'
 const corner=n=>'<text class="mj-corner" x="4" y="24" fill="'+ink+'">'+n+'</text>'
 function wan(n){
  return '<g data-wan="'+ranks[n-1]+'万">'+corner(n)+path(strokes[n-1],ink)+path(wanMark,red)+'</g>'
 }
 function honors(i){
  if(i===6)return line('M15 15H57V85H15Z',blue,5)+line('M21 21H51V79H21Z',blue,2)
  if(i>=4)return glyph(i===4?'中':'發',70,58,i===4?red:jade)
  return corner('ESWN'[i])+glyph('東南西北'[i],79,57,ink)
 }
 // A ringed coin and the peacock mark the two singletons.
 function coin(){
  const petal=path('M-8 -21Q0 -32 8 -21L0 -16Z',bone)
  return wrap('translate(36 50)',circle(0,0,30,blue)+circle(0,0,27,bone)+circle(0,0,25,jade)+
   petals(8,petal)+circle(0,0,15,bone)+circle(0,0,12,red)+
   path('M-4 -4H4V4H-4Z',bone))
 }
 function peacock(){
  const feather=path('M0 0C-3 -13 -15 -40 0 -43C15 -40 3 -13 0 0',jade)+
   circle(0,-32,5,bone)+circle(0,-32,3.6,blue)+line('M0 -24V-10',bone,1.7)
  return wrap('translate(39 56)',[-35,-10,15,40].map((a,i)=>wrap('rotate('+a+') scale(.91 '+[.85,1.16,1.14,.82][i]+')',feather)).join(''))+
   line('M29 74L26 87H18M41 74L40 90H32',red,3)+
   path('M4 54L15 48L15 56Z',red)+path('M10 49Q16 38 24 49Q26 61 39 58L63 50Q58 78 34 79Q16 78 17 56L11 56Z',blue)+
   path('M25 59Q40 67 56 57Q39 83 25 59',bone)+path('M31 63L50 61Q40 73 31 63',jade)+
   circle(17,50,2,bone)+circle(13,40,3,red)
 }
 // A stick has two hollow sections. Rotate the four inner sticks of the eight.
 function bamboo(n){
  if(n===1)return peacock()
  const rod=(x,y,h,c=jade,a=0,w=12)=>wrap('translate('+x+' '+y+') rotate('+a+') scale('+w/12+' '+h/32+')',
   path('M-6 -16H6V16H-6Z',c)+path('M-2 -13H2V-2H-2Z M-2 2H2V13H-2Z',bone))
  const pair=(x,c=jade,w=12)=>rod(x,30,37,c,0,w)+rod(x,70,37,c,0,w)
  if(n===2)return pair(36,jade,17)
  if(n===3)return rod(36,29,38)+rod(16,71,38)+rod(56,71,38)
  if(n===4)return pair(20)+pair(52)
  if(n===5)return pair(12)+rod(36,50,36,red)+pair(60)
  if(n===6)return pair(14)+pair(36)+pair(58)
  if(n===7)return pair(14)+pair(58)+[20,50,80].map(y=>rod(36,y,27,red)).join('')
  if(n===8)return pair(10,jade,10)+pair(62,jade,10)+rod(27,32,31,jade,29,9)+
   rod(45,32,31,jade,-29,9)+rod(27,68,31,jade,-29,9)+rod(45,68,31,jade,29,9)
  return [14,36,58].map(x=>[20,50,80].map(y=>rod(x,y,27,x===36?red:jade)).join('')).join('')
 }
 function dots(n){
  if(n===1)return coin()
  const dot=(x,y,c,r=10)=>circle(x,y,r,c)+circle(x,y,r*.68,bone)+circle(x,y,r*.42,c)
  const row=(y,c,r=10)=>dot(22,y,c,r)+dot(50,y,c,r)
  switch(n){
   case 2:return dot(36,28,jade,17)+dot(36,72,blue,17)
   case 3:return dot(16,24,blue,12)+dot(36,50,red,12)+dot(56,76,jade,12)
   case 4:return dot(20,30,blue,13)+dot(52,30,jade,13)+dot(20,70,jade,13)+dot(52,70,blue,13)
   case 5:return dot(20,23,blue,12)+dot(52,23,jade,12)+dot(36,50,red,12)+dot(20,77,jade,12)+dot(52,77,blue,12)
   case 6:return row(19,jade,11)+row(54,red,11)+row(80,red,11)
   case 7:return dot(14,15,jade,9)+dot(36,28,jade,9)+dot(58,41,jade,9)+row(61,red)+row(84,red)
   case 8:return [15,38,62,85].map(y=>row(y,blue)).join('')
   case 9:return [jade,red,blue].map((c,i)=>[14,36,58].map(x=>dot(x,22+28*i,c,9.8)).join('')).join('')
  }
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
   t>=34?bonus(t-34):t>=27?honors(t-27):t<9?wan(n):t<18?bamboo(n):dots(n)
  return '<svg aria-hidden="true" viewBox="0 0 72 100" focusable="false">'+art+'</svg>'
 })
 return tile=>faces[tile??42]
})();
