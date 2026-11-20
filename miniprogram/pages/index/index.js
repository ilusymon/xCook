const { getNavigationLayout } = require('../../utils/navigation')

Page({
  data: {
    navigationHeight: 64,
    welcomeImages: ['/images/welcome-food.png', '/images/welcome-delivery.png', '/images/welcome-order.png']
  },

  onLoad() {
    this.setData({ navigationHeight: getNavigationLayout().navigationHeight })
  },

  goOrder() {
    wx.switchTab({ url: '/pages/order/menu/index' })
  }
})
