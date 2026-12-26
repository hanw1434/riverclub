// Dou Dizhu / Fight the Landlord. Rank alone breaks ties, and only the
// main group (never the attached cards) determines the rank of a play.
const order = '3456789TJQKA2XY'
const ace = order.indexOf('A')
const small = order.indexOf('X')
const big = order.indexOf('Y')

// [type, title, core copies per rank, minimum consecutive ranks,
//  cards per wing, wings per core rank]. A minimum of one means a fixed
// single rank. The same shape table drives both validation and hints.
const shapes = [
  ['single', 'Single', 1, 1, 0, 0],
  ['pair', 'Pair', 2, 1, 0, 0],
  ['triple', 'Triple', 3, 1, 0, 0],
  ['tripleSingle', 'Triple + single', 3, 1, 1, 1],
  ['triplePair', 'Triple + pair', 3, 1, 2, 1],
  ['straight', 'Straight', 1, 5, 0, 0],
  ['pairRun', 'Consecutive pairs', 2, 3, 0, 0],
  ['plane', 'Airplane', 3, 2, 0, 0],
  ['planeSingle', 'Airplane + singles', 3, 2, 1, 1],
  ['planePair', 'Airplane + pairs', 3, 2, 2, 1],
  ['quadSingle', 'Four + two singles', 4, 1, 1, 2],
  ['quadPair', 'Four + two pairs', 4, 1, 2, 2]
]
const doubles = shapes.filter(([, , core, , wing]) => core !== 4 && wing !== 1)

function groups(cards, four) {
  if (!Array.isArray(cards) || !cards.length || cards.length > (four ? 33 : 20)) return null
  const pile = Array.from({length: order.length}, () => [])
  const copies = four ? 2 : 1
  for (const card of cards) {
    if (typeof card !== 'string' || !/^(?:[3-9TJQKA2][cdhs]|[XY]j?)$/.test(card)) return null
    const rank = order.indexOf(card[0])
    const stack = pile[rank]
    if (rank >= small ? stack.length >= copies : stack.filter(c => c === card).length >= copies) return null
    stack.push(card)
  }
  return pile
}

export function combo(cards, four = false) {
  const pile = groups(cards, four)
  if (!pile) return null
  const length = cards.length
  const present = pile.map((_, rank) => rank).filter(r => pile[r].length)
  const jokers = pile[small].length + pile[big].length
  if (length === jokers && jokers === (four ? 4 : 2))
    return {type: 'rocket', rank: big, length, label: 'Rocket'}
  if (present.length === 1 && length >= 4)
    return {type: 'bomb', rank: present[0], length, label: length === 4 ? 'Bomb' : length + '-card bomb'}
  if (!four && jokers > 1) return null

  for (const [type, label, copies, min, wing, wings] of four ? doubles : shapes) {
    const span = length / (copies + wings * wing)
    if (!Number.isInteger(span) || (min === 1 ? span !== 1 : span < min)) continue
    const core = present.filter(r => pile[r].length === copies)
    if (core.length !== span) continue
    const rank = core[span - 1]
    if (min > 1 && (rank > ace || rank - core[0] + 1 !== span)) continue
    if (wing) {
      // A pair can serve as two single airplane wings. Quad attachments
      // and all attached pairs must use distinct ranks.
      const rest = present.filter(r => pile[r].length !== copies)
      if (rest.some(r => type === 'planeSingle' ? pile[r].length > 2 : pile[r].length !== wing)) continue
    }
    return {type, rank, length, label}
  }
  return null
}

export function beats(play, prior, four = false) {
  if (!play || prior?.type === 'rocket') return false
  if (!prior || play.type === 'rocket') return true
  if (play.type === 'bomb') {
    if (prior.type !== 'bomb') return true
    if (four && play.length !== prior.length) return play.length > prior.length
  }
  return play.type === prior.type && play.length === prior.length && play.rank > prior.rank
}

// Generate core intervals, not subsets of the hand. All ways of attaching
// wings to one interval compare identically, so one legal choice suffices.
function attach(pile, first, last, count, size, allowPair) {
  const choices = []
  for (let r = 0; r < pile.length; r++) {
    if ((r >= first && r <= last) || pile[r].length < size) continue
    const cost = r + 15 * (pile[r].length - size) + (r >= small ? 40 : 0)
    choices.push({r, cost})
    if (allowPair && pile[r].length >= 2) choices.push({r, cost: cost + 1})
  }
  choices.sort((a, b) => a.cost - b.cost)
  const used = Array(order.length).fill(0)
  const selected = []
  let joker = false
  for (const {r} of choices) {
    if (size === 1 && r >= small) {
      if (joker) continue
      joker = true
    }
    selected.push(...pile[r].slice(used[r], used[r] + size))
    used[r] += size
    if (selected.length === count * size) return selected
  }
  return null
}

export function suggest(cards, prior = null, four = false) {
  if (prior?.type === 'rocket') return null
  const pile = groups(cards, four)
  if (!pile) return null
  if (beats(combo(cards, four), prior, four)) return cards.slice()

  let best = null, cost = Infinity
  for (const [type, , copies, min, size, wings] of four ? doubles : shapes) {
    if (prior && prior.type !== type) continue
    const width = copies + size * wings
    const limit = min === 1 ? 1 : Math.min(ace + 1, Math.floor(cards.length / width))
    for (let span = min; span <= limit; span++) {
      if (prior && span * width !== prior.length) continue
      const highest = min === 1 ? big : ace
      for (let rank = Math.max(span - 1, (prior?.rank ?? -1) + 1); rank <= highest; rank++) {
        const first = rank - span + 1
        const core = pile.slice(first, rank + 1)
        if (core.some(stack => stack.length < copies)) continue
        const extras = wings ? attach(pile, first, rank, span * wings, size, type === 'planeSingle') : []
        if (!extras) continue
        const move = core.flatMap(stack => stack.slice(0, copies)).concat(extras)
        // Prefer low, long leads and avoid dismantling bombs or pairs.
        let penalty = rank - move.length * 4
        for (const stack of core) {
          if (stack.length >= 4) penalty += 32
          else if (stack.length > copies) penalty += 4
        }
        if (penalty < cost && beats(combo(move, four), prior, four)) {
          best = move
          cost = penalty
        }
      }
    }
  }
  if (best) return best
  for (let length = 4; length <= (four ? 8 : 4); length++) {
    for (const stack of pile) {
      if (stack.length < length) continue
      const move = stack.slice(0, length)
      if (beats(combo(move, four), prior, four)) return move
    }
  }
  const rocket = pile[small].concat(pile[big])
  return rocket.length === (four ? 4 : 2) ? rocket : null
}
