import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync('rack.js','utf8')
function fixture(values){
 const listeners={}
 let rack,focus,capture
 const send=(kind,event)=>listeners[kind]({button:0,pointerId:3,isPrimary:true,preventDefault(){},...event})
 const register=(kind,fn)=>{listeners[kind]=fn}
 const document={
  addEventListener:register,
  documentElement:{
   setPointerCapture(id){capture=id},
   hasPointerCapture(id){return id===capture},
   releasePointerCapture(){capture=null}
  },
  querySelectorAll:sel=>sel==='[data-rack]'?[rack]:rack.children.filter(n=>n.selected),
  createElement:()=>({setAttribute(){}}),body:{append(){}}
 }
 const api=runInNewContext(source+';rackOrder',{document,window:{addEventListener:register}})
 const current=(next=values,key='hand')=>Array.from(api.indices(key,next))
 const style=()=>({setProperty(name,value){this[name]=value},removeProperty(name){delete this[name]}})
 const classes=()=>({add(){},remove(){}})
 const render=()=>{
  if(rack)rack.isConnected=false
  rack={dataset:{rack:'hand'},style:style(),classList:classes(),isConnected:true,
   insertBefore(item,ref){
    this.children.splice(this.children.indexOf(item),1)
    this.children.splice(ref?this.children.indexOf(ref):this.children.length,0,item)
   }}
  rack.children=current().map((i,pos)=>({
   dataset:{index:String(i)},parentElement:rack,hasAttribute:()=>true,closest(){return this},
   offsetTop:Math.floor(pos/3)*60,offsetLeft:(pos%3)*20,offsetWidth:40,offsetHeight:55,
   style:style(),classList:classes(),getAttribute:()=>values[i],focus(){focus=this}
  }))
 }
 render()
 return {api,current,send,render,at:i=>rack.children[i],order:()=>rack.children.map(node=>Number(node.dataset.index)),
  focus:()=>focus,slot:()=>rack.style['--slot-x'],capture:()=>capture}
}

test('drag over overlapping, wrapped cards snaps to the second row and suppresses the selection click',()=>{
 const t=fixture(['Aa','Ab','Ac','Ad','Ae'])
 const first=t.at(0)
 t.send('pointerdown',{target:first,clientX:15,clientY:0})
 t.send('pointermove',{clientX:230,clientY:61})
 assert.equal(t.slot(),'20px')
 assert.equal(t.capture(),3)
 assert.deepEqual(t.order(),[0,1,2,3,4])
 t.send('pointerup',{clientX:230,clientY:61})
 assert.equal(t.capture(),null)
 assert.deepEqual(t.current(),[1,2,3,4,0])
 assert.deepEqual(t.order(),t.current())
 let blocked=0
 const click=()=>t.send('click',{detail:1,stopImmediatePropagation(){blocked++}})
 click()
 assert.equal(blocked,1)
 t.send('pointerdown',{target:first,clientX:0,clientY:0,pointerType:'touch'})
 t.send('pointermove',{clientX:6,clientY:2,pointerType:'touch'})
 t.send('pointerup',{clientX:6,clientY:2,pointerType:'touch'})
 click()
 assert.equal(blocked,1)
 assert.deepEqual(t.current(),[1,2,3,4,0])
})
test('touch sorting tolerates a network re-render and cancels on Escape or interrupted gestures',()=>{
 const t=fixture([9,8,7,6])
 const begin=()=>{
  t.send('pointerdown',{target:t.at(0),clientX:0,clientY:0,pointerType:'touch'})
  t.send('pointermove',{clientX:35,clientY:0,pointerType:'touch'})
 }
 begin();t.send('pointercancel')
 assert.equal(t.capture(),null)
 assert.deepEqual(t.order(),[0,1,2,3])
 begin();t.send('keydown',{key:'Escape'})
 assert.deepEqual(t.order(),[0,1,2,3])
 begin();t.render()
 t.send('pointerup',{clientX:35,clientY:0,pointerType:'touch'})
 assert.deepEqual(t.order(),[1,2,0,3])
 assert.deepEqual(t.current(),t.order())
})
test('keyboard retains focus, server indices and duplicate identity through a discard and draw',()=>{
 const t=fixture([0,0,1,2])
 const first=t.at(0)
 t.send('keydown',{target:first,key:'End',altKey:true})
 assert.equal(t.focus(),first)
 assert.deepEqual(t.current(),[1,2,3,0])
 t.send('keydown',{target:first,key:'ArrowLeft',altKey:true})
 assert.deepEqual(t.order(),[1,2,0,3])
 t.at(0).selected=true
 // Server removed the second zero and added a tile.
 assert.deepEqual(t.current([0,1,2,8]),[1,0,2,3])
 t.api.reset('hand')
 assert.deepEqual(t.current([0,1,2,8]),[0,1,2,3])
})
test('three reserve cards append to a manually grouped Landlord hand and a new deal resets order',()=>{
 const t=fixture(['Yj','Yj','Kh','3s'])
 t.send('keydown',{target:t.at(3),key:'Home',altKey:true})
 assert.deepEqual(t.current(['Yj','Yj','Ac','Kh','9h','6s','3s']),[6,0,1,3,2,4,5])
 assert.deepEqual(t.current(['Yj','Yj','Kh','3s'],'new'),[0,1,2,3])
})
