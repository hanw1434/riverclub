import test from 'node:test'
import assert from 'node:assert/strict'
import { startLand, actLand, legalLand, viewLand } from '../landlord.mjs'

const deck = [...'3456789TJQKA2'].flatMap(r => [...'cdhs'].map(s => r+s)).concat('Xj','Yj')
const cards = h => Object.values(h.seats).flatMap(p => p.cards)
const scores = r => r.players.map(p => p.stack)
function table(n, size = n) {
  return {
    settings:{variant:'land'+n}, hand:null, button:null, number:0,
    players:Array.from({length:size}, (_,seat) => ({name:'P'+seat, seat, stack:0}))
  }
}
function action(r, name, amount) {
  actLand(r, r.hand.actor, name, amount)
}
function rejected(r, seat, op, amount) {
  const before = structuredClone(r)
  assert.throws(() => actLand(r, seat, op, amount))
  assert.deepEqual(r, before)
}
function hideOthers(r) {
  for (const viewer of [null,...r.players.map(p => p.seat)]) {
    const shown = viewLand(r, viewer)
    assert.ok(!('deck' in shown))
    for (const {seat} of r.players) {
      const own = r.hand.seats[seat].cards
      assert.deepEqual(shown.seats[seat].cards, seat === viewer ? own : own.map(() => null))
    }
    assert.deepEqual(shown.kitty, r.hand.landlord == null ? r.hand.kitty.map(() => null) : r.hand.kitty)
  }
}
function begin(n) {
  const r = table(n)
  startLand(r)
  action(r, 'bid', 3)
  return r
}

for (const n of [3,4]) {
  const pack = n === 3 ? [...deck] : [...deck,...deck]
  const next = seat => (seat+n-1)%n

  test(n+' seats: exact count, hidden cards, auction winner receives public kitty', () => {
    for (const size of [n-1,n+1]) assert.throws(() => startLand(table(n,size)))
    const r = table(n)
    startLand(r)
    const h = r.hand
    assert.equal(h.phase, 'bid')
    assert.equal(h.kitty.length, n === 3 ? 3 : 8)
    assert.deepEqual([...cards(h),...h.kitty].sort(), pack.slice().sort())
    for (const p of Object.values(h.seats)) assert.equal(p.cards.length, n === 3 ? 17 : 25)
    hideOthers(r)
    assert.equal(h.actor, 0)
    action(r, 'bid', 1)
    assert.deepEqual(legalLand(r,h.actor).bids, [0,2,3])
    assert.equal(h.actor, next(0))
    const high = h.actor
    const expected = [...h.seats[high].cards, ...h.kitty]
    action(r, 'bid', 2)
    for (let i=0; i<n-1; i++) {
      assert.deepEqual(legalLand(r,h.actor).bids, [0,3])
      action(r, 'bid', 0)
    }
    assert.equal(h.phase, 'play')
    assert.equal(h.actor, high)
    assert.equal(h.landlord, high)
    assert.equal(h.bid, 2)
    assert.deepEqual(h.seats[high].cards.slice().sort(), expected.sort())
    hideOthers(r)
  })

  test(n+' seats: all passes award no points and rotate first bidder counterclockwise', () => {
    const r = table(n)
    r.players[0].stack = -9
    r.players[1].stack = 9
    const before = scores(r)
    let first = 0
    for (let round=1; round<=n; round++) {
      startLand(r)
      assert.equal(r.number, round)
      assert.equal(r.hand.actor, first)
      for (let i=0; i<n; i++) action(r, 'bid', 0)
      assert.equal(r.hand.phase, 'complete')
      assert.equal(r.hand.actor, null)
      assert.deepEqual(scores(r), before)
      hideOthers(r)
      first = next(first)
    }
  })

  test(n+' seats: reject stale actions, short bids, invalid card indices and passing on lead', () => {
    const r = table(n)
    startLand(r)
    assert.equal(legalLand(r, 1), null)
    rejected(r, 1, 'bid', 3)
    for (const x of [-1, 4, 1.5, '3', null]) rejected(r, 0, 'bid', x)
    action(r, 'bid', 2)
    rejected(r, n-1, 'bid', 2)
    rejected(r, n-1, 'bid', 1)
    action(r, 'bid', 3)
    assert.equal(r.hand.phase, 'play')
    rejected(r, n-1, 'pass')
    rejected(r, n-1, 'bid', 3)
    for (const indices of [[], [0,0], [-1], [0.5], ['0'], [33], null, 0]) rejected(r,n-1,'play',indices)
    r.hand.seats[n-1].cards = ['Ts','3s']
    r.hand.seats[n-2].cards = ['Th','9s','9h']
    action(r, 'play', [0])
    rejected(r, n-2, 'play', [0])
    rejected(r, n-2, 'play', [1])
    rejected(r, n-2, 'play', [1,2])
  })

  test(n+' seats: passes reset only after all opponents pass consecutively', () => {
    const r = begin(n)
    const h = r.hand
    h.seats[0].cards = ['3s','As']
    h.seats[n-1].cards = ['5c','6s']
    h.seats[n-2].cards = ['4d','9c']
    action(r, 'play', [0])
    action(r, 'pass')
    action(r, 'play', [0])
    for (let i=0; i<n-2; i++) action(r, 'pass')
    assert.equal(h.actor,n-1)
    action(r, 'play', [0])
    for (let i=0; i<n-1; i++) action(r, 'pass')
    assert.equal(h.actor,n-1)
    assert.equal(legalLand(r,h.actor).pass,false)
    action(r, 'play', [0])
    assert.equal(h.phase, 'complete')
    assert.deepEqual(scores(r), [-6*(n-1), ...Array(n-1).fill(6)]) // anti-spring
    rejected(r, n-1, 'pass')
    hideOthers(r)
  })

  test(n+' seats: ordinary wins transfer the bid once per farmer', () => {
    const r = begin(n)
    r.hand.seats[0].cards = ['3s','As']
    r.hand.seats[n-1].cards = ['5c','6s']
    action(r, 'play', [0])
    action(r, 'play', [0])
    for (let i=0; i<n-2; i++) action(r, 'pass')
    action(r, 'play', [0])
    assert.deepEqual(scores(r), [3*(n-1), ...Array(n-1).fill(-3)])
  })

  test(n+' seats: spring stacks with rockets and qualifying bombs only', () => {
    const quad = ['3c','3s','3d','3h']
    const rocket = ['Xj','Yj']
    const plays = n === 3 ? [[quad,2],[rocket,2]] : [
      [quad,1],[[...quad,'3c'],1],[[...quad,'3c','3s'],2],[[...quad,...quad],2],[[...rocket,...rocket],2]
    ]
    for (const [hand, factor] of plays) {
      const r = begin(n)
      r.hand.seats[0].cards = hand.slice()
      action(r, 'play', hand.map((_,i)=>i))
      assert.equal(r.hand.phase,'complete')
      const value = 3*factor*2
      assert.deepEqual(scores(r), [value*(n-1), ...Array(n-1).fill(-value)])
    }
  })

  test(n+' seats: full games finish, preserve points, and survive JSON round trips', () => {
    let seed = 789
    const chance = limit => (seed = (Math.imul(1664525,seed)+1013904223)>>>0) % limit
    let r = table(n)
    for (let round=0; round<20; round++) {
      const before = scores(r)
      startLand(r)
      let turns = 0
      const played = []
      while (r.hand.phase !== 'complete') {
        assert.ok(++turns <= n*(pack.length+5))
        r = JSON.parse(JSON.stringify(r))
        const h = r.hand
        const options = legalLand(r,h.actor)
        if (h.phase === 'bid') {
          const bids = options.bids
          action(r, 'bid', bids[h.bid ? chance(bids.length) : 1+chance(3)])
        } else if (options.pass && (!options.hint.length || chance(4) === 0)) action(r,'pass')
        else {
          const indices = options.hint
          assert.ok(indices.length)
          const seat = h.actor
          const count = h.seats[seat].cards.length
          played.push(...indices.map(i => h.seats[seat].cards[i]))
          action(r,'play',indices)
          assert.equal(h.seats[seat].cards.length, count-indices.length)
        }
      }
      assert.equal(r.hand.actor,null)
      assert.deepEqual([...played,...cards(r.hand)].sort(), pack.slice().sort())
      const delta = scores(r).map((value,i) => value-before[i])
      assert.equal(delta.reduce((a,b) => a+b,0), 0)
      const who = r.hand.landlord
      const sign = r.hand.seats[who].cards.length ? -1 : 1
      const unit = r.hand.bid * r.hand.multiplier
      assert.ok(unit > 0)
      assert.deepEqual(delta, before.map((_,i) => sign*unit*(i === who ? n-1 : -1)))
    }
  })
}

test('double-deck hints choose both distinct indices for two identical cards', () => {
  const r = begin(4)
  r.hand.seats[0].cards = ['5c','5c']
  const {hint} = legalLand(r,0)
  assert.deepEqual(hint.slice().sort(), [0,1])
  action(r, 'play', hint)
  assert.equal(r.hand.phase, 'complete')
  assert.equal(r.hand.seats[0].cards.length, 0)
})
