const api = require('./api')

function resolveMediaUrl(path) {
  if (!path) return ''
  if (isLocalPath(path)) return path

  const base = api.getImageBaseUrl()
  if (!base) return path

  if (isAbsoluteUrl(path)) {
    const legacyBase = api.LEGACY_IMAGE_BASE_URL
    return legacyBase && path.startsWith(`${legacyBase}/`)
      ? `${base}${path.slice(legacyBase.length)}`
      : path
  }

  return `${base}/${String(path).replace(/^\/+/, '')}`
}

function toMediaPath(value) {
  if (!value) return ''
  if (isLocalPath(value) || value.startsWith('cloud://')) {
    return value
  }
  if (!isAbsoluteUrl(value)) {
    return String(value).replace(/^\/+/, '')
  }

  const base = api.getImageBaseUrl()
  if (base && value.startsWith(`${base}/`)) {
    return value.slice(base.length + 1)
  }
  const legacyBase = api.LEGACY_IMAGE_BASE_URL
  if (base && legacyBase && value.startsWith(`${legacyBase}/`)) {
    return value.slice(legacyBase.length + 1)
  }

  return value
}

function normalizeDish(dish) {
  if (!dish) return dish
  const normalized = { ...dish }
  normalized.coverImage = resolveMediaUrl(normalized.coverImage)
  normalized.materials = Array.isArray(dish.materials) ? dish.materials : []
  normalized.optionGroups = Array.isArray(dish.optionGroups) ? dish.optionGroups.map(group => ({
    ...group, options: Array.isArray(group.options) ? group.options : []
  })) : []
  normalized.steps = Array.isArray(normalized.steps)
    ? normalized.steps.map(step => ({
      ...step,
      image: resolveMediaUrl(step.image)
    }))
    : []
  return normalized
}

function denormalizeDish(dish) {
  if (!dish) return dish
  const normalized = { ...dish }
  if (Object.prototype.hasOwnProperty.call(dish, 'coverImage')) {
    normalized.coverImage = toMediaPath(normalized.coverImage)
  }
  if (Array.isArray(dish.steps)) {
    normalized.steps = dish.steps.map(step => ({
      ...step,
      image: toMediaPath(step.image)
    }))
  }
  return normalized
}

function normalizeOrder(order) {
  if (!order) return order
  const resourceId = [
    order._id,
    order.id,
    order.ID,
    order.orderId,
    order.order_id,
    order.wishlistId,
    order.wishlistID,
    order.wishlist_id,
    order.orderNumber,
    order.order_number
  ]
    .find(value => value !== undefined && value !== null && String(value) !== '' && String(value) !== '0')
  return {
    ...order,
    _id: resourceId !== undefined ? String(resourceId) : '',
    items: Array.isArray(order.items)
      ? order.items.map(item => ({
        ...item,
        coverImage: resolveMediaUrl(item.coverImage)
      }))
      : []
  }
}

function normalizeMenuResponse(res) {
  if (!res) return res
  const dishes = {}
  Object.keys(res.dishes || {}).forEach(key => {
    dishes[key] = (res.dishes[key] || []).map(normalizeDish)
  })
  return {
    ...res,
    dishes
  }
}

function normalizeOrdersResponse(res) {
  if (!res) return res
  return {
    ...res,
    orders: Array.isArray(res.orders) ? res.orders.map(normalizeOrder) : []
  }
}

function normalizeOrderDetailResponse(res) {
  if (!res) return res
  return {
    ...res,
    order: normalizeOrder(res.order)
  }
}

function normalizeWishlistResponse(res) {
  if (!res) return res
  return {
    ...res,
    wishlists: Array.isArray(res.wishlists) ? res.wishlists.map(normalizeOrder) : [],
    wishlist: normalizeOrder(res.wishlist)
  }
}

function normalizeFoodRecordsResponse(res) {
  if (!res) return res
  return {
    ...res,
    records: Array.isArray(res.records)
      ? res.records.map(record => ({ ...record, coverImage: resolveMediaUrl(record.coverImage) }))
      : []
  }
}

function isAbsoluteUrl(value) {
  return /^https?:\/\//.test(value)
}

function isLocalPath(value) {
  return value.startsWith('wxfile://') ||
    value.startsWith('http://tmp/') ||
    value.startsWith('http://tmp_') ||
    value.startsWith('http://usr/') ||
    value.startsWith('http://store/')
}

module.exports = {
  resolveMediaUrl,
  toMediaPath,
  normalizeDish,
  denormalizeDish,
  normalizeMenuResponse,
  normalizeOrdersResponse,
  normalizeOrderDetailResponse,
  normalizeWishlistResponse,
  normalizeFoodRecordsResponse
}
