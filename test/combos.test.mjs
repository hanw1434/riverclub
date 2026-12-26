import {test} from 'node:test'
import assert from 'node:assert/strict'
import {combo, beats, suggest} from '../combos.mjs'

function cards(ranks) {
  const count = {}
  return Array.from(ranks, r => {
    count[r] = (count[r] ?? 0) + 1
    return r + ('XY'.includes(r) ? 'j' : 'cdhs'[(count[r] - 1) % 4])
  })
}
const get = (r, four = false) => combo(cards(r), four)
const cases = {
  single: ['A','2'], pair: ['33','44'], triple: ['555','666'],
  tripleSingle: ['777Y','3888'], triplePair: ['AAA33','22244'],
  straight: ['34567','89TJQ'], pairRun: ['334455','445566'],
  plane: ['333444','444555'], planeSingle: ['33344466','4445553Y'],
  planePair: ['3334445566','4445553322'],
  quadSingle: ['4444K2','555534'], quadPair: ['3333AA22','44445566'],
  bomb: ['3333','2222']
}

test('all standard three-player shapes compare by main rank regardless of ordering', () => {
  for (const [type, [low, high]] of Object.entries(cases)) {
    const a = combo(cards(low).reverse()), b = get(high)
    assert.equal(a?.type, type, low)
    assert.equal(b?.type, type, high)
    assert.equal(a.length, low.length)
    assert(!beats(a, a))
    assert(beats(a, null))
    assert(beats(b, a), type)
    assert(!beats(a, b))
  }
  assert(!beats(get('444Y'), get('4443')))
  assert(!beats(get('456789'), get('34567')))
  assert(!beats(get('999TTT'), get('334455')))
  assert(beats(get('Y'), get('X')))
  assert(beats(get('X'), get('2')))
  assert(beats(get('3333'), get('2222AAKK')))
  assert(beats(get('XY'), get('2222')))
  assert(!beats(get('XY'), get('XY')))
  assert(!beats(null, null))
})

test('malformed selections, short runs, forbidden wings and high ranks in runs are rejected', () => {
  for (const r of ['', '33333', 'XX','3456','3344','TJQKA2','KKAA22','AAA222',
    '333344','3333XY','333444XY','33334445','3334445555','333444677','33334444']) {
    assert.equal(get(r), null, r)
  }
  assert.equal(combo(['9c','9c']), null)
  assert.equal(combo(['ZZ']), null)
  assert.equal(combo([null]), null)
  assert.equal(get('TJQKA').type, 'straight')
  assert.equal(get('3334445556667778822X').type, 'planeSingle')
  assert.equal(get('2222X3').type, 'quadSingle')
})

test('double deck accepts joker pairs and larger bombs, forbids singles on triples or planes and all quad wings', () => {
  for (const r of ['3334','33344456','333345','33334455','XY','XXY','XXXXXXXX','222222222']) {
    assert.equal(get(r, true), null, r)
  }
  assert.equal(combo(['9c','9c'], true).type, 'pair')
  assert.equal(combo(['9c','9c','9c'], true), null)
  assert.equal(get('KKKXX', true).type, 'triplePair')
  assert.equal(get('333444XXYY', true).type, 'planePair')
  assert.equal(get('XXYY', true).type, 'rocket')
  assert(beats(get('YY', true), get('XX', true), true))
  assert(beats(get('XX', true), get('22', true), true))
  for (let n = 4; n <= 8; n++) {
    const bomb = get('2'.repeat(n), true)
    assert.equal(bomb.type, 'bomb')
    assert(beats(get('XXYY', true), bomb, true))
    if (n < 8) assert(beats(get('3'.repeat(n+1), true), bomb, true))
  }
})

test('hints can answer every shape, select physical duplicates, and avoid illegal wing choices', () => {
  for (const [type, [low, high]] of Object.entries(cases)) {
    const selection = suggest(cards(high + 'Q'), get(low))
    assert.equal(combo(selection)?.type, type)
    assert(beats(combo(selection), get(low)))
  }
  assert.equal(combo(suggest(cards('444555XY'), get('33344467'))).type, 'rocket')
  assert.equal(suggest(cards('3344556677'), get('XY')), null)
  assert.equal(combo(suggest(cards('3333345'), get('2222', true), true), true).length, 5)
  assert.equal(combo(suggest(cards('33344455XXYY'), get('22222222', true), true), true).type, 'rocket')
  assert.equal(suggest(cards('33344455XXYY'), get('XXYY', true), true), null)
  const largest = cards('3333444455556666777788889999TXXYY')
  assert(combo(suggest(largest, null, true), true))
})

test('hint existence agrees with exhaustive subset search on representative hands', () => {
  for (const four of [false, true]) {
    const targets = [null, ...Object.values(cases).flat().concat(['XXYY','XY','33333'])
      .map(r => get(r, four)).filter(Boolean)]
    for (const r of ['456789TJ', '333344577', '44455533XY', '2222XXYY', '5556667788','555556']) {
      const hand = cards(r)
      if (!four && (r.includes('XX') || r.includes('55555'))) continue
      const possible = []
      for (let mask = 1; mask < 2 ** hand.length; mask++) {
        const c = combo(hand.filter((_, i) => mask & (1 << i)), four)
        if (c) possible.push(c)
      }
      for (const prior of targets) {
        const answer = suggest(hand, prior, four)
        assert.equal(Boolean(answer), possible.some(c => beats(c, prior, four)), r + '/' + prior?.type)
        if (!answer) continue
        const copy = hand.slice()
        for (const card of answer) {
          const i = copy.indexOf(card)
          assert(i >= 0)
          copy.splice(i, 1)
        }
        assert(beats(combo(answer, four), prior, four))
      }
    }
  }
})
