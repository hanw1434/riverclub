// Server-only hand state. The entire state is JSON-safe between requests.
import { settle } from './settle.mjs'

function shuffledDeck() {
  return shuffle( [...'23456789TJQKA'].flatMap(r => [...'cdhs'].map(s => r + s)))
}

function shuffle(deck) {
  const bytes = new Uint32Array(64)
  let left = 0
  for (let i = deck.length; i > 1; i--) {
    // Reject the incomplete last interval to keep each index equally likely.
    let n
    do {
      if (!left) {
        crypto.getRandomValues(bytes)
        left = bytes.length
      }
      n = bytes[--left]
    } while (n >= 2 ** 32 - (2 ** 32 % i))
    const j = n % i
    ;[deck[i - 1], deck[j]] = [deck[j], deck[i - 1]]
  }
  return deck
}

function next(ring, after) {
  return ring.find(s => s > after) ?? ring[0]
}

const player = (room, seat) => room.players.find(p => p.seat === seat)
const live = h => h.ring.filter(s => !h.seats[s].folded)
const canBet = room => live(room.hand).filter(s => player(room, s).stack > 0)
const drawmaha = v => v === 'drawmaha' || v === 'draw27'
const omaha = variant => variant === 'plo' || variant === 'bomb' || drawmaha(variant)

function pay(room, seat, amount) {
  const h = room.hand, p = player(room, seat), state = h.seats[seat]
  p.stack -= amount
  state.bet += amount
  state.total += amount
  h.pot += amount
}

function post(room, seat, amount, label) {
  const h = room.hand, p = player(room, seat)
  const chips = Math.min(p.stack, amount)
  pay(room, seat, chips)
  h.seats[seat].last = label + ' ' + chips
  h.log.push(p.name + ' posts ' + label + ' ' + chips)
}

export function start(room) {
  if (room.hand && room.hand.phase !== 'complete') throw new Error('A hand is in progress')
  const ready = room.players.filter(p => !p.away && p.stack > 0)
  let ring = ready.map(p => p.seat).sort((a, b) => a - b)
  if (ring.length < 2 || ring.length > 10) throw new Error('Deal with 2–10 active players')
  const {variant, sb, bb, ante, straddle} = room.settings
  const bomb = variant === 'bomb'
  if (!['nlh', 'plo', 'pine', 'bomb', 'drawmaha', 'draw27', 'red'].includes(variant)) throw new Error('Unknown variant')
  if (!Number.isSafeInteger(bb) || bb < 1 || (bomb
      ? !Number.isSafeInteger(ante) || ante < 1
      : !Number.isSafeInteger(sb) || sb < 1 || sb > bb)) {
    throw new Error('Invalid stakes')
  }
  room.number = (room.number ?? 0) + 1
  room.button = room.button == null ? ring[0] : next(ring, room.button)
  // Eight active hands leave seven fresh cards after reserving a full board.
  // Rotate the skipped seats just before the button, keeping both blinds in.
  const resting = []
  if (drawmaha(variant) && ring.length > 8) {
    const index = ring.indexOf(room.button)
    const order = [...ring.slice(index), ...ring.slice(0, index)]
    resting.push(...order.slice(8))
    ring = order.slice(0, 8).sort((a,b) => a-b)
  }
  const small = ring.length === 2 ? room.button : next(ring, room.button)
  const big = next(ring, small)
  const utg = next(ring, big)
  const h = room.hand = {
    ring, deck: shuffledDeck(), phase: 'preflop', actor: null,
    sb: bomb ? null : small, bb: bomb ? null : big, straddle: null,
    target: bb, fullRaise: bb, pot: 0, boards: bomb ? [[], []] : [[]],
    seats: {}, log: [], winners: [], bounty: null
  }
  for (const s of ring) {
    h.seats[s] = {cards: [], bet: 0, total: 0, folded: false, discard: null, last: '', actedAt: null}
  }
  if (resting.length) {
    h.resting = resting
    h.log.push('Drawmaha rotation · sitting out this deal: ' + resting.map(s => player(room,s).name).join(', '))
  }
  const count = drawmaha(variant) ? 5 : omaha(variant) ? 4 : variant === 'pine' ? 3 : 2
  let s = room.button
  for (let i = 0; i < count * ring.length; i++) {
    s = next(ring, s)
    h.seats[s].cards.push(h.deck.pop())
  }
  if (bomb) {
    for (const seat of ring) post(room, seat, ante, 'ante')
    street(room, 'flop')
    proceed(room, room.button)
  } else {
    post(room, small, sb, 'SB')
    post(room, big, bb, 'BB')
    const opener = player(room, utg)
    if (straddle && ring.length >= 3 && opener.straddle && opener.stack >= 2 * bb) {
      h.straddle = utg
      h.target = h.fullRaise = 2 * bb
      post(room, utg, h.target, 'straddle')
    }
    proceed(room, h.straddle ?? big)
  }
}

function street(room, phase) {
  const h = room.hand
  h.phase = phase
  h.target = 0
  h.fullRaise = room.settings.bb
  for (const state of Object.values(h.seats)) {
    state.bet = 0
    state.actedAt = null
    if (!state.folded) state.last = ''
  }
  // A virtual deck needs no burns. Ten Omaha seats plus both boards use 50 cards.
  for (const board of h.boards) {
    for (let i = 0; i < (phase === 'flop' ? 3 : 1); i++) board.push(h.deck.pop())
  }
  const title = phase[0].toUpperCase() + phase.slice(1)
  h.log.push(title + ' · ' + h.boards.map(b => b.join(' ')).join(' / '))
  if (phase === 'river' && room.settings.variant === 'pine') {
    h.phase = 'discard'
    h.log.push('Discard one card face up, starting at the small blind')
  }
}

function replaceCards(h, button) {
  // Reserve two fresh community cards. Only past players' discards may be
  // recycled, so nobody can receive their own discards on the same draw.
  const board = h.deck.splice(-2)
  const muck = []
  const order = live(h)
  let seat = next(order, button)
  for (let i=0; i<order.length; i++) {
    const state = h.seats[seat]
    const removed = []
    for (const index of state.exchange) {
      if (!h.deck.length) h.deck = shuffle(muck.splice(0))
      removed.push(state.cards[index])
      state.cards[index] = h.deck.pop()
    }
    muck.push(...removed)
    delete state.exchange
    seat = next(order, seat)
  }
  h.deck.push(...board)
}

function finish(room) {
  const h = room.hand
  h.actor = null
  settle(room)
  h.phase = 'complete'
  h.target = 0
  for (const state of Object.values(h.seats)) state.bet = 0
}

// Advance through empty betting rounds (including all-in runouts). Discarding
// remains mandatory for every live Pineapple hand, even with no chips left.
function proceed(room, after) {
  const h = room.hand
  while (true) {
    const remaining = live(h)
    if (remaining.length < 2) return finish(room)
    if (h.phase === 'draw') {
      const pending = remaining.filter(s => !h.seats[s].exchange)
      if (pending.length) {
        h.actor = next(pending, after)
        return
      }
      replaceCards(h, room.button)
      street(room, 'turn')
      after = room.button
    }
    if (h.phase === 'discard') {
      const waiting = remaining.filter(s => h.seats[s].discard == null)
      if (waiting.length) {
        h.actor = next(waiting, after)
        return
      }
      h.phase = 'river'
      h.log.push('River betting')
      after = room.button
    }
    const active = canBet(room)
    // A lone player with chips can respond to a wager but cannot bet into
    // an empty side pot. A short big blind may be below the nominal blind.
    if (active.length === 1) h.target = Math.max(...remaining.map(s => h.seats[s].bet))
    const waiting = active.filter(s => {
      const state = h.seats[s]
      return state.bet < h.target || (active.length > 1 && state.actedAt === null)
    })
    if (waiting.length) {
      h.actor = next(waiting, after)
      return
    }
    if (h.phase === 'river') {
      const last = h.boards[0].at(-1)
      if (room.settings.variant !== 'red' || !'hd'.includes(last[1])) return finish(room)
    }
    if (h.phase === 'flop' && drawmaha(room.settings.variant)) {
      h.phase = 'draw'
      h.log.push('Draw · stand pat or exchange up to five cards')
      after = room.button
      continue
    }
    street(room, h.phase === 'preflop' ? 'flop' : h.phase === 'flop' ? 'turn' : 'river')
    after = h.phase === 'discard' && remaining.includes(h.sb)
      ? h.ring[(h.ring.indexOf(h.sb) + h.ring.length - 1) % h.ring.length]
      : room.button
  }
}

export function legal(room, seat) {
  const h = room.hand
  if (!h || seat == null || h.actor !== seat || h.phase === 'complete') return null
  if (h.phase === 'draw') return {draw:true}
  if (h.phase === 'discard') return {fold:false, check:false, call:0, min:0, max:0, discard:true}
  const state = h.seats[seat], stack = player(room, seat).stack
  const due = h.target - state.bet
  const call = Math.min(stack, due)
  let min = 0, max = 0
  // Several short all-ins together can reopen the action. A single short
  // all-in does not change the size of the last full raise.
  const reopened = state.actedAt === null || h.target - state.actedAt >= h.fullRaise
  if (reopened && stack > due && canBet(room).length > 1) {
    const allIn = state.bet + stack
    const cap = omaha(room.settings.variant) ? h.target + h.pot + due : allIn
    const floor = Math.min(h.target + h.fullRaise, allIn)
    if (cap >= floor) {
      min = floor
      max = Math.min(allIn, cap)
    }
  }
  return {fold:true, check:call === 0, call, min, max, discard:false}
}

export function act(room, seat, action, amount) {
  const options = legal(room, seat)
  if (!options) throw new Error('It is not your turn')
  const h = room.hand, state = h.seats[seat], p = player(room, seat)
  let message
  if (options.draw) {
    if (action !== 'draw' || !Array.isArray(amount) || amount.length > 5 ||
        new Set(amount).size !== amount.length || amount.some(i => !Number.isInteger(i) || i < 0 || i >= 5))
      throw new Error('Select up to five different cards')
    state.exchange = amount.slice()
    message = amount.length ? 'Draws ' + amount.length : 'Stands pat'
  } else if (options.discard) {
    if (action !== 'discard' || !Number.isInteger(amount) || amount < 0 || amount >= state.cards.length)
      throw new Error('Choose a card to discard')
    state.discard = state.cards.splice(amount, 1)[0]
    message = 'Discards ' + state.discard
  } else if (action === 'fold') {
    state.folded = true
    message = 'Folds'
  } else if (action === 'check' && options.check) {
    message = 'Checks'
  } else if (action === 'call' && options.call > 0) {
    pay(room, seat, options.call)
    message = 'Calls ' + options.call
  } else if (action === 'raise' && options.min && Number.isSafeInteger(amount)
        && amount >= options.min && amount <= options.max) {
    pay(room, seat, amount - state.bet)
    message = (h.target === 0 ? 'Bets ' : 'Raises to ') + amount
    h.fullRaise = Math.max(h.fullRaise, amount - h.target)
    h.target = amount
  } else {
    throw new Error('Invalid action or bet size')
  }
  if (!options.discard && !options.draw) {
    state.actedAt = h.target
    if (p.stack === 0) message += ' (all-in)'
  }
  state.last = message
  h.log.push(p.name + ' ' + message[0].toLowerCase() + message.slice(1))
  proceed(room, seat)
}

// Allow-list fields instead of deleting secrets from a copy. A spectator
// gets the same public information as a seated opponent.
export function view(room, mySeat) {
  const h = room.hand
  if (!h) return null
  const {phase, actor, sb, bb, straddle, target, pot, boards, log, winners, bounty} = h
  const showdown = phase === 'complete' && live(h).length > 1
  const seats = {}
  for (const seat of h.ring) {
    const {cards, bet, total, folded, discard, last} = h.seats[seat]
    const reveal = mySeat === seat || (showdown && !folded) || bounty?.seat === seat
    seats[seat] = {cards: cards.map(c => reveal ? c : null), bet, total, folded, discard, last}
  }
  return {phase, actor, sb, bb, straddle, target, pot, boards, seats, log, winners, bounty, resting:h.resting}
}
