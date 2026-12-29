import test from 'node:test'
import assert from 'node:assert/strict'
import {startMJ,actMJ,legalMJ,viewMJ,autoMJ} from '../mahjong.mjs'
function room(bot=false){
 const r={number:0,players:Array.from({length:4},(_,seat)=>({seat,bot,name:'Seat '+seat,stack:0}))}
 startMJ(r)
 return r
}
const full=Array.from({length:144},(_,i)=>i<136?Math.floor(i/4):i-102)
function checkWall(h){
 const all=h.wall.concat(...Object.values(h.seats).map(p=>[...p.tiles,...p.flowers,...p.river,...p.melds.flatMap(m=>m.tiles)]))
 assert.deepEqual(all.sort((a,b)=>a-b),full)
}
test('Mahjong deals every tile once, hides draws and requires all four players',()=>{
 const r=room(),h=r.hand
 checkWall(h)
 assert.equal(h.seats[0].tiles.length,14)
 for(let s=1;s<4;s++){
  const v=viewMJ(r,s)
  assert.equal(v.seats[s].tiles.length,13)
  assert.ok(v.seats[s].tiles.every(t=>t<34))
  assert.equal(v.drawn,null)
  assert.ok(v.seats[0].tiles.every(t=>t===null))
  assert.ok(!('wall' in v))
  assert.throws(()=>actMJ(r,s,'discard',0))
 }
 for(const i of [-1,14,1.5,'0',null])assert.throws(()=>actMJ(r,0,'discard',i))
 assert.throws(()=>startMJ(r))
 r.hand=null;r.players[1].away=true
 assert.throws(()=>startMJ(r))
})
test('practice players complete repeated hands, conserve all tiles and settle without creating points',()=>{
 const r=room(true)
 for(let i=0;i<35;i++){
  let moves=0
  while(r.hand.phase!=='complete'){
   assert.ok(++moves<180)
   autoMJ(r)
   checkWall(r.hand)
  }
  assert.equal(r.players.reduce((a,p)=>a+p.stack,0),0)
  startMJ(r)
 }
})
// Focused fixture for calls. The discarder is East, the next player South.
function setup(){
 const r=room(),h=r.hand
 h.calls=1;h.wall=[18,21,22,25];h.drawn=2
 for(const p of Object.values(h.seats)){p.tiles=[];p.flowers=[]}
 h.seats[0].tiles=[2]
 return r
}
const wait=[0,0,1,1,2,3,3,4,4,5,5,6,6]
test('pung outranks chow regardless of submission order and the tile leaves the river',()=>{
 const r=setup(),p=r.hand.seats
 p[1].tiles=[0,1,3,4];p[2].tiles=[2,2,8]
 actMJ(r,0,'discard',0)
 assert.equal(legalMJ(r,1).claims.length,3)
 assert.equal(legalMJ(r,2).claims[0].type,'pung')
 assert.ok(!('pending' in viewMJ(r,0)))
 actMJ(r,1,'claim',0)
 assert.throws(()=>actMJ(r,1,'claim',0))
 actMJ(r,2,'claim',0)
 assert.equal(r.hand.actor,2)
 assert.deepEqual(p[0].river,[])
 assert.deepEqual(p[2].tiles,[8])
 assert.deepEqual(p[2].melds[0].tiles,[2,2,2])
 assert.equal(r.hand.drawn,null)
})
test('closest win overrides a competing win, and the discarder pays double',()=>{
 const r=setup(),p=r.hand.seats
 p[1].tiles=wait.slice();p[3].tiles=wait.slice()
 actMJ(r,0,'discard',0)
 actMJ(r,3,'claim',0)
 actMJ(r,1,'claim',0)
 const result=r.hand.result
 assert.equal(result.winner,1)
 assert.equal(result.delta[0],2*result.delta[2])
 assert.equal(result.delta[1],4*result.score.base)
 assert.equal(r.mjRotation,1)
 startMJ(r)
 assert.equal(r.hand.dealer,1)
})
test('discard kong, flower replacement, added kong robbery, and concealed kong',()=>{
 const r=setup(),h=r.hand
 h.seats[1].tiles=[2,2,2];h.wall.push(34)
 actMJ(r,0,'discard',0)
 actMJ(r,1,'claim',0)
 assert.deepEqual(h.seats[1].melds[0].tiles,[2,2,2,2])
 assert.deepEqual(h.seats[1].flowers,[34])
 assert.equal(h.drawn,25)
 assert.ok(h.replacement)
 const a=setup()
 a.hand.seats[0].melds=[{tiles:[2,2,2],concealed:false}]
 a.hand.seats[1].tiles=[0,1,3,4,5,6,7,8,9,10,11,31,31]
 actMJ(a,0,'kong',2)
 assert.ok(a.hand.pending.rob)
 actMJ(a,1,'claim',0)
 assert.equal(a.hand.result.winner,1)
 assert.equal(a.hand.seats[0].melds[0].tiles.length,3)
 const b=setup()
 b.hand.seats[0].tiles=[0,0,0,0,1]
 actMJ(b,0,'kong',0)
 assert.ok(b.hand.seats[0].melds[0].concealed)
 assert.equal(b.hand.drawn,25)
})
test('last discard can only win, draws repeat East, North ends on rotation and resets table balances',()=>{
 const r=setup()
 r.hand.wall=[];r.hand.seats[1].tiles=[0,1]
 actMJ(r,0,'discard',0)
 assert.equal(r.hand.result.winner,null)
 assert.deepEqual(r.hand.result.delta,[0,0,0,0])
 r.mjRotation=15
 startMJ(r)
 assert.equal(r.hand.dealer,3);assert.equal(r.hand.round,3)
 r.hand.seats[3].tiles=[...wait,2]
 actMJ(r,3,'win')
 assert.equal(r.hand.result.delta[3],6*r.hand.result.score.base)
 assert.equal(r.mjRotation,15)
 startMJ(r)
 r.hand.actor=0;r.hand.seats[0].tiles=[...wait,2]
 actMJ(r,0,'win')
 assert.equal(r.hand.result.over,true)
 r.balances={away:{stack:91}}
 startMJ(r)
 assert.equal(r.balances.away.stack,0)
 assert.equal(r.hand.round,0)
 assert.ok(r.players.every(p=>!p.stack))
})

test('flower-free deals contain exactly 136 regular tiles and no replacements for flowers',()=>{
 const r=room(true)
 r.hand=null
 r.settings={flowers:false}
 for(let i=0;i<8;i++){
  startMJ(r)
  const h=r.hand
  assert.equal(h.wall.length,83)
  const all=h.wall.concat(...Object.values(h.seats).map(p=>p.tiles))
  assert.deepEqual(all.sort((a,b)=>a-b),full.slice(0,136))
  while(h.phase!=='complete')autoMJ(r)
  assert.ok(Object.values(h.seats).every(p=>p.flowers.length===0))
  assert.ok(!h.result.score?.patterns.some(pattern=>/flower|season/i.test(pattern)))
 }
})
