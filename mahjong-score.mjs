// Riverclub Hong Kong house rules. Tile numbers 0–26 are three suits in
// rank order, 27–30 winds, 31–33 dragons, 34–41 flowers and seasons.
// Score the completed hand, including the winning tile, without reordering it.
const payments = [0, 0, 0, 8, 16, 24, 32, 48, 64, 96, 128]
const orphans = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
const limit = name => ({fan: 10, patterns: [name + ' +10'], base: payments[10]})
const regular = tile => Number.isInteger(tile) && tile >= 0 && tile < 34

function validSet(meld) {
  if (!Array.isArray(meld?.tiles)) return false
  const group = meld.tiles
  if (group.length !== 3 && group.length !== 4) return false
  if (group.every(t => t === group[0])) return true
  if (group.length !== 3) return false
  const [a,b,c] = group.slice().sort((x,y) => x-y)
  return a < 27 && a % 9 < 7 && b === a + 1 && c === a + 2
}

// Each recursion consumes the smallest remaining tile. It either belongs
// to a triplet or starts a chow. Enumerate both when counts permit it.
function split(counts, pungs, visit) {
  const t = counts.findIndex(n => n > 0)
  if (t < 0) return visit(pungs)
  if (counts[t] >= 3) {
    counts[t] -= 3
    split(counts, [...pungs, t], visit)
    counts[t] += 3
  }
  if (t < 27 && t % 9 < 7 && counts[t+1] && counts[t+2]) {
    counts[t]--; counts[t+1]--; counts[t+2]--
    split(counts, pungs, visit)
    counts[t]++; counts[t+1]++; counts[t+2]++
  }
}

export function scoreMJ({tiles, melds = [], flowers = [], withFlowers = true, wind = 0, round = 0,
  self, last, replacement, rob, heaven, earth}) {
  if (!Array.isArray(tiles) || !Array.isArray(melds) || melds.length > 4 ||
      tiles.length !== 14 - 3 * melds.length || !melds.every(validSet)) return null
  if (!Array.isArray(flowers) || (!withFlowers && flowers.length) || new Set(flowers).size !== flowers.length ||
      !flowers.every(t => Number.isInteger(t) && t >= 34 && t <= 41)) return null
  const all = tiles.concat(...melds.map(m => m.tiles))
  const copies = Array(34).fill(0)
  for (const t of all) if (!regular(t) || ++copies[t] > 4) return null
  const counts = Array(34).fill(0)
  for (const t of tiles) counts[t]++
  if (!melds.length && orphans.every(t => counts[t]) && all.every(t => orphans.includes(t)))
    return limit('Thirteen orphans')

  const suits = new Set(all.filter(t => t < 27).map(t => Math.floor(t / 9)))
  const honors = all.some(t => t >= 27)
  const closed = melds.every(m => m.concealed)
  const gates = !melds.length && suits.size === 1 && !honors &&
    [3,1,1,1,1,1,1,1,3].every((n,i) => counts[9*Math.floor(tiles[0]/9)+i] >= n)
  let best = null
  // Only award bonuses and limits after identifying a valid winning shape.
  function consider(pair, pungs, pairs = false) {
    const winds = pungs.filter(t => t >= 27 && t <= 30).length
    const dragons = pungs.filter(t => t >= 31).length
    if (heaven) { best = limit('Heavenly hand'); return }
    if (earth) { best = limit('Earthly hand'); return }
    if (gates) { best = limit('Nine gates'); return }
    if (melds.length === 4 && melds.every(m => m.tiles.length === 4)) { best = limit('Four kongs'); return }
    if (winds === 4) { best = limit('Big four winds'); return }
    if (winds === 3 && pair >= 27 && pair <= 30) { best = limit('Little four winds'); return }
    if (!suits.size) { best = limit('All honors'); return }
    if (!honors && all.every(t => t % 9 === 0 || t % 9 === 8)) { best = limit('All terminals'); return }

    const patterns = []
    let fan = 0
    function add(name, n = 1) {
      patterns.push(name + ' +' + n)
      fan += n
    }
    if (pairs) add('Seven pairs', 3)
    else if (pungs.length === 0) add('All chows')
    else if (pungs.length === 4) add('All pungs', 3)
    if (suits.size === 1) {
      if (honors) add('Half flush', 3)
      else add('Pure flush', 7)
    }
    if (dragons === 3) add('Big three dragons', 8)
    else if (dragons === 2 && pair >= 31) add('Little three dragons', 5)
    else for (const t of pungs) if (t >= 31) add(['Red','Green','White'][t-31] + ' dragon')
    if (pungs.includes(27 + wind)) add('Seat wind')
    if (pungs.includes(27 + round)) add('Round wind')
    if (closed) add('Concealed')
    if (self) add('Self draw')
    if (replacement) add('Kong replacement')
    if (rob) add('Robbing a kong')
    if (last) add(self ? 'Last draw' : 'Last discard')
    if (withFlowers && !flowers.length) add('No flowers or seasons')
    else if (flowers.length === 8) add('All flowers and seasons', 8)
    else if (flowers.length) for (const [start, name] of [[34,'flower'], [38,'season']]) {
      if (flowers.filter(t => t >= start && t < start + 4).length === 4) add('All ' + name + 's', 2)
      else if (flowers.includes(start + wind)) add('Seat ' + name)
    }
    if (!best || fan > best.fan) best = {fan, patterns, base: payments[Math.min(fan, 10)]}
  }
  if (!melds.length && counts.filter(n => n === 2).length === 7) consider(null, [], true)
  const fixed = melds.filter(m => m.tiles[0] === m.tiles[1]).map(m => m.tiles[0])
  for (let pair = 0; pair < 34; pair++) {
    if (counts[pair] < 2) continue
    counts[pair] -= 2
    split(counts, fixed, pungs => consider(pair, pungs))
    counts[pair] += 2
  }
  return best
}
