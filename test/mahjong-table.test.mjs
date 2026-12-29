import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {startMJ,actMJ,viewMJ} from '../mahjong.mjs'

function table(){
 const r={number:0,players:Array.from({length:4},(_,seat)=>({seat,name:'P'+seat,stack:0}))}
 startMJ(r)
 return r
}
function client(r){
 const files=['tiles.js','mahjong-ui.js'].map(f=>readFileSync(f,'utf8')).join('\n;\n')
 return runInNewContext(files+';({mjPositions,mjStacks,mjSide,mjFace,mjName})',{r})
}
test('the four walls track every remaining tile without revealing faces',()=>{
 const {mjStacks}=client({})
 for(let left=0;left<=144;left++){
  const rows=[0,1,2,3].map(w=>mjStacks(left,w))
  assert.ok(rows.every(a=>a.length<=18))
  const levels=rows.flat()
  assert.equal(levels.reduce((a,b)=>a+b,0),left)
  assert.equal(levels.filter(x=>x===1).length,left%2)
  assert.ok(levels.every(x=>x===1||x===2))
 }
})
test('all seats face their own rack, see three concealed racks and can inspect exposed tiles',()=>{
 const room=table()
 for(let me=0;me<4;me++){
  const r={me,hand:viewMJ(room,me)}
  const {mjPositions,mjSide}=client(r)
  const sides=mjPositions(me)
  assert.equal(sides.map(p=>p.side).join(','),'near,right,far,left')
  sides.forEach((p,i)=>{
   assert.equal(p.seat,(me+i)%4)
   const html=mjSide(p)
   assert.equal(html.includes('class="mj-upright"'),i!==0)
   assert.ok(html.includes('class="mj-wall"'))
   assert.ok(html.includes('data-do="mjinspect:'+p.seat+'"'))
  })
 }
})
test('private kong faces stay off the wire and out of public logs until the winner reveals',()=>{
 const r=table(),p=r.hand.seats[0]
 p.tiles=[30,30,30,30,10,11,12,13,14,15,16,17,18,19]
 actMJ(r,0,'kong',30)
 p.melds.push({concealed:false,tiles:[4,5,6]})
 r.hand.log.push('P0 · concealed kong · North')
 assert.deepEqual(viewMJ(r,0).seats[0].melds[0].tiles,[30,30,30,30])
 for(const viewer of [1,2,3]){
  const snapshot=viewMJ(r,viewer)
  assert.deepEqual(snapshot.seats[0].melds[0].tiles,[null,null,null,null])
  assert.deepEqual(snapshot.seats[0].melds[1].tiles,[4,5,6])
  assert.ok(snapshot.seats[0].tiles.every(t=>t===null))
  assert.ok(!snapshot.log.some(line=>line.includes('kong · North')))
  assert.ok(!('wall' in snapshot))
 }
 r.hand.result={winner:0}
 assert.deepEqual(viewMJ(r,1).seats[0].melds[0].tiles,[30,30,30,30])
 assert.ok(viewMJ(r,1).seats[2].tiles.every(t=>t===null))
})
test('tile faces have distinct artwork and accessible names',()=>{
 const {mjFace,mjName}=client({})
 const values=[null,...Array.from({length:42},(_,i)=>i)]
 assert.equal(new Set(values.map(mjFace)).size,43)
 assert.equal(new Set(values.map(mjName)).size,43)
 for(const t of values)assert.doesNotMatch(mjFace(t),/undefined|NaN/)
})
test('Wan ranks pair each Chinese inscription with its correct corner number',()=>{
 const {mjFace,mjName}=client({})
 const shapes=new Set()
 Array.from('一二三四伍六七八九').forEach((rank,i)=>{
  const face=mjFace(i)
  assert.ok(face.includes('data-wan="'+rank+'万"'))
  assert.equal(face.match(/<text class="mj-corner"[^>]*>(\d+)<\/text>/)?.[1],String(i+1))
  assert.equal(mjName(i),(i+1)+' of characters')
  shapes.add(face.match(/<path d="([^"]+)"/)[1])
 })
 assert.equal(shapes.size,9)
 assert.doesNotMatch(mjFace(null),/mj-corner|data-wan/)
})
