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
 const text=(s,x,y,size,c)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+s+'</text>'
 const petals=(n,shape)=>Array.from({length:n},(_,i)=>wrap('rotate('+i*360/n+')',shape)).join('')
 const numeral=[
  'M3 19Q18 18 35 17','M7 10L30 9M3 28L35 26','M6 6L31 5M9 18L28 17M3 31L35 29',
  'M3 6L5 32M4 7L35 5L33 30L5 31M15 7Q16 20 5 24M23 7V19Q23 22 32 20',
  'M5 6L32 5M18 6L12 31M7 17L28 16L26 30M3 32L35 30',
  'M16 3L21 8M3 14L35 12M14 20L5 32M24 20L33 31',
  'M3 18L35 12M16 3V26Q15 35 32 29L34 23',
  'M13 11Q11 24 3 30M21 6Q27 25 35 30',
  'M4 14L27 11L24 27Q23 35 34 30L35 25M15 3Q16 22 4 33'
 ]
 const wan='M3 6L39 5M13 2L14 10M29 1L28 9M8 13L9 25L34 24L35 12ZM9 19L34 18M4 41L3 29L39 28L38 42L33 40M21 13L20 35M11 37L29 34M28 31L31 37'
 const honor=[
  'M3 9L40 7M8 15L9 29L35 28L36 14ZM9 22L35 21M21 2V42M20 28Q14 36 2 40M22 28Q31 35 41 38',
  'M3 8L40 7M22 2L20 14M5 42L4 15L39 14L38 42L33 40M14 18L17 23M28 18L25 23M11 25L32 24M11 32L32 31M21 25V40',
  'M2 5L40 4M5 40L4 15L39 14L38 39L5 40M15 5V19Q15 27 6 30M27 5L26 24Q26 29 37 27',
  'M16 4V41M3 16L16 15M2 35L16 28M27 3V34Q26 41 39 37L41 30M28 20L39 11',
  'M4 12L5 31M4 13L38 11L36 29L5 30M21 1V43',
  'M6 4L18 3Q14 13 2 18M4 9L9 13M23 2Q30 13 41 16M31 3L27 7M38 7L34 11M13 15L30 14M5 21L17 20V26H7L5 32L18 31L15 41L9 40M22 26L26 20L33 19V24L40 23M23 29L36 28Q31 38 20 41M25 31Q30 38 40 40'
 ]
 function honors(i){
  const c=[ink,ink,ink,ink,red,jade,blue][i]
  const mark=i===6?line('M13 29H59V84H13Z',blue,6)+line('M20 36H52V77H20Z',blue,2)+line('M13 43V52M59 60V69M23 84H32M40 29H49',bone,2)
   :wrap('translate(9 29) scale(1.28)',line(honor[i],c,i===5?3.35:4.1))
  return text(['E','S','W','N','R','G','Wh'][i],i===6?21:14,21,i===6?19:22,c)+mark
 }
 // A crane perched on a bamboo stem marks the one of bamboo.
 function crane(){
  return path('M8 82Q18 61 41 56L24 78Z',blue)+path('M17 85L27 61L46 53L28 80Z',jade)+
   line('M40 66L38 82M49 63L48 80M22 85L60 79',jade,3)+
   path('M17 65Q21 49 39 47C48 45 35 38 35 31Q35 16 49 20C62 27 45 38 54 51Q62 74 17 65Z',ink)+
   path('M18 66Q23 44 47 49Q46 62 18 66Z',jade)+line('M25 61L39 53M35 61L41 57',bone,2)+
   path('M53 26L68 32L51 32Z',gold)+circle(45,23,6,red)+circle(49,29,2,bone)
 }
 // Pips and bamboo share a three-by-three lattice.
 const layouts=['','4','17','246','0268','02468','023568','0123568','01235678','012345678']
 function suit(n,bam){
  if(n===1&&bam)return crane()
  if(n===1)return wrap('translate(36 55)',circle(0,0,31,jade)+circle(0,0,27,bone)+
   petals(12,path('M0 -27Q9 -19 0 -12Q-9 -19 0 -27Z',jade))+circle(0,0,14,blue)+circle(0,0,11,bone)+circle(0,0,9,red)+circle(0,0,3,bone))
  const palette=bam?['','','gg','ggg','gbbg','ggrgg','gggggg','rrrgggg','gggggggg','bbbrrrggg']:
   ['','','gb','brg','gbbg','gbrbg','ggrrrr','gggrrrr','bbbbbbbb','gggrrrbbb']
  return [...layouts[n]].map((v,k)=>{
   let x=36+(v%3-1)*(n<=5?18:n===6?14:21),y=56+(Math.floor(v/3)-1)*(n===2?15:22)
   if(n===7&&k<3){x=13+k*22;y=33+k*3}
   if(n===7&&k>=3)x=x<36?22:50
   if(n===8){x=14+(k%4)*15;y=k<4?39:69}
   const c=({g:jade,b:blue,r:red})[palette[n][k]]
   if(bam){
    const rot=n===8?(k%2?-25:25)*(k<4?1:-1):0
    return wrap('translate('+x+' '+y+') rotate('+rot+') scale('+(n<5?1.23:n===8 ? .9 : 1)+')',
     line('M0 -7V7',c,8)+line('M-4 -8H4M-4 0H4M-4 8H4',c,4)+line('M-1 -5V-3M-1 3V5',bone,1.6))
   }
   return wrap('translate('+x+' '+y+') scale('+(n===2?1.5:n<5?1.23:n===8 ? .76 : 1)+')',circle(0,0,9.6,c)+circle(0,0,5.3,bone)+circle(0,0,3.4,c))
  }).join('')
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
  return text((i<4?'F':'S')+(i%4+1),18,20,19,c)+design
 }
 const faces=Array.from({length:43},(_,t)=>{
  const n=t%9+1
  const art=t===42?path('M0 0H72V100H0Z',jade)+line('M7 8H65V92H7ZM36 23L56 50L36 77L16 50Z','#dfcb8a',2)+wrap('translate(36 50)',petals(6,path('M0 0Q-10 -9 0 -15Q10 -9 0 0Z','#dfcb8a'))):
   t>=34?bonus(t-34):t>=27?honors(t-27):
   text(n,13,22,24,t<9?red:t<18?jade:blue)+(t<9?
    wrap('translate(23 6) scale(1.07)',line(numeral[n-1],ink,4.7))+wrap('translate(11 42) scale(1.14)',line(wan,red,3.3)):
    suit(n,t<18))
  return '<svg aria-hidden="true" viewBox="0 0 72 100" focusable="false">'+art+'</svg>'
 })
 return tile=>faces[tile??42]
})();
