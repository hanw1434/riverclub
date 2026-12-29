import test from 'node:test'
import assert from 'node:assert/strict'
import {scoreMJ} from '../mahjong-score.mjs'

const chow = t => [t,t+1,t+2]
const pung = t => [t,t,t]
const kong = t => ({tiles:[t,t,t,t]})
const flat = [...chow(0), ...chow(4), ...chow(9), ...chow(18), 31,31]
const hand = (tiles, extras = {}) => scoreMJ({tiles, ...extras})
const limit = (tiles, name, extras) => assert.deepEqual(hand(tiles, extras),
  {fan:10, patterns:[name+' +10'], base:128})

test('Mahjong scoring requires a complete legal shape even with enough bonuses',()=>{
  const invalid = [
    flat.slice(1), flat.concat(0), [...flat.slice(0,-1),30],
    [7,8,9,...flat.slice(3)], [27,28,29,...flat.slice(3)],
    [34,34,...flat.slice(2)], [...pung(8),8,8,...flat.slice(5)],
    [0,0,0,0,9,9,15,15,21,21,31,31,33,33]
  ]
  for (const tiles of invalid) assert.equal(hand(tiles,{heaven:true}),null)
  assert.equal(hand(flat,{flowers:[34,34]}),null)
  assert.equal(hand(flat,{flowers:[33]}),null)
  for (const tiles of [[0,0],[1,2,2],[8,9,10],[30,31,32],[0,1,2,3],[31,31,31]]) {
    assert.equal(hand(flat.slice(3),{melds:[{tiles}]}),null)
  }
})

test('Mahjong scoring preserves input order and picks the best legal decomposition',()=>{
  const tiles = [1,0,2,1,0,2,1,0,2, ...pung(11), 15,15]
  const before = [...tiles]
  const r = hand(tiles)
  assert.equal(r.fan,5)
  assert.ok(r.patterns.includes('All pungs +3'))
  assert.deepEqual(tiles,before)
  const pairs = [0,0,1,1,2,2,9,9,10,10,11,11,31,31]
  assert.equal(hand(pairs).fan,5)
  assert.ok(hand(pairs).patterns.includes('Seven pairs +3'))
})

test('Mahjong fan count, minimum and payments include bonuses',()=>{
  const opts = {flowers:[35]}
  assert.deepEqual(hand(flat,opts),{fan:2, patterns:['All chows +1','Concealed +1'],base:0})
  assert.equal(hand(flat).base,8)
  assert.equal(hand(flat,{self:true}).base,16)
  assert.equal(hand(flat,{self:true,last:true}).base,24)
  assert.equal(hand(flat,{self:true,last:true,replacement:true}).base,32)
  assert.equal(hand(flat,{flowers:[34,35,36,37,38,39,40,41]}).base,128)
  assert.equal(hand(flat,{flowers:[34,35,36,37,38,39,40,41],self:true}).base,128)
  assert.equal(hand(flat,{flowers:[34,35,36,37,38,39,40,41],self:true}).fan,11)
  assert.equal(hand(flat,{rob:true,last:true}).fan,5)
})

test('Mahjong seat bonuses use zero-based winds, sets replace seat bonuses',()=>{
  const tiles = [...pung(29), ...pung(32), ...chow(9), ...chow(18), 0,0]
  const opts={wind:2,round:2}
  assert.equal(hand(tiles,{...opts,flowers:[36,40]}).fan,6)
  assert.equal(hand(tiles,{...opts,flowers:[34,38]}).fan,4)
  assert.equal(hand(tiles,{...opts,flowers:[34,35,36,37,40]}).base,48)
  assert.equal(hand(tiles,{...opts,flowers:[34,35,36,37,40],self:true}).base,64)
  assert.equal(hand(tiles,{...opts,flowers:[34,35,36,37,40],self:true,replacement:true}).base,96)
})

test('Mahjong melds affect suit, concealment and dragon replacement bonuses',()=>{
  const tiles = [...chow(0),...chow(4),33,33]
  const melds = [kong(31),{tiles:pung(32)}]
  assert.deepEqual(hand(tiles,{melds}),{fan:9,base:96,patterns:['Half flush +3','Little three dragons +5','No flowers or seasons +1']})
  assert.deepEqual(hand([0,0,...chow(10)],{melds:[...melds,kong(33)]}).patterns,
    ['Big three dragons +8','No flowers or seasons +1'])
  const draw = [...chow(9),...chow(18),...chow(20),0,0]
  assert.equal(hand(draw,{melds:[kong(4)]}).fan,1)
  assert.equal(hand(draw,{melds:[{...kong(4),concealed:true}]}).fan,2)
  assert.equal(hand(draw,{melds:[{tiles:[2,0,1]}]}).fan,2)
  assert.equal(hand([...chow(0),...chow(1),...chow(4),...chow(6),3,3]).fan,10)
})

test('Mahjong limit patterns require their exact shapes and displace ordinary bonuses',()=>{
  const thirteen = [0,8,9,17,18,26,27,28,29,30,31,32,33]
  for (const t of thirteen) limit([...thirteen,t],'Thirteen orphans')
  assert.equal(hand([...thirteen,1]),null)
  for (const suit of [0,9,18]) for(let i=0;i<9;i++)
    limit([0,0,0,1,2,3,4,5,6,7,8,8,8,i].map(t=>suit+t),'Nine gates')
  limit([...pung(27),...pung(28),...pung(29),...chow(0),30,30],'Little four winds')
  limit([...pung(27),...pung(28),...pung(29),...pung(30),0,0],'Big four winds')
  limit([...pung(27),...pung(28),...pung(31),...pung(33),30,30],'All honors')
  limit([...pung(0),...pung(8),...pung(9),...pung(17),18,18],'All terminals')
  limit([3,3],'Four kongs',{melds:[kong(0),kong(5),kong(11),kong(19)]})
  limit(flat,'Heavenly hand',{heaven:true,self:true})
  limit(flat,'Earthly hand',{earth:true})
})

test('removing bonus tiles also removes the no-flowers fan from the minimum',()=>{
 const on=scoreMJ({tiles:flat})
 const off=scoreMJ({tiles:flat,withFlowers:false})
 assert.equal(on.fan,3)
 assert.equal(on.base,8)
 assert.equal(off.fan,2)
 assert.equal(off.base,0)
 assert.equal(scoreMJ({tiles:flat,withFlowers:false,flowers:[34]}),null)
})
