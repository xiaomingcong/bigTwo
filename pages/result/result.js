Page({
  data: {
    scores: [],
    players: [],
    remaining: []
  },

  onLoad() {
    const result = wx.getStorageSync('gameResult') || {
      players: ['我', '王小姐', '林先生', '陈先生'],
      remaining: [0, 2, 10, 13],
      scores: [64, 56, 24, -144]
    }
    this.setData(result)
  },

  backHome() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})