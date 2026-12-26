import test from 'node:test';
import assert from 'node:assert/strict';
import { start, act, legal, view } from '../engine.mjs';

const variants = ['nlh', 'plo', 'bomb', 'pine', 'red', 'drawmaha', 'draw27'];
const holeCount = { nlh: 2, plo: 4, bomb: 4, pine: 3, red: 2, drawmaha: 5, draw27: 5 };
const totalStacks = room => room.players.reduce((sum, p) => sum + p.stack, 0);
const participants = room => Object.keys(room.hand.seats).map(Number);

function table(variant, n, options = {}) {
  const { stacks = [], ids = Array.from({length:n}, (_,i) => i), settings = {} } = options;
  return {
    players: ids.map((seat,i) => ({seat, name:'Player'+seat, stack:stacks[i] ?? 200})),
    settings: {variant, sb:1, bb:2, ante:10, straddle:false, bounty:false, ...settings},
    button: ids.at(-1), number:0, hand:null
  };
}

function move(room, seat, action, amount) {
  assert.equal(room.hand.actor, seat, 'Unexpected actor in ' + room.hand.phase);
  act(room, seat, action, amount);
}

function passive(room) {
  const seat = room.hand.actor;
  const choices = legal(room, seat);
  if (choices.draw) move(room, seat, 'draw', []);
  else if (choices.discard) move(room, seat, 'discard', 0);
  else move(room, seat, choices.call ? 'call' : 'check');
}

function reach(room, phase) {
  for (let i = 0; room.hand.phase !== phase && i < 100; i++) {
    assert.notEqual(room.hand.phase, 'complete', 'Finished before ' + phase);
    passive(room);
  }
  assert.equal(room.hand.phase, phase);
}

function assertInventory(room, initial) {
  const h = room.hand;
  for (const p of room.players) assert.ok(Number.isSafeInteger(p.stack) && p.stack >= 0);
  if (h.phase === 'complete') {
    assert.equal(totalStacks(room), initial);
    assert.equal(h.actor, null);
    assert.ok(h.winners.length > 0);
    for (const w of h.winners) assert.ok(!h.seats[w.seat].folded);
  } else {
    assert.equal(totalStacks(room) + h.pot, initial);
    assert.equal(Object.values(h.seats).reduce((sum, p) => sum + p.total, 0), h.pot);
    const acting = h.seats[h.actor];
    assert.ok(acting && !acting.folded);
    if (h.phase !== 'discard' && h.phase !== 'draw') assert.ok(room.players.find(p => p.seat === h.actor).stack > 0);
  }
}

function assertCards(room) {
  const h = room.hand;
  const used = [...h.boards.flat()];
  for (const p of Object.values(h.seats)) {
    used.push(...p.cards);
    if (p.discard) used.push(p.discard);
  }
  for (const c of used) assert.match(c, /^[23456789TJQKA][cdhs]$/);
  assert.equal(new Set(used).size, used.length);
}

test('heads-up button posts small blind, acts first preflop and last from the flop', () => {
  const room = table('nlh', 2, {ids:[2,9]});
  start(room);
  assert.equal(room.button, 2);
  assert.equal(room.hand.sb, 2);
  assert.equal(room.hand.bb, 9);
  assert.equal(room.hand.pot, 3);
  move(room, 2, 'call');
  move(room, 9, 'check');
  for (const street of ['flop', 'turn', 'river']) {
    assert.equal(room.hand.phase, street);
    move(room, 9, 'check');
    move(room, 2, 'check');
  }
  assert.equal(room.hand.phase, 'complete');
  start(room);
  assert.equal(room.number, 2);
  assert.equal(room.button, 9);
  assert.equal(room.hand.sb, 9);
  assert.equal(room.hand.bb, 2);
});

test('sparse seat numbers, shuffled player list, away and empty stacks', () => {
  const room = table('nlh', 5, {ids:[0,2,5,6,9], stacks:[200,0,200,200,200]});
  room.players[3].away = true;
  room.players.reverse();
  start(room);
  assert.deepEqual(participants(room), [0,5,9]);
  assert.equal(room.hand.sb, 5);
  assert.equal(room.hand.bb, 9);
  move(room, 0, 'fold');
  move(room, 5, 'fold');
  assertInventory(room, 800);
  start(room);
  assert.equal(room.button, 5);
  assert.equal(room.hand.sb, 9);
  assert.equal(room.hand.bb, 0);
});

test('rejects actions out of turn, illegal bets, invalid indices and late actions', () => {
  const room = table('pine', 3);
  start(room);
  for (const args of [[1,'fold'],[0,'dance'],[0,'check'],[0,'discard',0],
                      [0,'raise',3],[0,'raise',201],[0,'raise',4.5],[0,'raise',NaN]]) {
    const before = structuredClone(room);
    assert.throws(() => act(room, ...args));
    assert.deepEqual(room, before);
  }
  reach(room, 'discard');
  for (const args of [[1,'discard',3],[1,'discard',-1],[1,'discard',0.1],[1,'check']]) {
    assert.throws(() => act(room, ...args));
  }
  reach(room, 'complete');
  assert.throws(() => act(room, 0, 'call'));
});

test('a short all-in does not reopen raises to a player who already acted', () => {
  const room = table('nlh', 4, {stacks:[200,8,200,200]});
  start(room);
  move(room, 3, 'raise', 6);
  move(room, 0, 'call');
  move(room, 1, 'raise', 8);
  move(room, 2, 'fold');
  assert.equal(legal(room, 3).call, 2);
  assert.equal(legal(room, 3).max, 0);
  assert.throws(() => act(room, 3, 'raise', 12));
  move(room, 3, 'call');
  move(room, 0, 'call');
  assert.equal(room.hand.phase, 'flop');
  assert.equal(room.hand.actor, 3);
  reach(room, 'complete');
  assertInventory(room, 608);
});

test('several short all-ins reopen betting when combined they reach one full raise', () => {
  const room = table('nlh', 4, {stacks:[200,8,10,200]});
  start(room);
  move(room, 3, 'raise', 6);
  move(room, 0, 'call');
  move(room, 1, 'raise', 8);
  move(room, 2, 'raise', 10);
  assert.equal(legal(room, 3).min, 14);
  move(room, 3, 'raise', 14);
  move(room, 0, 'call');
  assert.equal(room.hand.pot, 46);
  reach(room, 'complete');
  assertInventory(room, 418);
});

test('three pots awarded by eligibility, including two all-in players on earlier streets', () => {
  const room = table('nlh', 4, {stacks:[100,20,40,80]});
  start(room);
  move(room, 3, 'raise', 20);
  move(room, 0, 'call');
  move(room, 1, 'call');
  move(room, 2, 'call');
  assert.equal(room.hand.pot, 80);
  move(room, 2, 'raise', 20);
  move(room, 3, 'call');
  move(room, 0, 'call');
  assert.equal(room.hand.pot, 140);
  reach(room, 'river');
  room.hand.boards[0] = ['2h','3h','5c','8c','Td'];
  const pairs = ['J','A','K','Q'];
  for (const seat of participants(room)) room.hand.seats[seat].cards = [pairs[seat]+'d', pairs[seat]+'s'];
  move(room, 3, 'raise', 40);
  move(room, 0, 'call');
  assertInventory(room, 240);
  assert.deepEqual(room.players.map(p => p.stack), [20,80,60,80]);
});

test('live straddle requires both table and UTG consent, UTG retains final action', () => {
  for (const enabled of [true,false]) for (const optIn of [true,false]) {
    const room = table('nlh', 5, {settings:{straddle:enabled}});
    room.players[3].straddle = optIn;
    room.players[4].straddle = true;
    start(room);
    if (!enabled || !optIn) {
      assert.equal(room.hand.straddle, null);
      assert.equal(room.hand.actor, 3);
      assert.equal(room.hand.pot, 3);
    } else {
      assert.equal(room.hand.straddle, 3);
      assert.equal(room.hand.pot, 7);
      assert.equal(legal(room, 4).call, 4);
      assert.equal(legal(room, 4).min, 8);
      for (const seat of [4,0,1,2]) move(room, seat, 'call');
      move(room, 3, 'check');
      assert.equal(room.hand.pot, 20);
      assert.equal(room.hand.phase, 'flop');
      assert.equal(room.hand.actor, 1);
    }
  }
});

test('PLO pot limit accounts for the cost of calling before raising', () => {
  const room = table('plo', 3);
  start(room);
  assert.equal(legal(room, 0).max, 7);
  assert.throws(() => act(room, 0, 'raise', 8));
  reach(room, 'flop');
  assert.equal(legal(room, 1).max, 6);
  move(room, 1, 'raise', 3);
  assert.equal(legal(room, 2).max, 15);
  move(room, 2, 'raise', 15);
  assert.equal(legal(room, 0).max, 54);
});

test('double board bomb pot takes only antes and begins with two flops', () => {
  const room = table('bomb', 5, {settings:{straddle:true}});
  room.players[3].straddle = true;
  start(room);
  assert.equal(room.hand.straddle, null);
  assert.equal(room.hand.pot, 50);
  assert.equal(room.hand.phase, 'flop');
  assert.equal(room.hand.actor, 1);
  assert.equal(legal(room, 1).max, 50);
  assert.deepEqual(room.hand.boards.map(b => b.length), [3,3]);
  reach(room, 'complete');
  assert.deepEqual(room.hand.boards.map(b => b.length), [5,5]);
  assertInventory(room, 1000);
});

test('7-2 offsuit wins by folds collect precisely 3 BB per opponent when enabled', () => {
  for (const enabled of [false,true]) for (const suited of [false,true]) {
    const room = table('nlh', 3, {settings:{bounty:enabled}});
    start(room);
    room.hand.seats[0].cards = ['7c', suited ? '2c' : '2s'];
    move(room, 0, 'raise', 8);
    move(room, 1, 'fold');
    move(room, 2, 'fold');
    const cost = enabled && !suited ? 6 : 0;
    assert.deepEqual(room.players.map(p => p.stack), [203+cost*2,199-cost,198-cost]);
  }
});

test('Pineapple reveals one discard at a time after the river, starting with SB and skipping folds', () => {
  const room = table('pine', 5);
  start(room);
  move(room, 3, 'fold');
  reach(room, 'turn');
  assert.ok(Object.values(room.hand.seats).every(p => p.cards.length === 3 && !p.discard));
  reach(room, 'discard');
  assert.equal(room.hand.boards[0].length, 5);
  for (const seat of [1,2,4,0]) {
    assert.ok(legal(room, seat).discard);
    const [keep, discard, other] = room.hand.seats[seat].cards;
    move(room, seat, 'discard', 1);
    assert.deepEqual(room.hand.seats[seat].cards, [keep, other]);
    const publicSeat = view(room, null).seats[seat];
    assert.equal(publicSeat.discard, discard);
    assert.deepEqual(publicSeat.cards, [null,null]);
  }
  assert.equal(room.hand.phase, 'river');
  assert.equal(room.hand.actor, 1);
  assert.equal(room.hand.seats[3].cards.length, 3);
  reach(room, 'complete');
  assert.ok(view(room, null).seats[3].cards.every(c => c === null));
  assertInventory(room, 1000);
});

test('all-in heads-up Pineapple still requires SB then BB to discard before showdown', () => {
  const room = table('pine', 2);
  start(room);
  move(room, 0, 'raise', 200);
  move(room, 1, 'call');
  assert.equal(room.hand.phase, 'discard');
  move(room, 0, 'discard', 2);
  move(room, 1, 'discard', 0);
  assert.equal(room.hand.phase, 'complete');
  assertInventory(room, 400);
});

for (const variant of variants) test(variant + ' deals and masks cards across all table sizes', () => {
  for (let n = 2; n <= 10; n++) {
    const room = table(variant, n);
    room.button = null;
    start(room);
    assertCards(room);
    for (const viewer of [null, ...participants(room)]) {
      const snapshot = view(room, viewer);
      assert.ok(!('deck' in snapshot));
      for (const seat of participants(room)) {
        const expected = viewer === seat ? room.hand.seats[seat].cards : Array(holeCount[variant]).fill(null);
        assert.deepEqual(snapshot.seats[seat].cards, expected);
      }
    }
    reach(room, 'complete');
    assertCards(room);
    assert.equal(room.hand.boards.length, variant === 'bomb' ? 2 : 1);
    for (const b of room.hand.boards) {
      if (variant==='red') {
        assert.ok(b.length>=5 && b.slice(4,-1).every(c=>'hd'.includes(c[1])));
        assert.match(b.at(-1),/[cs]$/);
      } else assert.equal(b.length,5);
    }
    assertInventory(room, n*200);
  }
});

test('varied stack depths, legal moves and table sizes conserve chips and reach completion', () => {
  let state = 83472;
  function random(n) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(n * state / 4294967296);
  }
  for (const variant of variants) for (let n = 2; n <= 10; n++) for (let i = 0; i < 10; i++) {
    const stacks = Array.from({length:n}, () => 1 + random(i % 2 ? 16 : 200));
    const room = table(variant, n, {stacks, settings:{bounty:true, straddle:true}});
    room.button = random(n);
    for (const p of room.players) p.straddle = random(2) === 1;
    const initial = totalStacks(room);
    start(room);
    let count = 0;
    while (room.hand.phase !== 'complete') {
      assert.ok(count++ < 250, 'Action loop');
      assertInventory(room, initial);
      const seat = room.hand.actor;
      const l = legal(room, seat);
      if (l.draw) move(room, seat, 'draw', [0,1,2,3,4].slice(0,random(6)));
      else if (l.discard) move(room, seat, 'discard', random(3));
      else if (l.max && random(4) === 0) {
        assert.ok(l.min > 0 && l.min <= l.max);
        move(room, seat, 'raise', random(2) ? l.min : l.max);
      } else if (l.call && l.fold && random(5) === 0) move(room, seat, 'fold');
      else passive(room);
    }
    assertCards(room);
    assertInventory(room, initial);
  }
});

test('Drawmaha limits bets, waits on all live draws and keeps discard identities private',()=>{
 const r=table('drawmaha',3)
 start(r)
 assert.equal(legal(r,0).max,7)
 assert.throws(()=>act(r,0,'raise',8))
 reach(r,'draw')
 const original=r.hand.seats[1].cards.slice()
 assert.equal(r.hand.boards[0].length,3)
 for(const invalid of [[0,0],[-1],[5],['1'],[0,1,2,3,4,5],null])assert.throws(()=>act(r,1,'draw',invalid))
 assert.throws(()=>act(r,1,'check'))
 move(r,1,'draw',[1,3])
 assert.deepEqual(view(r,1).seats[1].cards,original)
 const masked=view(r,2)
 assert.ok(!('exchange' in masked.seats[1]))
 assert.ok(masked.seats[1].cards.every(c=>c===null))
 assert.equal(masked.seats[1].last,'Draws 2')
 move(r,2,'draw',[])
 move(r,0,'draw',[4])
 assert.equal(r.hand.phase,'turn')
 assert.equal(r.hand.actor,1)
 assert.deepEqual(r.hand.seats[1].cards.map((c,i)=>c===original[i]),[true,false,true,false,true])
 assert.equal(r.hand.boards[0].length,4)
 reach(r,'complete')
 assertInventory(r,600)
})

test('ten seats rotate evenly, even if all eight hands draw five every deal',()=>{
 const r=table('drawmaha',10)
 const rested=Array(10).fill(0)
 for(let deal=0;deal<10;deal++){
  start(r)
  assert.equal(r.hand.ring.length,8)
  for(const s of r.hand.resting)rested[s]++
  reach(r,'draw')
  const original=structuredClone(r.hand.seats)
  while(r.hand.phase==='draw')act(r,r.hand.actor,'draw',[0,1,2,3,4])
  for(const s of r.hand.ring)assert.ok(r.hand.seats[s].cards.every(c=>!original[s].cards.includes(c)))
  reach(r,'complete')
  assertCards(r)
  assertInventory(r,2000)
 }
 assert.deepEqual(rested,Array(10).fill(2))
})

test('heads-up all-ins draw before a Drawmaha runout',()=>{
 const r=table('draw27',2,{stacks:[4,4]})
 start(r)
 move(r,0,'raise',4)
 move(r,1,'call')
 assert.equal(r.hand.phase,'draw')
 move(r,1,'draw',[2])
 move(r,0,'draw',[])
 assert.equal(r.hand.phase,'complete')
 assertInventory(r,8)
})

test('Red River keeps every red card and resets betting through the first black river',()=>{
 const r=table('red',2)
 start(r)
 reach(r,'turn')
 r.hand.deck=['Ks','4h','Qd']
 for(const card of ['Qd','4h','Ks']){
  move(r,1,'check')
  move(r,0,'check')
  assert.equal(r.hand.phase,'river')
  assert.equal(r.hand.boards[0].at(-1),card)
  assert.equal(legal(r,1).min,2)
 }
 move(r,1,'raise',10)
 move(r,0,'call')
 assert.equal(r.hand.phase,'complete')
 assert.deepEqual(r.hand.boards[0].slice(4),['Qd','4h','Ks'])
 assertInventory(r,400)
})

test('Red River automatically runs through red cards for all-ins',()=>{
 const r=table('red',2)
 start(r)
 r.hand.deck=['Kc','4d','5d','Ah','9s','8s','7s']
 move(r,0,'raise',200)
 move(r,1,'call')
 assert.deepEqual(r.hand.boards[0].slice(4),['5d','4d','Kc'])
 assert.equal(r.hand.phase,'complete')
 assertInventory(r,400)
})
