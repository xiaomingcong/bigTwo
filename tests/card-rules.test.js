const assert = require('assert')
const rules = require('../utils/card-rules')

const card = (rank, suit) => ({ id: `${rank}${suit}`, rank, suit })

assert.strictEqual(rules.classify([card('A', 'S'), card('2', 'D'), card('3', 'C'), card('4', 'H'), card('5', 'S')]).type, 'straight')
assert.strictEqual(rules.classify([card('J', 'S'), card('Q', 'D'), card('K', 'C'), card('A', 'H'), card('2', 'S')]).type, 'invalid')
assert.deepStrictEqual(rules.calculateScores([0, 2, 10, 13]), [84, 76, -36, -124])
assert.deepStrictEqual(rules.calculateScores([0, 9, 9, 10]), [66, -6, -6, -54])
assert.deepStrictEqual(rules.dealHands(false).map((hand) => hand.length), [13, 13, 13, 13])
assert.strictEqual(rules.canBeat(rules.classify([card('3', 'D'), card('4', 'H'), card('5', 'S'), card('6', 'C'), card('7', 'D')]), rules.classify([card('3', 'H'), card('3', 'S'), card('3', 'C'), card('4', 'D'), card('4', 'S')])), true)
console.log('card rules tests passed')




