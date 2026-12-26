// Fight the Landlord / Dou Dizhu. Pagat's three- and four-player rules,
// with the first bid rotating one seat per deal and a public winning kitty.
import { combo, beats, suggest } from './combos.mjs'

const ranks = '3456789TJQKA2XY'
const byRank = (a, b) => ranks.indexOf(b[0]) - ranks.indexOf(a[0]) || a.charCodeAt(1) - b.charCodeAt(1)
const player = (room, seat) => room.players.find(p => p.seat === seat)
const next = (ring, seat) => ring.find(s => s < seat) ?? ring[0] // counterclockwise
const prior = h => h.previous.length ? combo(h.previous, h.four) : null
const bidOptions = h => [0, 1, 2, 3].filter(n => n === 0 || n > h.bid)

function dealPack(four) {
  const pack = [...'3456789TJQKA2'].flatMap(r => [...'cdhs'].map(s => r + s))
  pack.push('Xj', 'Yj')
  const deck = four ? pack.concat(pack) : pack
  const buffer = new Uint32Array(128)
  let left = 0
  for (let i = deck.length; i > 1; i--) {
    let x
    do {
      if (!left) {
        crypto.getRandomValues(buffer)
        left = buffer.length
      }
      x = buffer[--left]
    } while (x >= 2 ** 32 - (2 ** 32 % i))
    const j = x % i
    ;[deck[i - 1], deck[j]] = [deck[j], deck[i - 1]]
  }
  return deck
}

export function startLand(room) {
  if (room.hand && room.hand.phase !== 'complete') throw new Error('A hand is in progress')
  const four = room.settings.variant === 'land4'
  if (!four && room.settings.variant !== 'land3') throw new Error('Unknown game')
  const count = four ? 4 : 3
  const ring = room.players.filter(p => !p.away).map(p => p.seat).sort((a, b) => b - a)
  if (ring.length !== count || new Set(ring).size !== count)
    throw new Error('This game needs exactly ' + count + ' active players')
  const deck = dealPack(four)
  room.button = room.button == null ? ring.at(-1) : next(ring, room.button)
  room.number = (room.number ?? 0) + 1
  const seats = {}
  for (const seat of ring) {
    seats[seat] = {cards: deck.splice(0, four ? 25 : 17).sort(byRank), plays: 0, last: ''}
  }
  room.hand = {
    four, ring, phase: 'bid', actor: room.button, seats, kitty: deck, landlord: null,
    bid: 0, highBidder: null, passes: 0, leader: null, previous: [], label: '',
    multiplier: 1, pot: 0, spring: null, winners: [], log: []
  }
}

function bid(room, seat, amount) {
  const h = room.hand
  if (!bidOptions(h).includes(amount)) throw new Error('Pass or bid higher, up to 3')
  const name = player(room, seat).name
  h.seats[seat].last = amount ? 'Bid ' + amount : 'Pass'
  h.log.push(name + (amount ? ' bids ' + amount : ' passes'))
  if (amount) {
    h.bid = h.pot = amount
    h.highBidder = seat
    h.passes = 0
  } else {
    h.passes++
  }
  if (!h.bid && h.passes === h.ring.length) {
    h.phase = 'complete'
    h.actor = null
    h.log.push('Everyone passed. Deal again with no points exchanged.')
  } else if (h.bid === 3 || (h.bid && h.passes === h.ring.length - 1)) {
    h.landlord = h.actor = h.highBidder
    h.passes = 0
    h.phase = 'play'
    for (const state of Object.values(h.seats)) state.last = ''
    h.seats[h.landlord].cards.push(...h.kitty)
    h.seats[h.landlord].cards.sort(byRank)
    h.log.push(player(room, h.landlord).name + ' is landlord · ' + h.kitty.join(' '))
  } else {
    h.actor = next(h.ring, seat)
  }
}

function double(h, reason) {
  h.pot *= 2
  h.multiplier *= 2
  h.log.push(reason + ' · stake doubles to ' + h.pot)
}

function finish(room, seat) {
  const h = room.hand
  const farmers = h.ring.filter(s => s !== h.landlord)
  const landlordWon = seat === h.landlord
  if (landlordWon && farmers.every(s => h.seats[s].plays === 0)) h.spring = 'Spring'
  if (!landlordWon && h.seats[h.landlord].plays === 1) h.spring = 'Anti-spring'
  if (h.spring) double(h, h.spring)
  h.phase = 'complete'
  h.actor = null
  h.log.push(player(room, seat).name + ' went out')
  const description = (landlordWon ? 'Landlord' : 'Farmers') + (h.spring ? ' · ' + h.spring : '')
  for (const s of h.ring) {
    const p = player(room, s)
    const amount = (s === h.landlord ? farmers.length : -1) * (landlordWon ? h.pot : -h.pot)
    p.stack += amount
    if (amount > 0) h.winners.push({seat: s, amount, description})
    h.log.push(p.name + (amount > 0 ? ' +' : ' ') + amount + ' pts')
  }
}

function pass(room, seat) {
  const h = room.hand
  if (!h.previous.length) throw new Error('You must lead with a play')
  h.seats[seat].last = 'Pass'
  h.log.push(player(room, seat).name + ' passes')
  h.actor = next(h.ring, seat)
  if (h.actor === h.leader) {
    // Passes last only until the next play. If every opponent passes,
    // the player who set the target gets to choose a new combination.
    h.previous = []
    h.label = ''
    for (const state of Object.values(h.seats)) state.last = ''
    h.log.push(player(room, h.actor).name + ' leads again')
  }
}

function play(room, seat, indices) {
  const h = room.hand, state = h.seats[seat]
  if (!Array.isArray(indices) || !indices.length || indices.length > state.cards.length ||
      new Set(indices).size !== indices.length ||
      indices.some(i => !Number.isInteger(i) || i < 0 || i >= state.cards.length))
    throw new Error('Select cards from your hand only once')
  const selected = indices.map(i => state.cards[i]).sort(byRank)
  const move = combo(selected, h.four)
  if (!move) throw new Error('Those cards do not form a legal combination')
  if (h.previous.length && !beats(move, prior(h), h.four))
    throw new Error('Beat the last play or pass')
  const used = new Set(indices)
  state.cards = state.cards.filter((_, i) => !used.has(i))
  state.last = h.label = move.label
  state.plays++
  h.previous = selected
  h.leader = seat
  h.log.push(player(room, seat).name + ' · ' + move.label + ' · ' + selected.join(' '))
  if (move.type === 'rocket' || (move.type === 'bomb' && (!h.four || selected.length >= 6)))
    double(h, move.label)
  if (!state.cards.length) finish(room, seat)
  else h.actor = next(h.ring, seat)
}

export function actLand(room, seat, action, amount) {
  const h = room.hand
  if (!h || seat == null || h.actor !== seat || h.phase === 'complete') throw new Error('It is not your turn')
  if (h.phase === 'bid' && action === 'bid') return bid(room, seat, amount)
  if (h.phase === 'play' && action === 'play') return play(room, seat, amount)
  if (h.phase === 'play' && action === 'pass') return pass(room, seat)
  throw new Error(h.phase === 'bid' ? 'Choose a bid' : 'Play cards or pass')
}

export function legalLand(room, seat) {
  const h = room.hand
  if (!h || seat == null || h.actor !== seat || h.phase === 'complete') return null
  if (h.phase === 'bid') return {bids: bidOptions(h)}
  // Each copy of an identical double-deck card needs a separate index.
  const cards = h.seats[seat].cards.slice()
  const recommendation = suggest(cards.slice(), prior(h), h.four) ?? []
  const hint = recommendation.map(card => {
    const index = cards.indexOf(card)
    cards[index] = null
    return index
  })
  return {pass: h.previous.length > 0, hint}
}

export function viewLand(room, mySeat) {
  const h = room.hand
  if (!h) return null
  const {phase, actor, bid, highBidder, landlord, previous, label, leader,
    multiplier, pot, spring, winners, log} = h
  const seats = {}
  for (const seat of h.ring) {
    const {cards, last} = h.seats[seat]
    seats[seat] = {cards: cards.map(c => mySeat === seat ? c : null), last}
  }
  const kitty = h.kitty.map(c => landlord == null ? null : c)
  return {phase, actor, bid, highBidder, landlord, previous, label, leader, multiplier,
    pot, spring, winners, log, seats, kitty}
}
