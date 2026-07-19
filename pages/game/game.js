const rules = require('../../utils/card-rules')

const PLAYER_NAMES = ['我', '陈先生', '林先生', '王小姐']

// 生成指定张数的牌组组合，用于检查是否存在可出的牌。
function combinations(cards, size) {
  const result = []
  function walk(start, picked) {
    if (picked.length === size) {
      result.push(picked.slice())
      return
    }
    for (let index = start; index <= cards.length - (size - picked.length); index += 1) {
      picked.push(cards[index])
      walk(index + 1, picked)
      picked.pop()
    }
  }
  walk(0, [])
  return result
}

Page({
  data: {
    mode: 'create',
    roomCode: '1688',
    selectedIds: [],
    hand: [],
    aiHands: [[], [], []],
    lastPlay: null,
    comparisonPlay: null,
    lastPlayPlayerName: '',
    currentTurn: 0,
    currentPlayerName: '我',
    thinkingSeconds: 0,
    passCount: 0,
    status: '轮到你出牌',
      previewType: '请选择手牌',
    scorePanelVisible: false,
    roundResultVisible: false,
    roundResult: { players: [], remaining: [], scores: [] },
    roomScores: [0, 0, 0, 0],
    soundOn: true,
    musicOn: true
  },

  // 进入房间时只初始化等待状态，真正发牌放在 startGame 中随机完成。
  onLoad(options) {
    this.setData({
      mode: options.mode || 'create',
      roomCode: options.roomCode || '1688',
      hand: [],
      aiHands: [[], [], []],
      readyPlayers: [false, true, true, true],
      readyCount: 3,
      gameStarted: false,
      status: '其他玩家已准备，请点击准备',
      roomScores: this.loadRoomScores(options.roomCode || '1688')
    })
  },

  // 四名玩家全部准备后才开始发牌。
  ready() {
    if (this.data.gameStarted || this.data.readyPlayers[0]) return
    const readyPlayers = this.data.readyPlayers.slice()
    readyPlayers[0] = true
    this.setData({
      readyPlayers,
      readyCount: readyPlayers.filter((ready) => ready).length,
      status: readyPlayers.every((ready) => ready) ? '正在发牌' : '等待其他玩家准备'
    }, () => {
      if (readyPlayers.every((ready) => ready)) this.startGame()
    })
  },

  // 每局重新洗牌，四名玩家各获得 13 张牌。
  startGame() {
    if (this.data.gameStarted) return
    const hands = rules.dealHands(true)
    const starter = hands.findIndex((playerHand) => playerHand.some((card) => card.id === '3D'))
    const aiHands = hands.slice(1).map((playerHand) => playerHand.map((card) => ({ ...card })))
    this.setData({
      hand: hands[0].map((card) => ({ ...card, selected: false })),
      aiHands,
      lastPlay: null,
      comparisonPlay: null,
      lastPlayPlayerName: '',
      selectedIds: [],
      passCount: 0,
      gameStarted: true,
      currentTurn: starter,
      currentPlayerName: PLAYER_NAMES[starter],
      status: starter === 0 ? '轮到你出牌' : PLAYER_NAMES[starter] + '思考中 3秒',
      previewType: '请选择手牌',
      errorMessage: ''
    }, () => {
      if (starter !== 0) this.startAiTurn(starter)
    })
  },
  // 返回大厅前二次确认，防止误触退出房间。
  backToLobby() {
    wx.showModal({
      title: '返回大厅',
      content: '确定要退出当前房间吗？',
      confirmText: '确定',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) wx.navigateBack({ delta: 1 })
      }
    })
  },

  toggleSound() {
    this.setData({ soundOn: !this.data.soundOn })
  },

  toggleMusic() {
    this.setData({ musicOn: !this.data.musicOn })
  },
  loadRoomScores(roomCode) {
    return wx.getStorageSync('roomScores_' + roomCode) || [0, 0, 0, 0]
  },

  toggleScorePanel() {
    this.setData({ scorePanelVisible: !this.data.scorePanelVisible })
  },

  closeScorePanel() {
    this.setData({ scorePanelVisible: false })
  },

  stopModalTap() {},

  closeRoundResult() {
    this.setData({
      roundResultVisible: false,
      hand: [],
      aiHands: [[], [], []],
      lastPlay: null,
      comparisonPlay: null,
      lastPlayPlayerName: '',
      selectedIds: [],
      currentTurn: 0,
      currentPlayerName: '我',
      thinkingSeconds: 0,
      passCount: 0,
      readyPlayers: [false, true, true, true],
      readyCount: 3,
      gameStarted: false,
      previewType: '等待所有玩家准备',
    errorMessage: '',
      status: '其他玩家已准备，请点击准备'
    })
  },

  onUnload() {
    this.clearThinkingTimer()
  },

  // 单击手牌时切换选中状态。
  toggleCard(event) {
    if (!this.data.gameStarted) return
    if (this._suppressNextTap) {
      this._suppressNextTap = false
      return
    }
    const id = event.currentTarget.dataset.id
    const isSelected = this.data.selectedIds.includes(id)
    this.updateSelection([id], !isSelected)
  },

  // 按住手牌开始拖动选牌。
  startSelect(event) {
    if (!this.data.gameStarted) return
    const index = Number(event.currentTarget.dataset.index)
    this._dragging = true
    this._dragStartIndex = index
    this._dragLastIndex = index
    this._dragVisited = new Set([index])
    this._suppressNextTap = true
    this.toggleSelectionAt(index)

    wx.createSelectorQuery()
      .selectAll('.playing-card')
      .boundingClientRect((rects) => {
        this._cardRects = rects || []
      })
      .exec()
  },

  // 拖动经过的每张牌只切换一次，支持连续选中或取消。
  moveSelect(event) {
    if (!this.data.gameStarted || !this._dragging || !event.touches || !event.touches.length) return
    const touch = event.touches[0]
    const index = this._cardRects.findIndex((rect) => (
      touch.clientX >= rect.left &&
      touch.clientX <= rect.right &&
      touch.clientY >= rect.top &&
      touch.clientY <= rect.bottom
    ))
    if (index < 0 || index === this._dragLastIndex) return

    const start = Math.min(this._dragLastIndex, index)
    const end = Math.max(this._dragLastIndex, index)
    for (let cursor = start; cursor <= end; cursor += 1) {
      if (!this._dragVisited.has(cursor)) {
        this._dragVisited.add(cursor)
        this.toggleSelectionAt(cursor)
      }
    }
    this._dragLastIndex = index
  },

  endSelect() {
    if (!this._dragging) return
    this._dragging = false
    this._dragStartIndex = -1
    this._dragLastIndex = -1
    this._dragVisited = new Set()
    setTimeout(() => {
      this._suppressNextTap = false
    }, 300)
  },

  toggleSelectionAt(index) {
    const hand = this.data.hand.map((card, cardIndex) => (
      cardIndex === index ? { ...card, selected: !card.selected } : card
    ))
    const selectedIds = hand.filter((card) => card.selected).map((card) => card.id)
    const selectedCards = hand.filter((card) => card.selected)
    const result = selectedCards.length ? rules.classify(selectedCards) : { name: '请选择手牌' }
    const previous = this.data.comparisonPlay ? rules.classify(this.data.comparisonPlay) : null
    const errorMessage = selectedCards.length && previous && !rules.isValidPlay(selectedCards, previous) ? '没有大于对手的牌型' : ''
    this.setData({ hand, selectedIds, previewType: result.name, errorMessage })
  },

  updateSelection(ids, selected) {
    const idSet = new Set(ids)
    const hand = this.data.hand.map((card) => (
      idSet.has(card.id) ? { ...card, selected } : card
    ))
    const selectedIds = hand.filter((card) => card.selected).map((card) => card.id)
    const selectedCards = hand.filter((card) => card.selected)
    const result = selectedCards.length ? rules.classify(selectedCards) : { name: '请选择手牌' }
    const previous = this.data.comparisonPlay ? rules.classify(this.data.comparisonPlay) : null
    const errorMessage = selectedCards.length && previous && !rules.isValidPlay(selectedCards, previous) ? '没有大于对手的牌型' : ''
    this.setData({ hand, selectedIds, previewType: result.name, errorMessage })
  },

  // 处理过牌，并统计连续过牌次数。
  applyPass(playerIndex) {
    const passCount = this.data.passCount + 1
    const resetComparison = passCount >= 3
    const hand = playerIndex === 0
      ? this.data.hand.map((card) => ({ ...card, selected: false }))
      : this.data.hand

    this.setData({
      hand,
      selectedIds: playerIndex === 0 ? [] : this.data.selectedIds,
      passCount: resetComparison ? 0 : passCount,
      comparisonPlay: resetComparison ? null : this.data.comparisonPlay,
      previewType: playerIndex === 0 ? '请选择手牌' : this.data.previewType,
      errorMessage: '',
      status: playerIndex === 0 ? '你已过牌，等待下一位' : PLAYER_NAMES[playerIndex] + '已过牌'
    })
  },

  pass() {
    if (!this.data.gameStarted || this.data.currentTurn !== 0) return
    this.applyPass(0)
    this.advanceTurn()
  },

  // 校验玩家选择的牌并提交出牌。
  play() {
    if (!this.data.gameStarted || this.data.currentTurn !== 0) return

    const selected = this.data.hand.filter((card) => this.data.selectedIds.includes(card.id))
    const previous = this.data.comparisonPlay ? rules.classify(this.data.comparisonPlay) : null
    if (!rules.isValidPlay(selected, previous)) {
      this.setData({ errorMessage: previous ? '没有大于对手的牌型' : '牌型无效' })
      return
    }

    const remaining = this.data.hand.filter((card) => !this.data.selectedIds.includes(card.id))
    if (!remaining.length) {
      this.finishGame([0, this.data.aiHands[0].length, this.data.aiHands[1].length, this.data.aiHands[2].length])
      return
    }

    this.setData({
      hand: remaining.map((card) => ({ ...card, selected: false })),
      lastPlay: selected,
      comparisonPlay: selected,
      lastPlayPlayerName: PLAYER_NAMES[0],
      selectedIds: [],
      passCount: 0,
      previewType: '请选择手牌',
      errorMessage: '',
      status: '你已出牌，等待下一位'
    })
    this.advanceTurn()
  },

  // 判断当前手牌中是否存在能压过上一手的牌型。
  hasPlayableResponse() {
    if (!this.data.comparisonPlay || !this.data.comparisonPlay.length) return true
    const previous = rules.classify(this.data.comparisonPlay)
    const size = this.data.comparisonPlay.length
    const candidates = combinations(this.data.hand, size)
    return candidates.some((cards) => rules.isValidPlay(cards, previous))
  },

  updateTurnHint() {
    const errorMessage = this.hasPlayableResponse() ? '' : '没有大于对手的牌型'
    this.setData({ errorMessage })
  },
  // 按逆时针顺序切换到下一位玩家。
  advanceTurn() {
    const nextTurn = (this.data.currentTurn + 1) % 4
    this.setData({
      currentTurn: nextTurn,
      currentPlayerName: PLAYER_NAMES[nextTurn]
    })

    if (nextTurn === 0) {
      this.setData({ thinkingSeconds: 0, status: '轮到你出牌' }, () => this.updateTurnHint())
      return
    }
    this.startAiTurn(nextTurn)
  },

  // AI 思考三秒后自动出牌或过牌。
  startAiTurn(playerIndex) {
    this.clearThinkingTimer()
    let seconds = 1
    this.setData({
      thinkingSeconds: seconds,
      status: PLAYER_NAMES[playerIndex] + '思考中 ' + seconds + '秒'
    })

    this._thinkingTimer = setInterval(() => {
      seconds -= 1
      if (seconds <= 0) {
        this.clearThinkingTimer()
        this.performAiTurn(playerIndex)
        return
      }
      this.setData({
        thinkingSeconds: seconds,
        status: PLAYER_NAMES[playerIndex] + '思考中 ' + seconds + '秒'
      })
    }, 1000)
  },

  performAiTurn(playerIndex) {
    const handIndex = playerIndex - 1
    const aiHand = this.data.aiHands[handIndex] || []
    const previous = this.data.comparisonPlay ? rules.classify(this.data.comparisonPlay) : null
    const play = this.findAiPlay(aiHand, previous)

    if (play.length) {
      const playedIds = new Set(play.map((card) => card.id))
      const aiHands = this.data.aiHands.slice()
      aiHands[handIndex] = aiHand.filter((card) => !playedIds.has(card.id))

      if (!aiHands[handIndex].length) {
        this.finishGame([
          this.data.hand.length,
          aiHands[0].length,
          aiHands[1].length,
          aiHands[2].length
        ])
        return
      }

      this.setData({
        aiHands,
        lastPlay: play,
        comparisonPlay: play,
        lastPlayPlayerName: PLAYER_NAMES[playerIndex],
        passCount: 0,
        status: PLAYER_NAMES[playerIndex] + '已出牌'
      })
    } else {
      this.applyPass(playerIndex)
    }

    this.advanceTurn()
  },

  // 根据剩余牌数计算本轮积分，并累加到房间总分。
  finishGame(remainingByPlayer) {
    this.clearThinkingTimer()
    const scoresByPlayer = rules.calculateScores(remainingByPlayer)
    const players = PLAYER_NAMES.map((name, index) => ({
      name,
      remaining: remainingByPlayer[index],
      score: scoresByPlayer[index]
    })).sort((a, b) => a.remaining - b.remaining)
    const roomScores = this.data.roomScores.map((score, index) => score + scoresByPlayer[index])

    wx.setStorageSync('roomScores_' + this.data.roomCode, roomScores)
    this.setData({
      roomScores,
      roundResult: {
        players: players.map((player) => player.name),
        remaining: players.map((player) => player.remaining),
        scores: players.map((player) => player.score)
      },
      roundResultVisible: true,
      scorePanelVisible: false,
      status: '本局结束'
    })
  },
  findAiPlay(hand, previous) {
    if (!hand.length) return []
    if (!previous) return [hand[0]]
    const size = this.data.comparisonPlay.length
    const candidates = combinations(hand, size)
    return candidates.find((cards) => rules.isValidPlay(cards, previous)) || []
  },

  clearThinkingTimer() {
    if (this._thinkingTimer) {
      clearInterval(this._thinkingTimer)
      this._thinkingTimer = null
    }
  }
})
