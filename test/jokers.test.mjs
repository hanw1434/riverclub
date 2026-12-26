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
