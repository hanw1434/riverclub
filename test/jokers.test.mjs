import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync('client.js','utf8')
const render=source.slice(source.indexOf('const jokerCap='),source.indexOf('function results('))
const cards=runInNewContext(render+';cards',{selected:[0]})
test('Landlord renders different high and low J jokers in the rack, reserve and played cards',()=>{
 for(const [cls,action] of [['rack','pick'],['mini',''],['spread','']]){
  const html=cards(['Yj','Xj','Yj','Xj'],cls,action)
  assert.equal(html.match(/class="joker-rank">J</g).length,4)
  for(const [style,name] of [['colorful','Colorful'],['black','Black']]){
   assert.equal(html.split('joker '+style).length,3)
   assert.equal(html.split('aria-label="'+name+' joker').length,3)
  }
  if(action)assert.match(html,/data-do="pick:0".*joker colorful selected/)
 }
 assert.ok(cards(['Jh']).includes('J<i>♥</i>'))
 assert.doesNotMatch(cards([null,null]),/joker|cap/)
})
test('both Landlord table sizes include simplified Chinese in the game list',()=>{
 for(const n of [3,4])assert.ok(source.includes('Fight the Landlord (斗地主) · '+n+' players'))
})

import {startLand,actLand,viewLand} from '../landlord.mjs'
for(const size of [3,4])test('Reserve clears on the first play and stays cleared at a fresh lead · '+size,()=>{
 const room={players:Array.from({length:size},(_,seat)=>({seat,name:'Player '+seat,stack:0})),settings:{variant:'land'+size},button:null,number:0}
 const board=()=>runInNewContext(source.slice(source.indexOf('function middle('),source.indexOf('function seat('))+';middle()',{
  r:{hand:viewLand(room,0)},isLand:()=>true,idle:()=>false,nameOf:String,esc:String,cards
 })
 startLand(room)
 assert.match(board(),/Face down/)
 actLand(room,0,'bid',3)
 assert.equal(room.hand.seats[0].cards.length,size===3?20:33)
 assert.match(board(),/cards mini/)
 assert.doesNotMatch(board(),/Face down/)
 actLand(room,0,'play',[0])
 assert.doesNotMatch(board(),/cards mini/)
 assert.match(board(),/cards spread/)
 for(let i=1;i<size;i++)actLand(room,room.hand.actor,'pass')
 assert.match(board(),/New lead/)
 assert.doesNotMatch(board(),/cards mini/)
})

test('the crown follows the landlord, not the first bidder',()=>{
 const r={button:0,me:0,hand:{phase:'bid',seats:{},landlord:null,winners:[]}}
 const seat=runInNewContext(source.slice(source.indexOf('function seat('),source.indexOf('function render('))+';seat',{
  r,isLand:()=>true,esc:String,fmt:String
 })
 const show=n=>seat({seat:n,name:'Player',stack:0},n,4)
 assert.match(show(0),/>1st</)
 assert.doesNotMatch(show(0),/class="crown"/)
 r.hand.landlord=3
 r.hand.phase='play'
 assert.match(show(3),/class="crown" role="img" aria-label="Landlord"/)
 assert.doesNotMatch(show(0),/class="crown"|>1st</)
})

test('the fourth player sees a waiting message, then gets a playable rack on the next deal',()=>{
 const nodes={}
 const $=id=>nodes[id]??={}
 const r={settings:{variant:'land3',capacity:4},players:[0,1,2].map(seat=>({seat,name:'P'+seat,stack:0})),host:0,me:3,number:0}
 const room={...r}
 startLand(room)
 r.players.push({seat:3,name:'P3',stack:0})
 r.hand=viewLand(room,3)
 const renderRoom=runInNewContext(source.slice(source.indexOf('function render('),source.indexOf('function removeButton('))+';render',{
  $,r,document:{title:'Riverclub'},crest:'',esc:String,games:{},icon:String,btn:String,cards,landRack:runInNewContext(render+";landRack",{r,selected:[],rackOrder:{indices:(key,values)=>values.map((_,i)=>i)}}),
  isLand:()=>true,drawGame:()=>false,isParty:()=>false,offline:false,chatBadge(){},middle:()=>'',seat:()=>'',tick(){},
  activeModal:'',nameOf:String,player:n=>r.players[n],ready:()=>4,idle:()=>false
 })
 renderRoom()
 assert.match(nodes.controls.innerHTML,/Joining next deal · Two decks/)
 assert.doesNotMatch(nodes.controls.innerHTML,/cards rack/)
 for(let i=0;i<3;i++)actLand(room,room.hand.actor,'bid',0)
 room.settings.variant='land4'
 startLand(room)
 actLand(room,3,'bid',3)
 r.hand=viewLand(room,3)
 renderRoom()
 assert.match(nodes.controls.innerHTML,/cards rack/)
 assert.equal(nodes.controls.innerHTML.match(/data-do="pick:/g).length,33)
})
