import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handler } from '../service.mjs';

// Run the Worker handler and real room migration with an in-memory D1 adapter.
async function fixture(t, variant = 'pine', capacity = 10) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../drizzle/0000_rooms.sql', import.meta.url), 'utf8'));
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      const bind = (...args) => ({
        bind,
        async first(column) {
          const row = stmt.get(...args);
          return (column ? row?.[column] : row) ?? null;
        },
        async run() { return {success:true, meta:stmt.run(...args)}; }
      });
      return bind();
    }
  };
  const tokens = Array.from({length:12}, () => crypto.randomUUID());
  let code;
  async function post(id, op, extra = {}) {
    const request = new Request('https://example.org/api', {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({op, token:tokens[id], code, ...extra})
    });
    const response = await handler(request, {DB});
    const text = await response.text();
    for (const token of tokens) assert.ok(!text.includes(token), 'Session token leaked');
    const body = JSON.parse(text);
    if (!response.ok) assert.ok(body.error, 'Failure needs an error message');
    else assert.ok(!body.error, 'Unexpected error on success');
    return {ok:response.ok, body};
  }
  async function ok(...args) {
    const result = await post(...args);
    assert.ok(result.ok, args[1] + ': ' + result.body.error);
    return result.body;
  }
  const host = await ok(0, 'create', {name:'Ada', settings:{
    variant, sb:10, bb:20, ante:100, bounty:false, straddle:variant !== 'bomb', stack:2000, capacity
  }});
  code = host.code;
  assert.ok(code);
  assert.equal(host.me, host.host);
  return {post, ok, host};
}

test('two sessions play Pineapple with private cards, public discards and turn enforcement', async t => {
  const {post, ok, host} = await fixture(t);
  const guest = await ok(1, 'join', {name:'Ben'});
  assert.notEqual(host.me, guest.me);
  assert.equal((await post(1, 'deal', {turn:guest.turn})).ok, false);
  let state = await ok(0, 'deal', {turn:guest.turn});
  const other = await ok(1, 'state');
  for (const [self, peer] of [[state,other], [other,state]]) {
    assert.equal(self.hand.phase, 'preflop');
    assert.ok(!('deck' in self.hand));
    assert.equal(self.hand.seats[self.me].cards.length, 3);
    assert.ok(self.hand.seats[self.me].cards.every(Boolean));
    assert.deepEqual(self.hand.seats[peer.me].cards, [null,null,null]);
  }
  const ids = new Map([[host.me,0],[guest.me,1]]);
  const discards = [];
  const streets = new Set();
  while (state.hand.phase !== 'complete') {
    const seat = state.hand.actor;
    const id = ids.get(seat);
    const {legal,turn,hand} = await ok(id, 'state');
    const action = legal.discard ? 'discard' : legal.call ? 'call' : 'check';
    const payload = {turn,action,amount:0};
    if (legal.discard) {
      assert.equal(hand.boards[0].length, 5);
      discards.push(seat);
    }
    if (!streets.size) {
      assert.equal((await post(1 - id, 'act', payload)).ok, false);
      assert.equal((await post(11, 'act', payload)).ok, false);
    }
    streets.add(hand.phase);
    state = await ok(id, 'act', payload);
    assert.notEqual(state.turn, turn);
    assert.equal((await post(id, 'act', payload)).ok, false);
    if (legal.discard) {
      const peer = await ok(1 - id, 'state');
      assert.equal(peer.hand.seats[seat].discard, hand.seats[seat].cards[0]);
      assert.deepEqual(peer.hand.seats[seat].cards, [null,null]);
    }
  }
  assert.deepEqual([...streets], ['preflop','flop','turn','discard','river']);
  assert.deepEqual(discards, [state.hand.sb,state.hand.bb]);
  assert.equal(state.players.reduce((sum,p) => sum+p.stack, 0), 4000);
  assert.ok(state.hand.winners.length);
  assert.deepEqual((await ok(1, 'state')).hand.winners, (await ok(0, 'state')).hand.winners);
});

test('concurrent joins respect capacity and duplicate moves commit once', async t => {
  const {post, ok, host} = await fixture(t, 'nlh', 2);
  const joins = await Promise.all([1,2].map(id => post(id, 'join', {name:'Guest'+id})));
  assert.equal(joins.filter(r => r.ok).length, 1);
  const guestId = joins[0].ok ? 1 : 2;
  const lobby = await ok(0, 'state');
  assert.equal(lobby.players.length, 2);
  const {hand,turn} = await ok(0, 'deal', {turn:lobby.turn});
  const actorId = hand.actor === host.me ? 0 : guestId;
  const attempts = await Promise.all([0,1].map(() => post(actorId,'act',{turn,action:'call'})));
  assert.equal(attempts.filter(r => r.ok).length, 1);
  assert.equal((await ok(guestId, 'state')).hand.pot, 40);
});

test('ten independent clients can play a full double-board bomb pot', async t => {
  const {ok, host} = await fixture(t, 'bomb');
  const ids = new Map([[host.me,0]]);
  await Promise.all(Array.from({length:9}, async (_,i) => ids.set((await ok(i+1,'join',{name:'Guest'+i})).me, i+1)));
  assert.equal(ids.size, 10);
  let state = await ok(0, 'deal', {turn:(await ok(0,'state')).turn});
  assert.equal(state.hand.pot, 1000);
  assert.deepEqual(state.hand.boards.map(b => b.length), [3,3]);
  for (let i = 0; i < 30; i++) {
    state = await ok(ids.get(state.hand.actor), 'act', {turn:state.turn, action:'check'});
  }
  assert.equal(state.hand.phase, 'complete');
  assert.deepEqual(state.hand.boards.map(b => b.length), [5,5]);
  assert.equal(state.players.reduce((sum,p) => sum+p.stack, 0), 20000);
});

test('late joins wait for the next deal, reconnecting preserves seats and hosts transfer on departure', async t => {
  const {post, ok, host} = await fixture(t, 'plo');
  const guest = await ok(1, 'join', {name:'Ben'});
  const first = await ok(0, 'deal', {turn:guest.turn});
  const late = await ok(2, 'join', {name:'Cy'});
  assert.equal(late.hand.seats[late.me], undefined);
  assert.equal((await ok(2, 'join', {name:'Cy'})).me, late.me);
  assert.equal((await post(0, 'leave')).ok, false);
  await ok(0, 'act', {turn:first.turn,action:'fold'});
  const result = await ok(1,'state');
  assert.deepEqual(result.hand.seats[host.me].cards, [null,null,null,null]);
  await ok(0, 'leave');
  const next = await ok(1, 'deal', {turn:result.turn});
  assert.equal(next.host, guest.me);
  assert.equal(next.hand.seats[late.me].cards.length, 4);
});

for(const size of [3,4])test('Landlord HTTP sessions · '+size+' players, auction, play and next opener',async t=>{
 const {ok,host,post}=await fixture(t,'land'+size)
 for(let i=1;i<size;i++)await ok(i,'join',{name:'Seat'+i})
 if(size===4)assert.equal((await post(size,'join',{name:'Extra'})).ok,false)
 let r=await ok(0,'deal',{turn:host.turn})
 const opener=r.hand.actor
 assert.equal(r.hand.kitty.every(c=>c===null),true)
 r=await ok(opener,'act',{turn:r.turn,action:'bid',amount:3})
 assert.equal(r.hand.kitty.length,size===3?3:8)
 assert.equal(r.hand.seats[opener].cards.length,size===3?20:33)
 for(let i=0;r.hand.phase!=='complete'&&i<500;i++){
  const id=r.hand.actor
  const {legal:l,hand,turn}=await ok(id,'state')
  assert.ok(hand.seats[(id+1)%size].cards.every(c=>c===null))
  r=await ok(id,'act',{turn,action:l.hint.length?'play':'pass',amount:l.hint})
 }
 assert.equal(r.hand.phase,'complete')
 assert.equal(r.players.reduce((s,p)=>s+p.stack,0),0)
 const debt=r.players.find(p=>p.stack<0)
 assert.ok(debt)
 await ok(debt.seat,'leave')
 const back=await ok(debt.seat,'join',{name:'Returned'})
 assert.equal(back.players.find(p=>p.seat===back.me).stack,debt.stack)
 assert.equal(back.players.reduce((sum,p)=>sum+p.stack,0),0)
 assert.equal((await ok(back.host,'deal',{turn:r.turn})).hand.actor,size-1)
})
test('host recovery, chat, timeout, auto-fold and seat replacement',async t=>{
 const {ok,host,post}=await fixture(t,'nlh')
 await ok(1,'join',{name:'Ben'})
 assert.equal((await post(1,'claim')).ok,false)
 await ok(1,'chat',{text:'table ready'})
 assert.equal((await ok(0,'state')).chat[0].text,'table ready')
 const first=await ok(0,'deal',{turn:host.turn})
 const now=Date.now
 t.after(()=>{Date.now=now})
 Date.now=()=>first.now+91000
 const end=await ok(1,'state')
 assert.equal(end.hand.phase,'complete')
 assert.equal(end.players.find(p=>p.seat===first.hand.actor).away,true)
 const newHost=await ok(1,'claim')
 assert.equal(newHost.host,1)
 await ok(1,'remove',{seat:0,memberId:newHost.players.find(p=>p.seat===0).memberId})
 assert.equal((await post(0,'state')).ok,false)
 const newbie=await ok(2,'join',{name:'Guest'})
 assert.equal(newbie.hand,null)
 assert.equal(newbie.me,0)
})


test('four-digit room codes keep leading zeros and retry occupied numbers without overwriting',async t=>{
 const values=[0,0,0x80000000]
 const tokens=[crypto.randomUUID(),crypto.randomUUID()]
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const DB={prepare:sql=>({bind:(...args)=>({
   run:()=>({meta:db.prepare(sql).run(...args)}),first:()=>db.prepare(sql).get(...args)
 })})}
 const send=async(token,b)=>(await handler(new Request('https://example.org/api',{method:'POST',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...b})}),{DB})).json()
 t.mock.method(crypto,'getRandomValues',v=>{v[0]=values.shift();return v})
 const create={op:'create',name:'Zero',settings:{variant:'party'}}
 assert.equal((await send(tokens[0],create)).code,'0000')
 assert.equal((await send(tokens[1],{...create,name:'Other'})).code,'5000')
 assert.equal((await send(tokens[0],{op:'state',code:'0000'})).players[0].name,'Zero')
 db.exec("UPDATE rooms SET code='ABCDEFGH' WHERE code='0000'")
 assert.equal((await send(tokens[1],{op:'join',name:'Two',code:'ABCDEFGH'})).players.length,2)
})

test('Double Take accepts concurrent private picks, shuffles anonymous entries, then rotates judges',async t=>{
 const {host,ok,post}=await fixture(t,'party')
 assert.match(host.code,/^[0-9]{4}$/)
 await ok(1,'join',{name:'Ben'})
 assert.equal((await post(0,'deal',{turn:0})).ok,false)
 await ok(2,'join',{name:'Cal'})
 const judge=await ok(0,'deal',{turn:0})
 assert.equal(judge.hand.actor,0)
 assert.equal(judge.hand.cards,undefined)
 assert.equal(judge.hand.pair.length,2)
 const [a,b]=await Promise.all([ok(1,'state'),ok(2,'state')])
 assert.equal(new Set([...a.hand.cards,...b.hand.cards]).size,14)
 assert.ok(!JSON.stringify(judge).includes(a.hand.cards[0]))
 const submit={turn:a.turn,action:'submit',amount:[0,0]}
 assert.equal((await post(0,'act',submit)).ok,false)
 assert.equal((await post(1,'act',{...submit,amount:[0,7]})).ok,false)
 const [x,y]=await Promise.all([ok(1,'act',submit),ok(2,'act',{...submit,amount:[1,1]})])
 assert.equal([x,y].filter(v=>v.hand.phase==='judge').length,1)
 assert.equal((await post(1,'act',submit)).ok,false)
 const j=await ok(0,'state')
 assert.equal(j.hand.phase,'judge')
 for(const e of j.hand.entries)assert.deepEqual(Object.keys(e).sort(),['answer','prompt'])
 const award={turn:j.turn,action:'award',amount:j.hand.entries.findIndex(e=>e.answer===a.hand.cards[0])}
 assert.equal((await post(1,'act',award)).ok,false)
 const result=await ok(0,'act',award)
 assert.equal(result.hand.entries[award.amount].seat,1)
 assert.equal(result.players[1].stack,1)
 assert.equal((await post(0,'act',award)).ok,false)
 const next=await ok(0,'deal',{turn:result.turn})
 assert.equal(next.hand.actor,1)
 assert.equal(next.hand.pair.some(p=>j.hand.pair.includes(p)),false)
 assert.equal((await ok(3,'join',{name:'Late'})).legal,null)
 assert.equal((await post(0,'game',{settings:{variant:'nlh'}})).ok,false)
})

test('Double Take room survives absent players and judges',async t=>{
 const {ok}=await fixture(t,'party')
 await ok(1,'join',{name:'Ben'})
 await ok(0,'bot')
 const h=await ok(0,'deal',{turn:0})
 assert.equal(h.hand.submitted,1)
 const now=Date.now
 t.after(()=>{Date.now=now})
 Date.now=()=>h.deadline+1
 const j=await ok(0,'state')
 assert.equal(j.hand.phase,'judge')
 Date.now=()=>j.deadline+1
 assert.equal((await ok(0,'state')).hand.phase,'complete')
})

import {startParty,actParty,customPack,viewParty} from '../party.mjs'
test('Double Take custom packs, ten players, first to five, and rematch',()=>{
 const answers=Array.from({length:70},(_,i)=>'Line '+i)
 const prompts=['First','Second']
 assert.throws(()=>customPack({prompts,answers:answers.slice(0,9)}))
 assert.throws(()=>customPack({prompts:['same','same'],answers}))
 const players=Array.from({length:10},(_,seat)=>({name:'P'+seat,seat,bot:true,stack:0}))
 const r={players,button:null,number:0,pack:customPack({prompts,answers})}
 for(let i=0;i<5;i++){
  startParty(r)
  const judge=viewParty(r,i)
  assert.equal(judge.entries.length,9)
  assert.deepEqual([...judge.pair].sort(),prompts)
  assert.ok(judge.entries.every(e=>answers.includes(e.answer)))
  actParty(r,i,'award',r.hand.entries.findIndex(e=>e.seat===9))
 }
 assert.equal(players[9].stack,5)
 startParty(r)
 assert.equal(players[9].stack,0)
})

test('one lobby cycles through every poker game with identical seats, balances and code on each switch',async t=>{
 const {host,ok,post}=await fixture(t,'nlh')
 let state=await ok(1,'join',{name:'Ben'})
 const games=['pine','plo','bomb','drawmaha','draw27','red','nlh']
 for(const variant of games){
  const settings={variant,bounty:true,straddle:true,ante:50}
  const before=state.players
  assert.equal((await post(1,'game',{settings})).ok,false)
  state=await ok(0,'game',{settings})
  assert.equal(state.settings.variant,variant)
  assert.equal(state.code,host.code)
  assert.deepEqual(state.players,before)
  assert.equal(state.settings.bounty,['pine','red','nlh'].includes(variant))
  assert.equal(state.settings.straddle,variant!=='bomb')
  assert.equal((await ok(1,'state')).settings.variant,variant)
  state=await ok(0,'deal',{turn:state.turn})
  assert.equal((await post(0,'game',{settings:{variant:'nlh'}})).ok,false)
  while(state.hand.phase!=='complete'){
    const id=state.hand.actor
    const {legal:l,turn}=await ok(id,'state')
    const action=l.draw?'draw':l.discard?'discard':l.call?'call':'check'
    state=await ok(id,'act',{turn,action,amount:l.draw?[0,4]:0})
  }
  assert.equal(state.players.reduce((s,p)=>s+p.stack,0),4000)
 }
 assert.equal(state.history.length,6)
})

for(const variant of ['land3','land4','nlh','pine','plo','bomb','red','drawmaha','draw27','party']){
 test(variant+' chat stays in the room and leaves a live turn intact',async t=>{
  const {host,ok,post}=await fixture(t,variant)
  await ok(1,'join',{name:'Ben'})
  if(['land3','land4','party'].includes(variant))await ok(2,'join',{name:'Cal'})
  if(variant==='land4')await ok(3,'join',{name:'Dana'})
  const first=await ok(0,'deal',{turn:host.turn})
  const text='Nice hand <3 & good luck!'
  const sent=await ok(1,'chat',{text})
  const after=await ok(0,'state')
  assert.equal(after.chat[0].name,'Ben')
  assert.equal(after.chat[0].text,text)
  assert.equal(after.chat[0].at,sent.now)
  assert.deepEqual(after.hand,first.hand)
  assert.deepEqual(after.legal,first.legal)
  assert.equal(after.turn,first.turn)
  assert.equal(after.deadline,first.deadline)
  assert.equal((await post(11,'chat',{text:'outsider'})).ok,false)
  assert.equal((await post(0,'chat',{text:'a'.repeat(201)})).ok,false)
  const reply=await ok(0,'chat',{text:'Thanks!'})
  assert.deepEqual(reply.chat.map(m=>m.id),[1,2])
  assert.deepEqual((await ok(1,'state')).chat,reply.chat)
 })
}

test('chat survives game changes and repeated messages have distinct IDs beyond the history limit',async t=>{
 const {ok}=await fixture(t,'nlh')
 const now=Date.now
 let time=now()
 t.after(()=>{Date.now=now})
 Date.now=()=>time
 for(let i=0;i<43;i++){
  await ok(0,'chat',{text:'gg'})
  time+=1000
 }
 const next=await ok(0,'game',{settings:{variant:'red'}})
 assert.equal(next.chat.length,40)
 assert.equal(next.chat[0].id,4)
 assert.equal(next.chat.at(-1).id,43)
})

test('only the host can remove guests or bots between deals and stale confirmations fail',async t=>{
 const {host,ok,post}=await fixture(t,'nlh')
 const joined=await ok(1,'join',{name:'Ben'})
 const guest=joined.players.find(p=>p.seat===joined.me)
 const target={seat:guest.seat,memberId:guest.memberId}
 const self={seat:0,memberId:host.players[0].memberId}
 assert.equal((await post(1,'remove',self)).ok,false)
 assert.equal((await post(0,'remove',self)).ok,false)
 const first=await ok(0,'deal',{turn:host.turn})
 assert.equal((await post(0,'remove',target)).ok,false)
 const done=await ok(0,'act',{turn:first.turn,action:'fold'})
 assert.equal(done.players[1].stack,2010)
 const lobby=await ok(0,'remove',target)
 assert.equal(lobby.players.length,1)
 assert.equal(lobby.players[0].stack,1990)
 assert.equal((await post(1,'state')).ok,false)
 assert.equal((await post(1,'chat',{text:'Hello'})).ok,false)
 const next=await ok(2,'join',{name:'Ben'})
 assert.equal(next.me,guest.seat)
 assert.equal(next.players[1].stack,2000)
 assert.equal((await post(0,'remove',target)).ok,false)
 const back=await ok(1,'join',{name:'Different name',stack:999999})
 assert.equal(back.restored,true)
 assert.equal(back.players.find(p=>p.seat===back.me).stack,2010)
 assert.ok(!('balances' in back))
 const robot=(await ok(0,'bot')).players.find(p=>p.bot)
 const after=await ok(0,'remove',{seat:robot.seat,memberId:robot.memberId})
 assert.equal(after.players.some(p=>p.bot),false)
})

test('poker restores chips after a switch and a last-player exit, even with another occupant',async t=>{
 const {host,ok,post}=await fixture(t,'plo')
 await ok(1,'join',{name:'Ben'})
 const first=await ok(0,'deal',{turn:host.turn})
 await ok(0,'act',{turn:first.turn,action:'fold'})
 await ok(0,'leave')
 const other=await ok(1,'game',{settings:{variant:'red'}})
 assert.equal(other.host,1)
 const newSeat=await ok(2,'join',{name:'New guest'})
 assert.equal(newSeat.me,0)
 const back=await ok(0,'join',{name:'Ada'})
 assert.equal(back.me,2)
 assert.equal(back.host,1)
 assert.equal(back.players.find(p=>p.seat===2).stack,1990)
 await ok(0,'leave')
 await ok(2,'leave')
 await ok(1,'leave')
 assert.equal((await post(3,'join',{name:'Ben'})).ok,false)
 const reopened=await ok(1,'join',{name:'Ben'})
 assert.equal(reopened.host,reopened.me)
 assert.equal(reopened.players[0].stack,2010)
 assert.equal(reopened.settings.variant,'red')
 assert.equal(reopened.history.length,1)
})

test('busted stacks stay at zero and buy-in counts persist after leaving',async t=>{
 const {host,ok}=await fixture(t,'nlh')
 await ok(1,'join',{name:'Ben'})
 let state=host
 for(let i=0;i<20;i++){
  const first=await ok(0,'deal',{turn:state.turn})
  const a=first.hand.actor
  const raise=await ok(a,'act',{turn:first.turn,action:'raise',amount:2000})
  state=await ok(1-a,'act',{turn:raise.turn,action:'call'})
  if(state.players.some(p=>!p.stack))break
 }
 const loser=state.players.find(p=>!p.stack)
 assert.ok(loser)
 const id=loser.seat
 await ok(id,'leave')
 const back=await ok(id,'join',{name:'Back'})
 assert.equal(back.players.find(p=>p.seat===back.me).stack,0)
 await ok(id,'rebuy')
 await ok(id,'leave')
 const rebought=await ok(id,'join',{name:'Back'})
 assert.equal(rebought.players.find(p=>p.seat===rebought.me).buyins,2)
})

test('Double Take restores earned points, then clears absent scores at the next match',async t=>{
 const {ok}=await fixture(t,'party')
 await ok(1,'join',{name:'Ben'})
 await ok(2,'join',{name:'Cal'})
 let r=await ok(0,'deal',{turn:0})
 await ok(1,'act',{action:'submit',amount:[0,0],turn:r.turn})
 r=await ok(2,'act',{action:'submit',amount:[1,0],turn:r.turn})
 const entry=r.hand.entries.findIndex(e=>e.prompt===0)
 await ok(0,'act',{action:'award',amount:entry,turn:r.turn})
 await ok(1,'leave')
 const back=await ok(1,'join',{name:'Ben'})
 assert.equal(back.players.find(p=>p.seat===back.me).stack,1)
 const room={players:[0,1,2].map(seat=>({name:'P'+seat,seat,stack:0})),balances:{absent:{stack:5}},button:null,number:0}
 startParty(room)
 assert.equal(room.balances.absent.stack,0)
})

test('Landlord switches 3 → 4 → 3 on deal boundaries without changing balances or bidder order',async t=>{
 const {ok,post,host}=await fixture(t,'land3')
 const join=id=>ok(id,'join',{name:'P'+id})
 const scores=r=>r.players.map(p=>p.stack)
 const checkDeal=(r,n,opener)=>{
  assert.equal(r.code,host.code)
  assert.equal(r.settings.variant,'land'+n)
  assert.equal(r.hand.actor,opener)
  assert.equal(Object.keys(r.hand.seats).length,n)
  for(const s of Object.values(r.hand.seats))assert.equal(s.cards.length,n===3?17:25)
  assert.equal(r.hand.kitty.length,n===3?3:8)
 }
 const scoreHand=async r=>{
  const first=r.hand.actor
  r=await ok(first,'act',{turn:r.turn,action:'bid',amount:3})
  // Uncontested singles force a predictable spring for the landlord.
  for(let i=0;i<150&&r.hand.phase!=='complete';i++){
   const a=r.hand.actor
   r=await ok(a,'act',{turn:r.turn,action:a===first?'play':'pass',amount:[0]})
  }
  assert.equal(r.hand.phase,'complete')
  return r
 }
 await join(1)
 assert.equal((await post(0,'deal',{turn:host.turn})).ok,false)
 await join(2)
 let r=await ok(0,'deal',{turn:host.turn})
 checkDeal(r,3,0)
 const waiting=await join(3)
 assert.equal(waiting.settings.variant,'land3')
 assert.equal(waiting.turn,r.turn)
 assert.equal(waiting.deadline,r.deadline)
 assert.equal(waiting.legal,null)
 assert.equal(waiting.hand.seats[3],undefined)
 assert.ok(Object.values(waiting.hand.seats).every(s=>s.cards.every(c=>c===null)))
 assert.equal((await post(3,'act',{turn:r.turn,action:'bid',amount:3})).ok,false)
 assert.equal((await post(4,'join',{name:'Overflow'})).ok,false)
 r=await scoreHand(r)
 assert.deepEqual(scores(r),[12,-6,-6,0])
 assert.equal(r.settings.variant,'land4')
 r=await ok(0,'deal',{turn:r.turn})
 checkDeal(r,4,3)
 assert.deepEqual(scores(r),[12,-6,-6,0])
 r=await scoreHand(r)
 assert.deepEqual(scores(r),[6,-12,-12,18])
 await ok(3,'leave')
 r=await ok(0,'deal',{turn:r.turn})
 checkDeal(r,3,2)
 assert.deepEqual(scores(r),[6,-12,-12])
 for(let i=0;i<3;i++)r=await ok(r.hand.actor,'act',{turn:r.turn,action:'bid',amount:0})
 const back=await join(3)
 assert.equal(back.settings.variant,'land4')
 assert.deepEqual(scores(back),[6,-12,-12,18])
 checkDeal(await ok(0,'deal',{turn:back.turn}),4,1)
})

test('Landlord counts active players in legacy four-player rooms and keeps the current rules on sit-in',async t=>{
 const {ok,host}=await fixture(t,'land4')
 for(let i=1;i<=3;i++)await ok(i,'join',{name:'P'+i})
 assert.equal((await ok(0,'state')).settings.variant,'land4')
 assert.equal((await ok(1,'away',{value:true})).settings.variant,'land3')
 const hand=await ok(0,'deal',{turn:host.turn})
 assert.deepEqual(Object.keys(hand.hand.seats),['0','2','3'])
 let r=await ok(1,'away',{value:false})
 assert.equal(r.settings.variant,'land3')
 for(let i=0;i<3;i++)r=await ok(r.hand.actor,'act',{turn:r.turn,action:'bid',amount:0})
 assert.equal(r.settings.variant,'land4')
 const q=r.players[2]
 const rem=await ok(0,'remove',{seat:q.seat,memberId:q.memberId})
 assert.equal(rem.settings.variant,'land3')
 assert.equal((await ok(0,'bot')).settings.variant,'land4')
})

test('Mahjong online seats, timer, chat, simultaneous calls, privacy and rejoining',async t=>{
 const {host,ok,post}=await fixture(t,'mahjong')
 assert.equal(host.settings.capacity,4)
 for(let i=1;i<=2;i++)await ok(i,'join',{name:'Seat'+i})
 assert.equal((await post(0,'deal',{turn:host.turn})).ok,false)
 await ok(3,'join',{name:'Seat3'})
 assert.equal((await post(4,'join',{name:'Extra'})).ok,false)
 assert.equal((await post(0,'game',{settings:{variant:'nlh'}})).ok,false)
 assert.equal((await post(0,'rebuy')).ok,false)
 let r=await ok(0,'deal',{turn:host.turn})
 assert.equal(r.hand.phase,'discard')
 const guest=await ok(2,'chat',{text:'Nice tiles'})
 assert.equal(guest.chat[0].text,'Nice tiles')
 assert.equal(guest.hand.drawn,null)
 assert.ok(guest.hand.seats[0].tiles.every(v=>v===null))
 assert.equal(guest.legal,null)
 assert.equal((await post(2,'act',{action:'discard',amount:0,turn:r.turn})).ok,false)
 assert.equal((await post(2,'leave')).ok,false)
 const real=Date.now
 let now=r.deadline+1
 t.after(()=>{Date.now=real})
 Date.now=()=>now
 r=await ok(0,'state')
 assert.equal(r.hand.seats[0].river.length,1)
 for(let turn=0;r.hand.phase!=='complete'&&turn<250;turn++){
  if(r.hand.offer){
   assert.equal(r.deadline-now,15000)
   const viewers=await Promise.all([0,1,2,3].map(i=>ok(i,'state')))
   assert.ok(viewers.every(v=>!v.hand.pending&&!v.hand.wall))
   const callers=viewers.filter(v=>v.legal?.claims)
   assert.ok(callers.length>0)
   await Promise.all(callers.map(v=>ok(v.me,'act',{action:'claim',amount:-1,turn:v.turn})))
   r=await ok(0,'state')
  }else{
   const v=await ok(r.hand.actor,'state')
   r=await ok(v.me,'act',{action:v.legal.score?.base?'win':'discard',amount:0,turn:v.turn})
  }
 }
 assert.equal(r.hand.phase,'complete')
 assert.equal(r.players.reduce((total,p)=>total+p.stack,0),0)
 await ok(1,'leave')
 const back=await ok(1,'join',{name:'New name'})
 assert.equal(back.restored,true)
 assert.equal(back.players.find(p=>p.seat===back.me).stack,r.players.find(p=>p.seat===1).stack)
 assert.equal(back.history.length,1)
})

test('only the Mahjong host may toggle flowers between hands and the option syncs to guests',async t=>{
 const {host,ok,post}=await fixture(t,'mahjong')
 assert.equal(host.settings.flowers,true)
 for(let i=1;i<4;i++)await ok(i,'join',{name:'P'+i})
 assert.equal((await post(1,'flowers',{turn:host.turn,value:false})).ok,false)
 assert.equal((await post(0,'flowers',{turn:host.turn,value:'false'})).ok,false)
 const disabled=await ok(0,'flowers',{turn:host.turn,value:false})
 assert.equal((await ok(2,'state')).settings.flowers,false)
 const deal=await ok(0,'deal',{turn:disabled.turn})
 assert.equal(deal.hand.remaining,83)
 assert.equal((await post(0,'flowers',{turn:deal.turn,value:true})).ok,false)
 let r=deal
 const real=Date.now
 t.after(()=>{Date.now=real})
 for(let turn=0;turn<250&&r.hand.phase!=='complete';turn++){
  const time=r.deadline+1
  Date.now=()=>time
  r=await ok(0,'state')
 }
 assert.equal(r.hand.phase,'complete')
 const on=await ok(0,'flowers',{turn:r.turn,value:true})
 assert.equal(on.settings.flowers,true)
 assert.deepEqual(on.players,r.players)
 assert.deepEqual(on.hand.result,r.hand.result)
 assert.equal(on.number,r.number)
 assert.equal((await ok(0,'deal',{turn:on.turn})).number,r.number+1)
})
