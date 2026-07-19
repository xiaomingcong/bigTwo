const SUITS = ['D', 'C', 'H', 'S']
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']
const SUIT_NAMES = { D: '方块', C: '梅花', H: '红心', S: '黑桃' }
const RANK_VALUES = RANKS.reduce((result, rank, index) => {
  result[rank] = index
  return result
}, {})

const FIVE_CARD_TYPES = { straight: 1, flush: 2, 'full-house': 3, four: 4, 'straight-flush': 5 }

function cardId(rank, suit) {
  return `${rank}${suit}`
}

// 创建一副不含大小王的 52 张牌。
function makeDeck() {
  return RANKS.reduce((deck, rank) => {
    SUITS.forEach((suit) => deck.push({ id: cardId(rank, suit), rank, suit }))
    return deck
  }, [])
}

// 使用 Fisher-Yates 算法随机洗牌。
function shuffleCards(cards) {
  const result = cards.slice()
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = current
  }
  return result
}

// 四名玩家平均发牌，每人 13 张。
function dealHands(randomize = true) {
  const deck = randomize ? shuffleCards(makeDeck()) : makeDeck()
  return [0, 1, 2, 3].map((playerIndex) => sortCards(deck.slice(playerIndex * 13, playerIndex * 13 + 13)))
}
function sortCards(cards) {
  return cards.slice().sort((a, b) => {
    const rankDiff = RANK_VALUES[a.rank] - RANK_VALUES[b.rank]
    return rankDiff || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit)
  })
}

// 识别单张、对子、三条和五张牌组合。
function classify(cards) {
  if (!cards || !cards.length) return { type: 'empty', name: '不出', power: -1 }
  const sorted = sortCards(cards)
  const count = sorted.length
  const rankCounts = sorted.reduce((result, card) => {
    result[card.rank] = (result[card.rank] || 0) + 1
    return result
  }, {})
  const groups = Object.keys(rankCounts).map((rank) => rankCounts[rank]).sort((a, b) => b - a)

  if (count === 1) return { type: 'single', name: '单张', power: cardPower(sorted[0]) }
  if (count === 2 && groups[0] === 2) {
    const pair = sorted[1]
    return { type: 'pair', name: '对子', power: cardPower(pair) }
  }
  if (count === 3 && groups[0] === 3) {
    return { type: 'triple', name: '三条', power: RANK_VALUES[sorted[1].rank] }
  }
  if (count !== 5) return { type: 'invalid', name: '无效牌型', power: -1 }

  const flush = sorted.every((card) => card.suit === sorted[0].suit)
  const straight = isStraight(sorted)
  if (straight && flush) return { type: 'straight-flush', name: '同花顺', power: straightPower(sorted) }
  if (groups[0] === 4) return { type: 'four', name: '四条', power: RANK_VALUES[sorted.find((card) => rankCounts[card.rank] === 4).rank] }
  if (groups[0] === 3 && groups[1] === 2) return { type: 'full-house', name: '葫芦', power: RANK_VALUES[sorted.find((card) => rankCounts[card.rank] === 3).rank] }
  if (flush) return { type: 'flush', name: '同花', power: cardsPower(sorted) }
  if (straight) return { type: 'straight', name: '顺子', power: straightPower(sorted) }
  return { type: 'invalid', name: '无效牌型', power: -1 }
}

function cardPower(card) {
  return RANK_VALUES[card.rank] * SUITS.length + SUITS.indexOf(card.suit)
}

function cardsPower(cards) {
  return sortCards(cards).reduce((power, card) => power * 52 + cardPower(card), 0)
}

// 判断顺子；A2345 合法，JQKA2 不合法。
function isStraight(sorted) {
  const ranks = sorted.map((card) => card.rank)
  if (new Set(ranks).size !== 5) return false
  const normal = ranks.map((rank) => normalRankValue(rank)).sort((a, b) => a - b)
  const consecutive = normal.every((value, index) => index === 0 || value === normal[index - 1] + 1)
  if (consecutive) return true
  return ranks.includes('A') && ranks.includes('2') && ranks.includes('3') && ranks.includes('4') && ranks.includes('5')
}

function normalRankValue(rank) {
  if (rank === 'A') return 14
  if (rank === '2') return 2
  return Number(rank) || ({ J: 11, Q: 12, K: 13 }[rank])
}

function straightPower(sorted) {
  const ranks = sorted.map((card) => card.rank)
  if (ranks.includes('A') && ranks.includes('2') && ranks.includes('3') && ranks.includes('4') && ranks.includes('5')) return 5
  return Math.max(...ranks.map(normalRankValue))
}

// 判断当前牌型能否压过上一手牌。
function canBeat(previous, current) {
  if (!current || current.type === 'empty') return false
  if (!previous || previous.type === 'empty') return current.type !== 'invalid'
  if (previous.type !== current.type) {
    return previous.type in FIVE_CARD_TYPES && current.type in FIVE_CARD_TYPES && FIVE_CARD_TYPES[current.type] > FIVE_CARD_TYPES[previous.type]
  }
  return current.power > previous.power
}

function isValidPlay(cards, previous) {
  const hand = cards || []
  const current = classify(hand)
  return current.type !== 'invalid' && current.type !== 'empty' && canBeat(previous, current)
}

function scoreMultiplier(remaining) {
  if (remaining === 13) return 4
  if (remaining >= 10) return 3
  if (remaining >= 8) return 2
  return 1
}

// 先将剩余牌数换算为基础分，再按名次进行零和结算。
// 按零和结算规则计算四名玩家的本轮积分。
function calculateScores(remainingByRank) {
  const values = remainingByRank.map((remaining) => remaining * scoreMultiplier(remaining))
  const total = values.reduce((sum, value) => sum + value, 0)
  return values.map((value) => total - value - value * 3)
}

module.exports = {
  SUITS,
  RANKS,
  SUIT_NAMES,
  makeDeck,
  shuffleCards,
  dealHands,
  sortCards,
  classify,
  canBeat,
  isValidPlay,
  scoreMultiplier,
  calculateScores
}





