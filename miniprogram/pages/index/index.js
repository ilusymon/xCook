const api = require('../../utils/api')

Page({
  data: {
    user: null,
    partner: null,
    invite: null,
    pairingLoaded: false,
    accountBusy: false,
    accountError: '',
    panel: '',
    code: '',
    codeReady: false,
    actionBusy: false,
    panelError: ''
  },

  onShow() {
    this.visible = true
    if (api.getToken()) this.loadAccount()
  },

  onHide() {
    this.visible = false
    clearTimeout(this.pollTimer)
  },

  onUnload() {
    this.onHide()
  },

  async loadAccount() {
    if (this.data.accountBusy) return
    this.setData({ accountBusy: true, accountError: '' })
    try {
      const user = await getApp().loadUserInfo()
      this.setData({ user })
      await this.refreshPairing()
    } catch (err) {
      this.setData({ accountError: err.message || '登录失败，请重试' })
    } finally {
      this.setData({ accountBusy: false })
    }
  },

  async refreshPairing() {
    clearTimeout(this.pollTimer)
    if (this.data.actionBusy) return
    const revision = this.nextPairingRevision()
    try {
      const pairing = await api.request({ url: '/api/pairing' })
      if (revision !== this.pairingRevision) return
      this.applyPairing(pairing)
    } catch (err) {
      if (revision === this.pairingRevision && !this.data.pairingLoaded) {
        this.setData({ accountError: '配对状态加载失败，请重试' })
      }
    } finally {
      if (revision === this.pairingRevision) this.schedulePairingRefresh()
    }
  },

  applyPairing({ partner, invite }) {
    this.setData({
      partner: partner || null,
      invite: invite || null,
      pairingLoaded: true,
      accountError: '',
      ...(partner ? { panel: '', code: '', codeReady: false, panelError: '' } : {})
    })
  },

  schedulePairingRefresh() {
    clearTimeout(this.pollTimer)
    const { invite, pairingLoaded, user, partner, actionBusy } = this.data
    if (this.visible && user && !partner && !actionBusy && (invite || !pairingLoaded)) {
      this.pollTimer = setTimeout(() => this.refreshPairing(), api.POLL_INTERVAL)
    }
  },

  showInvite() {
    this.setData({ panel: 'invite', panelError: '' })
    if (!this.data.invite) this.createInvite()
  },

  showJoin() {
    this.setData({ panel: 'join', panelError: '' })
  },

  closePanel() {
    if (this.data.actionBusy) return
    this.setData({ panel: '', code: '', codeReady: false, panelError: '' })
  },

  ignoreTap() {},

  async createInvite() {
    if (this.data.actionBusy) return
    await this.runPairingAction(async () => {
      const invite = await api.request({ url: '/api/pairing/invite', method: 'POST' })
      this.setData({ invite })
    })
  },

  copyInvite() {
    if (!this.data.invite || this.data.actionBusy) return
    wx.setClipboardData({
      data: this.data.invite.code,
      fail: () => wx.showToast({ title: '复制失败，请重试', icon: 'none' })
    })
  },

  enterCode(event) {
    const code = event.detail.value.replace(/\s/g, '')
    this.setData({ code, codeReady: /^[0-9]{6}$/.test(code), panelError: '' })
    return code
  },

  async joinPairing() {
    const { code, actionBusy } = this.data
    if (actionBusy || !/^[0-9]{6}$/.test(code)) return
    await this.runPairingAction(async () => {
      const pairing = await api.request({ url: '/api/pairing/join', method: 'POST', data: { code } })
      this.applyPairing(pairing)
      wx.showToast({ title: '配对成功', icon: 'success' })
    })
  },

  nextPairingRevision() {
    this.pairingRevision = (this.pairingRevision || 0) + 1
    return this.pairingRevision
  },

  async runPairingAction(action) {
    clearTimeout(this.pollTimer)
    this.nextPairingRevision()
    this.setData({ actionBusy: true, panelError: '' })
    try {
      await action()
    } catch (err) {
      this.setData({ panelError: err.message || '操作失败，请重试' })
    } finally {
      this.setData({ actionBusy: false })
      if (this.visible && !this.data.partner) this.refreshPairing()
    }
  },

  showPairingDetails() {
    const { user, partner } = this.data
    if (!partner) return
    wx.showModal({
      title: '已配对',
      content: `${user.nickName || '我'} 和 ${partner.nickName || '我的搭档'} 已成功配对。`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  requireLogin() {
    if (this.data.user) return true
    if (!this.data.accountBusy) {
      wx.pageScrollTo({ scrollTop: 0, duration: 200 })
      wx.showToast({ title: '请先微信登录', icon: 'none' })
    }
    return false
  },

  goOrder() {
    if (this.requireLogin()) wx.switchTab({ url: '/pages/order/menu/index' })
  },
  goChef() {
    if (this.requireLogin()) wx.navigateTo({ url: '/pages/chef/dashboard/index' })
  },
  goOrders() {
    if (this.requireLogin()) wx.switchTab({ url: '/pages/order/records/index' })
  },
  goWishlist() {
    if (!this.requireLogin()) return
    getApp().globalData.wishlistRole = 'orderer'
    wx.switchTab({ url: '/pages/order/wishlist/index' })
  }
})
