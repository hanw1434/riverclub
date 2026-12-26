// Five-card high poker. Each score is a category and five descending base-15
// digits, so comparing numbers breaks ties in the right kicker order.
const ranks = '  23456789TJQKA'
const names = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight',
  'Flush', 'Full house', 'Four of a kind', 'Straight flush']
const unit = 15 ** 5

function five(cards, low = false) {
  const counts = Array(15).fill(0)
  let flush = true
  for (const card of cards) {
    counts[ranks.indexOf(card[0])]++
    if (card[1] !== cards[0][1]) flush = false
  }
  // Descending within each group, e.g. 7 7 J J A => J 7 A
  const single = [], pair = []
  let trips = 0, quads = 0
  for (let r = 14; r >= 2; r--) {
    switch (counts[r]) {
      case 1: single.push(r); break
      case 2: pair.push(r); break
      case 3: trips = r; break
      case 4: quads = r
    }
  }
  let high = 0
  if (single.length === 5) {
    if (single[0] - single[4] === 4) high = single[0]
    else if (!low && single[0] === 14 && single[1] === 5) high = 5
  }
  if (high) return (flush ? 8 : 4) * unit + high * 15 ** 4
  let category = 0
  if (quads) category = 7
  else if (trips) category = pair.length ? 6 : 3
  else if (flush) category = 5
  else category = pair.length
  const digits = quads || trips ? [quads || trips, ...pair, ...single] : [...pair, ...single]
  let score = category
  for (let i = 0; i < 5; i++) score = score * 15 + (digits[i] || 0)
  return score
}

function combinations(cards, count, from = 0, combo = [], out = []) {
  if (!count) out.push(combo.slice())
  else for (let i = from; i <= cards.length - count; i++) {
    combo.push(cards[i])
    combinations(cards, count - 1, i + 1, combo, out)
    combo.pop()
  }
  return out
}

export function evaluate(cards, board, variant) {
  const draw = variant === 'drawmaha' || variant === 'draw27'
  const omaha = variant === 'plo' || variant === 'bomb' || draw
  if ((variant === 'red' ? board.length < 5 : board.length !== 5) || cards.length !== (draw ? 5 : omaha ? 4 : 2))
    throw new Error('Incomplete showdown')
  let score = -1
  if (omaha) {
    const triples = combinations(board, 3)
    for (const pair of combinations(cards, 2)) {
      for (const triple of triples) score = Math.max(score, five([...pair, ...triple]))
    }
  } else {
    // Stream candidate hands, even for a long Red River board.
    const pool = [...cards, ...board]
    const hand = []
    function visit(from) {
      if (hand.length === 5) { score = Math.max(score, five(hand)); return }
      for (let i=from; i<=pool.length-5+hand.length; i++) {
        hand.push(pool[i])
        visit(i+1)
        hand.pop()
      }
    }
    visit(0)
  }
  const category = Math.floor(score / unit)
  const top = Math.floor(score / 15 ** 4) % 15
  const description = category === 8 && top === 14 ? 'Royal flush' : names[category]
  return { score, description }
}

// Only a live player's all-in cap creates a separate pot. A folded player's
// partial contribution is dead money, not another place to split odd chips.
function potsFor(dealt, live, hand) {
  const [largest, runnerUp] = dealt.slice().sort((a, b) => b.total - a.total)
  const refund = largest.total - runnerUp.total
  if (refund > 0) {
    largest.total -= refund
    hand.seats[largest.seat].total = largest.total
    largest.player.stack += refund
    hand.log.push('Returned ' + refund + ' uncalled to ' + largest.player.name)
  }
  hand.pot = dealt.reduce((sum, p) => sum + p.total, 0)
  const caps = [...new Set(live.map(p => p.total))].sort((a, b) => a - b)
  let previous = 0
  return caps.map((cap, index) => {
    const eligible = live.filter(p => p.total >= cap)
    const limit = index === caps.length - 1 ? Infinity : cap
    const amount = dealt.reduce((sum, p) =>
      sum + Math.max(0, Math.min(limit, p.total) - previous), 0)
    previous = cap
    return { amount, eligible }
  })
}

function bounty(room, dealt, winner) {
  const { hand, settings } = room
  if (!settings.bounty || !['nlh', 'pine', 'red'].includes(settings.variant)) return
  const cards = hand.seats[winner.seat].cards
  if (cards.length !== 2 || cards[0][1] === cards[1][1] ||
    cards.map(c => c[0]).sort().join('') !== '27') return
  let amount = 0
  for (const { player } of dealt) {
    if (player.seat === winner.seat) continue
    const paid = Math.min(player.stack, settings.bb * 3)
    player.stack -= paid
    amount += paid
  }
  hand.bounty = { seat: winner.seat, amount }
  hand.log.push(winner.name + ' wins ' + amount + ' in 7–2 bounties')
  winner.amount += amount
  winner.description += ' · 7–2 bounty'
}

export function settle(room) {
  const { hand, settings, button } = room
  // Clockwise order, with the button last, decides indivisible tie chips.
  const order = p => p.seat > button ? p.seat : p.seat + 10
  const dealt = room.players.filter(p => hand.seats[p.seat])
    .map(player => ({ player, seat: player.seat, ...hand.seats[player.seat] }))
    .sort((a, b) => order(a) - order(b))
  const live = dealt.filter(p => !p.folded)
  const showdown = live.length > 1
  const pots = potsFor(dealt, live, hand)
  const draw = showdown && ['drawmaha','draw27'].includes(settings.variant)
  const low = settings.variant === 'draw27'
  const labels = draw ? ['Omaha', low ? '2–7 draw' : 'Draw'] :
    showdown && hand.boards.length === 2 ? ['Board 1','Board 2'] : ['']
  if (showdown) {
    for (const p of live) {
      p.ranks = hand.boards.map(board => evaluate(p.cards, board, settings.variant))
      if (draw) {
        const score = five(p.cards, low)
        const category = Math.floor(score / unit)
        const description = low && !category
          ? p.cards.map(c => c[0]).sort((a,b) => ranks.indexOf(b)-ranks.indexOf(a)).join('–')
          : names[category]
        p.ranks.push({score:low ? -score : score, description})
      }
    }
  }

  const awards = new Map()
  let split = false
  for (const [index, { amount, eligible }] of pots.entries()) {
    if (!amount) continue
    const label = index ? 'Side pot ' + index : 'Main pot'
    for (const [i,part] of labels.entries()) {
      const share = Math.floor(amount / labels.length) + Number(i < amount % labels.length)
      if (!share) continue
      const best = showdown ? Math.max(...eligible.map(p => p.ranks[i].score)) : 0
      const winners = eligible.filter(p => !showdown || p.ranks[i].score === best)
      if (winners.length > 1) split = true
      const prefix = part ? part + ' · ' : ''
      for (const [position, p] of winners.entries()) {
        const won = Math.floor(share / winners.length) + Number(position < share % winners.length)
        if (!won) continue
        const description = prefix + (showdown ? p.ranks[i].description : 'Uncontested')
        const award = awards.get(p.seat) || {
          seat: p.seat, name: p.player.name, amount: 0, descriptions: new Set()
        }
        award.amount += won
        award.descriptions.add(description)
        awards.set(p.seat, award)
        hand.log.push(label + ' · ' + p.player.name + ' wins ' + won + ' · ' + description)
      }
    }
  }
  hand.winners = []
  for (const award of awards.values()) {
    award.description = [...award.descriptions].join(' / ')
    if (!split && awards.size === 1) bounty(room, dealt, award)
    const { seat, amount, description } = award
    room.players.find(p => p.seat === seat).stack += amount
    hand.winners.push({ seat, amount, description })
  }
}
