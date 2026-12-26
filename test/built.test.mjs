import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {Script} from 'node:vm'
process.env.ROOM_DB=':memory:'
const {serve}=await import('../server.mjs')
async function request(url,payload){
 const req=Readable.from(payload?[Buffer.from(JSON.stringify(payload))]:[])
 req.method=payload?'POST':'GET'
 req.url=url
 req.headers={'content-type':'application/json'}
 let status,body,headers
 await serve(req,{writeHead(s,h){status=s;headers=h;return this},end(data){body=data}})
 return {status,headers,body}
}
test('generated site serves its lobby, Xi Hu artwork and only public assets',async()=>{
 const html=await request('/?table=ABCDEFGH')
 assert.equal(html.status,200)
 assert.ok(html.body.includes('Fight the Landlord'))
 assert.ok(!html.body.includes('function shuffledDeck'))
 new Script(html.body.match(/<script>([\s\S]*)<\/script>/)[1])
 const image=await request('/river.jpg')
 assert.equal(image.headers['content-type'],'image/jpeg')
 assert.equal(image.body[0],255)
 assert.equal((await request('/rooms.sqlite')).status,404)
 assert.equal((await request('/api')).status,405)
})
test('generated server and SQLite adapter support two private seats',async()=>{
 async function api(token,op,data){
  const resp=await request('/api',{op,token,...data})
  assert.equal(resp.status,200,resp.body.toString())
  return JSON.parse(resp.body)
 }
 const a=crypto.randomUUID(),b=crypto.randomUUID()
 const {code,turn}=await api(a,'create',{name:'One',settings:{variant:'nlh',sb:10,bb:20,stack:2000,capacity:2}})
 const peer=await api(b,'join',{code,name:'Two'})
 const first=await api(a,'deal',{code,turn})
 assert.deepEqual(first.hand.seats[peer.me].cards,[null,null])
 const second=await api(b,'state',{code})
 assert.ok(second.hand.seats[peer.me].cards.every(Boolean))
 assert.deepEqual(second.hand.seats[first.me].cards,[null,null])
})


test('one persistent chat panel outside the table renderer, escaped text and stable unread state',()=>{
 const src=readFileSync('client.js','utf8')
 const html=readFileSync('index.html','utf8')
 assert.equal(html.match(/id="tableChat"/g).length,1)
 assert.ok(html.includes('<footer id="controls"></footer>\n  <aside id="tableChat"'))
 const section=src.slice(src.indexOf('const wideChat='),src.indexOf('function adjust('))
 const el=()=>({hidden:false,children:[],classList:{toggle(){}},setAttribute(){},value:'',
   append(item){this.children.push(item)},get childElementCount(){return this.children.length}})
 const nodes={}
 const $=id=>nodes[id]??=el()
 const update=new Script(section+';({updateChat,showChat})').runInNewContext({
  $,get:()=>null,player:()=>({name:'Me'}),r:{me:0},offline:false,esc:x=>x.replaceAll('<','&lt;'),
  document:{createElement:el},matchMedia:()=>({matches:true,addEventListener(){}})
 })
 update.updateChat([])
 assert.equal($('tableChat').hidden,false)
 $('msg').value='unsent draft'
 update.showChat(false)
 const chat=[{name:'<img>',text:'<script>',id:1}]
 update.updateChat(chat)
 update.updateChat(chat)
 assert.equal($('chatCount').textContent,1)
 assert.equal($('messages').childElementCount,1)
 assert.ok(!$('messages').children[0].innerHTML.includes('<script>'))
 assert.ok(!$('messages').children[0].innerHTML.includes('<img>'))
 update.showChat(true)
 assert.equal($('chatCount').hidden,true)
 assert.equal($('msg').value,'unsent draft')
})
