Page({
  data: { roomCode: '' },

  onRoomCodeInput(event) {
    this.setData({ roomCode: event.detail.value })
  },

  createRoom() {
    wx.navigateTo({ url: '/pages/game/game?mode=create' })
  },

  joinRoom() {
    const roomCode = this.data.roomCode.trim()
    if (!roomCode) {
      wx.showToast({ title: '请输入房间号', icon: 'none' })
      return
    }
    wx.navigateTo({ url: `/pages/game/game?mode=join&roomCode=${roomCode}` })
  }
})
