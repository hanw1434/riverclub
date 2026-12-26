import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, settle } from '../settle.mjs'

const cards = s => s.match(/../g) || []
const rank = (hole, board, variant = 'nlh') => evaluate(cards(hole), cards(board), variant)

function play(entries, boards = [], variant = 'nlh', bounty = false, button = 0) {
  const seats = {}
  const players = []
  let initial = 0
  for (const [seat, hole, total, folded = false, stack = 0] of entries) {
    seats[seat] = { cards: cards(hole), total, folded }
    players.push({ seat, name: 'Player' + seat, stack })
    initial += stack + total
  }
  const hand = { boards: boards.map(cards), log: [], seats }
  players.push({ seat: 9, name: 'Sitting out', stack: 1000 })
  settle({ hand, players, button, settings: { variant, bounty, bb: 2 } })
  assert.equal(players.pop().stack, 1000)
  assert.equal(players.reduce((sum, p) => sum + p.stack, 0), initial)
  return { ...hand, stacks: players.map(p => p.stack) }
}

test('category ordering and wheel straight, including royal flush', () => {
  const cases = [
    ['Ad3s', 'KcTd8h4s2c', 'High card'],
    ['2d3s', 'KcTd8h4s2c', 'One pair'],
    ['2d4c', 'KcTd8h4s2c', 'Two pair'],
    ['2d2h', 'KcTd8h4s2c', 'Three of a kind'],
    ['As3d', 'Kc5d8h4s2c', 'Straight'],
    ['6s3d', 'Kc5d8h4s2c', 'Straight'],
    ['7h3h', 'Kh5d8h4h2c', 'Flush'],
    ['2d2h', 'KcKd8h4s2c', 'Full house'],
    ['2d2h', 'Kc2s8h4s2c', 'Four of a kind'],
    ['Ah3h', 'Kc5h8h4h2h', 'Straight flush'],
    ['AhKh', 'Th5dQh4sJh', 'Royal flush']
  ]
  let prev = -1
  for (const [hole, board, expected] of cases) {
    const { score, description } = rank(hole, board)
    assert.equal(description, expected)
    assert(score > prev)
    prev = score
  }
  assert.equal(rank('KhQs', 'Ad2d3d4d5d').score, rank('3s4s', 'Ad2d3d4d5d').score)
  assert.equal(rank('AdAs', 'AhKsKdKh6c').score, rank('AdAc', 'AsKcKdJh3s').score)
  assert(rank('Ad4s', '2d2s2h2c8c').score > rank('Qd4s', '2d2s2h2c8c').score)
  assert(rank('Ad4s', 'JdJs7h7c8c').score > rank('Qd4s', 'JdJs7h7c8c').score)
  assert(rank('Ad4s', 'JdJsKhTc8c').score > rank('Qd4s', 'JdJsKhTc8c').score)
})

test('Omaha rejects playing board, one-card flushes and three-card straights', () => {
  assert.equal(rank('2c3d4s5c', 'AhKhQhJhTh', 'plo').description, 'High card')
  assert.equal(rank('AhKh4s5c', '2s9hQhJhTh', 'plo').description, 'Royal flush')
  assert.equal(rank('AhKd4s5c', '2h9hQhJh7d', 'bomb').description, 'High card')
  assert.equal(rank('AhKdQs5c', '2h4h6hJhTd', 'plo').description, 'High card')
})

test('multiple side pots, sparse seats, dead chips and uncalled refund', () => {
  const hand = play([
    [2, 'AsAc', 10], [6, 'KhKd', 20], [3, 'QcQd', 30], [8, 'JdJs', 40], [4, '8h9h', 15, true]
  ], ['2c3d5c7d8s'])
  assert.deepEqual(hand.stacks, [50, 35, 20, 10, 0])
  assert.equal(hand.pot, 105)
  assert.equal(hand.seats[8].total, 30)
  assert.equal(hand.winners.length, 3)
  assert(hand.log.some(l => l.includes('Returned 10')))
})

test('odd chip goes to first tied player clockwise after button, including wraparound', () => {
  const entries = [[2, '3h5h', 5], [7, '7c9s', 5], [8, '2c3c', 5, true]]
  assert.deepEqual(play(entries, ['AdKdQdJdTd'], 'nlh', false, 2).stacks, [7, 8, 0])
  assert.deepEqual(play(entries, ['AdKdQdJdTd'], 'nlh', false, 8).stacks, [8, 7, 0])
})

test('double board splits each side pot independently, first board gets odd chip', () => {
  const hand = play([
    [2, 'AsAc4c5d', 5], [5, 'KdKs9s9d', 10], [8, 'QsQc6d7h', 10]
  ], ['Ah3s4h8cJh', 'KhTs2s8d3c'], 'bomb')
  assert.deepEqual(hand.stacks, [8, 17, 0])
  assert.match(hand.winners.find(w => w.seat === 5).description, /Board 2/)
})

test('double-board quartering with tied second board', () => {
  const hand = play([
    [1, 'AsAc4c5d', 10], [3, 'AdKd7s5s', 10]
  ], ['Ah3s4h8cJh', '2h3h4s9cTc'], 'bomb')
  assert.deepEqual(hand.stacks, [15, 5])
})

test('fold win returns uncalled chips and awards 3BB offsuit bounty capped by each stack', () => {
  const hand = play([[3, '7s2c', 25], [0, 'KdKc', 10, true, 2], [7, 'JsJc', 1, true, 10]],
    [], 'nlh', true)
  assert.deepEqual(hand.stacks, [44, 0, 4])
  assert.equal(hand.pot, 21)
  assert.deepEqual(hand.bounty, { seat: 3, amount: 8 })
  assert.equal(hand.winners[0].amount, 29)
})

test('Pineapple qualifies only after discarding, suited 7-2 never qualifies', () => {
  for (const [hole, amount] of [['7s2s', 0], ['2s7c3s', 0], ['2s7c', 6]]) {
    const hand = play([[2, hole, 10], [3, 'AdAs', 10, true, 10]], [], 'pine', true)
    assert.equal(hand.bounty?.amount || 0, amount)
  }
})

test('no 7-2 payout on tied board or a shared win across main and side pots', () => {
  const entries = [[1, '2c7s', 4], [3, 'AdAc', 10, false, 50], [8, 'QcQs', 10, false, 50]]
  assert.equal(play(entries, ['ThJhQhKhAh'], 'nlh', true).bounty, undefined)
  const hand = play(entries, ['7d7h9dTc5s'], 'nlh', true)
  assert.equal(hand.bounty, undefined)
  assert.deepEqual(hand.stacks, [12, 62, 50])
})
