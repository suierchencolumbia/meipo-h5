'use strict'
const $ = (id) => document.getElementById(id),
  e = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
const iconPaths = {
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l6 6',
  filter: 'M3 7h8m4 0h6M3 17h3m4 0h11M11 5h4v4h-4ZM6 15h4v4H6Z',
  map: 'M2 5l7-3 7 3 6-3v17l-6 3-7-3-7 3Zm7-3v17m7 3V5',
  heart: 'M20.5 5.5a5.2 5.2 0 0 0-8.5 1 5.2 5.2 0 0 0-8.5-1C-2 11 7 18 12 21c5-3 14-10 8.5-15.5Z',
  chart: 'M3 3v18h18M8 16v-4m5 4V6m5 10V9',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  target:
    'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  db: 'M4 6a8 3.4 0 1 0 16 0A8 3.4 0 1 0 4 6M4 6v12a8 3.4 0 0 0 16 0V6M4 12a8 3.4 0 0 0 16 0',
  box: 'M2 7l10-5 10 5v11l-10 5-10-5ZM2 7l10 5 10-5m-10 5v11M7 4l10 5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
}
const ic = (k, n = 18) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[k]}"/></svg>`
const brand = `<span class="brand"><img src="/mark.svg" alt="" width="38" height="38">煤婆</span>`
const modes = ['挂牌', '竞价', '询价', '邀约'],
  num = (n) => Number(n).toLocaleString('zh-CN', { maximumFractionDigits: 2 }),
  price = (r) => (r.price ? '¥' + num(r.price) : '未披露'),
  today = (t = Date.now()) => new Date(t + 28800000).toISOString().slice(0, 16).replace('T', ' ')
const sortNames = ['最新发布', '公路最近', '报价最低', '热值最高', '数量最多'],
  labels = [
    '热值',
    '硫分',
    '灰分',
    '全水',
    '挥发分',
    '粒度',
    '供应量',
    '运输',
    '交货',
    '付款',
    '有效期',
    '品牌',
    '锁价',
  ]
const defaultTags = ['热值', '硫分', '灰分', '供应量'],
  defaults = () => ({ tags: [...defaultTags], kinds: [], stocks: [], sort: 0 })
let auth,
  geo,
  aliases,
  market,
  offers = [],
  rows = [],
  pref,
  role = '',
  fav = [],
  mode = '',
  query = '',
  onlyFav = false,
  focusIds = [],
  limit = 16,
  timer,
  ranked = [],
  sellerTab = '',
  dest,
  overrides = {},
  busy = false
const store = (k, v) => {
  try {
    localStorage.setItem('mj2/' + auth.scope + '/' + k, JSON.stringify(v))
  } catch {}
}
const read = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem('mj2/' + auth.scope + '/' + k)) ?? def
  } catch {
    return def
  }
}
function hint(s) {
  let t = $('toast')
  let target = $('dialog').open ? $('dialog') : document.body
  if (t && t.parentNode !== target) target.append(t)
  if (!t) {
    t = document.createElement('div')
    t.id = 'toast'
    t.role = 'status'
    target.append(t)
  }
  $('toast').textContent = s
  $('toast').className = 'show'
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').className = ''), 2500)
}
const btn = (text, act, cl = '', value = '') =>
  `<button type="button" class="${cl}" data-act="${act}" data-val="${e(value)}">${text}</button>`
const options = (a, v) =>
  a.map((t) => `<option ${String(v) === String(t) ? 'selected' : ''}>${e(t)}</option>`).join('')
const link = (url, text) => `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(text)}</a>`
function modal(title, body) {
  let d = $('dialog')
  if ($('toast')) document.body.append($('toast'))
  d.innerHTML = `<header><h2>${e(title)}</h2>${btn('×', 'close', 'close')}</header><section>${body}</section>`
  if (!d.open) d.showModal()
  d.scrollTop = 0
}
function closeSheet() {
  if ($('toast')) document.body.append($('toast'))
  $('dialog').close()
}
$('dialog').addEventListener('click', (ev) => {
  if (ev.target === $('dialog') && ev.clientY < ev.target.getBoundingClientRect().top) closeSheet()
})
function footer() {
  return `<footer><button data-act="luck"><span class="bagua">☯</span> 今日宜交易吗？<b>展开日签</b></button><p>煤婆 · 企业演示版　仅作信息参考，交易以原平台为准</p></footer>`
}
function rebuild() {
  rows = [
    ...offers.map((r) => ({
      ...r,
      status: offerState(r),
      priceLabel: ['挂牌价', '起始价', '询价参考', '邀约价'][modes.indexOf(r.mode)],
    })),
    ...(market?.rows || []),
  ]
  for (let r of rows) {
    const name = r.mine.trim(),
      custom = Object.hasOwn(overrides, name) ? overrides[name] : null
    const id = r.mid || Object.entries(aliases).find(([k]) => name.includes(k))?.[1]
    const exact = geo.mines.filter((p) => p.n === name)
    r.point = custom || (exact.length === 1 ? exact[0] : geo.mines.find((p) => p.id === id))
    r.road = getRoute(r.point)
    r.dist = r.road?.km ?? null
    r.words = [name, r.kind, r.brand, r.coal, r.address, r.point?.n, r.point?.c, r.firm, r.batch, r.id, r.q]
      .join(' ')
      .toLowerCase()
  }
}
const tabBar = () =>
  `<div class="tabs">${['', ...modes].map((m) => btn(m || '全部', 'mode', m === mode ? 'active' : '', m)).join('')}</div>`
function buyer() {
  document.body.className = 'buy'
  $('app').innerHTML =
    `<div class="shell">${head(true)}<div class="desk"><aside><div class="mapbar"><button data-act="destination">${ic('pin')}<span id="destlabel"></span></button>${btn('补录矿点', 'points', 'quiet')}</div>
 <div class="atlas" id="atlas"><canvas id="terrain"></canvas><div id="pins"></div><div class="zoom">${btn('＋', 'zin')}${btn('−', 'zout')}<button type="button" data-act="resetmap" aria-label="重置地图">${ic('target')}</button></div>
 <div id="maptools"></div><span class="credit">GEM · Natural Earth · 区位示意</span></div>
 <div class="caption" id="caption"></div><div id="roadnote"></div></aside>
 <main><div class="filterbar"><label class="find">${ic('search')}<input type="search" id="search" placeholder="搜矿名、企业、煤种或热值" value="${e(query)}"></label>${btn(ic('filter') + ' 筛选', 'filter', 'light')}</div>
 <div id="tabs"></div><div id="sync"></div><div id="picks"></div><div id="summary"></div><div id="cards"></div>${footer()}</main></div>
 <nav>${btn(ic('map', 21) + '找煤', 'home', 'navhome')}${btn(ic('heart', 21) + '关注', 'favs', 'navfav')}${btn(ic('chart', 21) + '测算与复盘', 'tools')}${btn(ic('db', 21) + '公告', 'news')}${btn('<span style="font-size:22px;line-height:21px">☯</span>日签', 'luck')}</nav></div>`
  $('search').oninput = (event) => {
    query = event.target.value
    focusIds = []
    fitMap()
    render()
  }
  initMap()
  render()
}
function parse(v) {
  const m = String(v ?? '')
    .trim()
    .match(/^(?:[≥≤<>≈=~]+\s*)?(\d+(?:\.\d+)?)\s*%?$/)
  return m ? Number(m[1]) : null
}
const fields = [
  ['qmin', '最低热值', 'q', 1, 'kcal/kg'],
  ['qmax', '最高热值', 'q', -1, 'kcal/kg'],
  ['smax', '最高硫分', 's', -1, '%'],
  ['amax', '最高灰分', 'a', -1, '%'],
  ['wmax', '最大全水', 'w', -1, '%'],
  ['pmax', '最高单价', 'price', -1, '元/吨'],
  ['tmin', '最低数量', 'tons', 1, '吨'],
  ['dmax', '最大公路里程', 'dist', -1, 'km'],
]
function ok(r) {
  if (
    (mode && r.mode !== mode) ||
    (onlyFav && !fav.includes(r.id)) ||
    (query &&
      !query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((q) => r.words.includes(q)))
  )
    return false
  if (
    (pref.kinds.length && !pref.kinds.includes(r.kind)) ||
    (pref.stocks.length && !pref.stocks.includes(r.coal))
  )
    return false
  if (
    (pref.dir && r.dir !== pref.dir) ||
    (pref.open && !['挂牌中', '预告', '已发布', '未开始'].includes(r.status)) ||
    (pref.onlyMap && !r.point) ||
    (pref.onlyOwn && (r.url || r.demo))
  )
    return false
  for (let [key, , prop, sign] of fields)
    if (pref[key]) {
      let n = parse(r[prop])
      if (n == null || (n - Number(pref[key])) * sign < 0) return false
    }
  return true
}
function render(reset = true) {
  if (reset) limit = 16
  const arr = rows.filter(ok)
  const prop = ['start', 'dist', 'price', 'q', 'tons'][pref.sort]
  if (+pref.sort)
    arr.sort((a, b) => {
      let x = parse(a[prop]),
        y = parse(b[prop])
      return x == null ? +(y != null) : y == null ? -1 : (x - y) * (pref.sort >= 3 ? -1 : 1)
    })
  ranked = focusIds.length ? arr.filter((r) => focusIds.includes(r.point?.id)) : arr
  $('tabs').innerHTML = tabBar()
  let chips = [
    ...pref.kinds,
    ...pref.stocks,
    ...fields.filter(([k]) => pref[k]).map(([k, n]) => n + pref[k]),
    pref.open ? '在挂 / 预告' : '',
    pref.dir,
    pref.onlyMap ? '有位置' : '',
    pref.onlyOwn ? '销售方上传' : '',
  ].filter(Boolean)
  $('picks').innerHTML =
    (focusIds.length
      ? btn(
          e(
            focusIds.length > 1
              ? focusIds.length + ' 个矿点'
              : arr.find((r) => r.point?.id === focusIds[0])?.mine || '已选位置',
          ) + ' ×',
          'unpin',
          'chip selected',
        )
      : '') +
    chips.map((t) => btn(e(t), 'filter', 'chip')).join('') +
    (chips.length ? btn('清除条件', 'reset', 'chip') : '')
  document.querySelector('.navhome').classList.toggle('on', !onlyFav)
  document.querySelector('.navfav').classList.toggle('on', onlyFav)
  $('destlabel').innerHTML = dest ? '运至 ' + e(dest.n) + ' · 更换' : '选择收货地 · 查公路里程'
  $('summary').innerHTML =
    `<b>${onlyFav ? '我的关注' : '全部渠道'} · ${ranked.length} 条</b><select aria-label="排序" id="order">${options(sortNames, sortNames[pref.sort])}</select>`
  $('order').onchange = (ev) => {
    let i = ev.target.selectedIndex
    if (i === 1 && !dest) {
      ev.target.selectedIndex = pref.sort
      destination()
      return
    }
    pref.sort = i
    store('filters', pref)
    render()
  }
  let c = arr.filter((r) => r.point).length
  $('caption').innerHTML =
    `<span>${new Set(arr.map((r) => r.point?.id).filter(Boolean)).size} 个矿点 · ${arr.length - c} 条位置待核</span><span>${dest ? '普通驾车 · 非货车' : '本地演示 · 模拟报价'}</span>`
  if (
    reset &&
    mw &&
    arr.length &&
    arr.some((r) => r.point) &&
    !arr.some((r) => {
      if (!r.point) return false
      const [x, y] = project(r.point.lng, r.point.lat)
      return x > 0 && x < mw && y > 0 && y < mh
    })
  ) {
    const p = arr.find((r) => r.point).point
    cx = p.lng
    cy = p.lat
  }
  drawMap(arr)
  list()
  updateRoadNote()
}
function list() {
  $('cards').innerHTML = ranked.length
    ? ranked.slice(0, limit).map(card).join('') +
      (ranked.length > limit
        ? btn('再看 ' + Math.min(16, ranked.length - limit) + ' 条', 'more', 'light full')
        : '')
    : `<div class="empty">${mode === '邀约' ? '官网仅公开邀约流程。销售方发布的邀约会显示在这里。' : onlyFav ? '点报价旁的爱心，即可加入关注。' : '没有符合条件的记录。'}<br>${btn('查看全部', 'reset', 'light')}</div>`
}
const dist = (r) =>
  !r.point
    ? '位置待核'
    : !dest
      ? r.point.c || '补录矿点'
      : r.dist == null
        ? '公路待查'
        : '公路 ' + r.dist.toFixed(1) + ' km' + (r.road.snap > 1000 || r.road.last > 1000 ? ' ⚠' : '')
function tagVals(r) {
  return [
    r.q ? 'Q' + r.q : '',
    r.s ? '硫 ' + r.s + '%' : '',
    r.a ? '灰 ' + r.a + '%' : '',
    r.w ? '水 ' + r.w + '%' : '',
    r.v ? '挥发 ' + r.v + '%' : '',
    r.size,
    r.tons ? num(r.tons) + ' 吨' : '',
    r.ship,
    r.trade,
    r.pay,
    r.end ? '至 ' + r.end.slice(0, 10) : '',
    r.brand,
    r.lock,
  ]
}
function card(r) {
  let buy = role === 'buyer',
    like = fav.includes(r.id),
    hist = ['历史挂牌', '已结束', '已下架', '已过期'].includes(r.status)
  return `<article><div class="cardtop"><div class="meta"><em class="m${modes.indexOf(r.mode)}">${r.mode}</em>${r.dir} · <span class="status ${r.review || ''}">${e(r.status)}</span>${r.scope === '定向' ? ' · 定向' : ''}${r.demo ? ' · 模拟' : !r.url && buy ? ' · 已审核' : ''}</div>${buy ? btn(ic('heart', 20) + '<span class="sr">关注</span>', 'fav', 'heart ' + (like ? 'liked' : ''), r.id) : btn(role === 'admin' ? '查看详情' : '编辑', role === 'admin' ? 'detail' : 'edit', 'quiet', r.id)}</div>
 <button class="body" data-act="detail" data-val="${r.id}"><div class="twocol"><div><h3>${e(r.mine)}</h3><div class="subtitle">${e([r.coal, r.kind, r.brand !== r.kind ? r.brand : ''].filter(Boolean).join(' · '))}</div></div><div class="money ${hist ? 'old' : ''}"><strong>${price(r)}</strong>${r.price ? '<small> /吨</small>' : ''}<small>${r.priceLabel}</small></div></div>
 <div class="tags">${tagVals(r)
   .map((s, i) => (s && (!buy || pref.tags.includes(labels[i])) ? `<span>${e(s)}</span>` : ''))
   .join('')}</div>
 <div class="info"><span>${ic(buy ? 'pin' : 'box', 15)}${buy ? e(dist(r)) : e(r.firm)}</span><span>${e((r.start || '').slice(0, 16))} 起</span></div></button>${!buy ? rowActions(r) : ''}</article>`
}

function filter() {
  const chips = (name, a, selected) =>
    `<div class="choices">${a.map((t) => `<label><input type="checkbox" name="${name}" value="${e(t)}" ${selected.includes(t) ? 'checked' : ''}><span>${e(t)}</span></label>`).join('')}</div>`
  const toggles = { open: '仅在挂或预告', onlyMap: '仅有位置', onlyOwn: '仅销售方上传' }
  modal(
    '筛选与展示',
    `<form id="filterform"><h4>交易方向</h4><div class="choices">${['', '销售', '采购'].map((t) => `<label><input type="radio" name="dir" value="${t}" ${(pref.dir || '') === t ? 'checked' : ''}><span>${t || '不限'}</span></label>`).join('')}</div>
 <h4>货源范围</h4>${chips(
   'state',
   Object.values(toggles),
   Object.keys(toggles)
     .filter((k) => pref[k])
     .map((k) => toggles[k]),
 )}
 <h4>煤类</h4>${chips('stocks', [...new Set(rows.map((r) => r.coal))], pref.stocks)}
 <h4>关注煤种 · 可多选</h4>${chips('kinds', [...new Set(rows.map((r) => r.kind))].filter(Boolean), pref.kinds)}
 <div class="grid">${fields.map(([k, n, , , u]) => `<label>${n} <small>${u}</small><input name="${k}" value="${e(pref[k])}" type="number" min="0" step="any" placeholder="不限" ${!dest && k === 'dmax' ? 'disabled' : ''}></label>`).join('')}</div>
 <p class="note">${!dest ? '添加收货地后可筛运距。' : ''}填写条件后排除缺失或区间不明的指标，带上下限的数值按标示边界筛选。</p>
 <h4>卡片显示标签</h4>${chips('tags', labels, pref.tags)}<p class="note">自动记住选择。未披露的标签不显示。</p>
 <div class="actions">${btn('重置', 'reset', 'light')}<button class="solid" type="submit">保存并筛选</button></div></form>`,
  )
  $('filterform').onsubmit = (ev) => {
    ev.preventDefault()
    let data = new FormData(ev.target),
      p = { ...pref, ...Object.fromEntries(data) }
    if (p.qmax && +p.qmin > +p.qmax) {
      hint('最低热值不能超过最高热值')
      return
    }
    for (let k of ['tags', 'kinds', 'stocks']) p[k] = data.getAll(k)
    for (let k of Object.keys(toggles)) p[k] = data.getAll('state').includes(toggles[k])
    if (!dest) delete p.dmax
    pref = p
    store('filters', pref)
    focusIds = []
    closeSheet()
    render()
  }
}
const kv = (arr) =>
  `<dl>${arr
    .filter(([k, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`)
    .join('')}</dl>`
function detail(id) {
  let r = rows.find((r) => r.id === id),
    a = r.detail || {},
    s = r.source || {},
    p = r.point
  const more = [
    ['起购量 / 吨', s.minTrdVol || a.respdVolMin || r.floor],
    ['整单下单', s.isWholeOrder === '1' ? '是' : s.isWholeOrder === '0' ? '否' : ''],
    ['报名开始', s.enrlStartDateTime],
    ['报名截止', s.enrlEndDateTime],
    ['自由报价截止', s.fredmEndDateTime],
    ['加价下限 / 元', a.priceChgMin],
    ['加价上限 / 元', a.priceChgMax],
    ['延时 / 秒', a.delayTime],
    ['付款期限 / 交易日', a.paymentEndDay],
    ['发货期限 / 交易日', a.delivGoodsEndDay],
    ['结算期限 / 交易日', a.lastSettlEndDay],
    ['确认发票 / 交易日', a.invoConfmEndDay],
  ]
  modal(
    r.mode + ' · ' + r.status,
    `<h2>${e(r.mine)}</h2><p>${e(r.firm)}</p><div class="spot"><strong>${price(r)}</strong> ${r.price ? '元/吨' : ''} · ${r.priceLabel}　${num(r.tons)} 吨</div>
 ${r.url ? '<p class="warn">公开快照含历史场次，报价不代表成交价。预付款是否锁价需确认。</p>' : ''}
 ${kv([['来源', r.demo ? '虚构示例，非矿方报价' : r.url ? '交易中心 · 2026-12-17' : '销售方录入'], ['交易方向', r.dir], ['批次', r.batch], ['编号', r.id], ['开始', r.start], ['截止', r.end], ['参与范围', r.scope], ['邀约对象', r.invited], ['煤类', r.coal], ['煤种', r.kind], ['品类', r.brand], ['热值 kcal/kg', r.q], ['硫分 %', r.s], ['灰分 %', r.a], ['全水 %', r.w], ['挥发分 %', r.v], ['粒度 mm', r.size], ['交货', r.trade], ['运输', r.ship], ['付款', r.pay], ['价格约定', r.lock], ['含税口径', r.tax], ['交收地', r.address], ['备注', r.note], ...more])}
 ${r.extra ? `<details><summary>交易中心原始指标</summary>${kv(Object.entries(r.extra))}</details>` : ''}
 ${r.feedback && role !== 'buyer' ? `<p class="warn">审核意见　${e(r.feedback)}</p>` : ''}${
   role === 'buyer'
     ? `<h4>矿点位置</h4>${p ? `<p>${e(p.n)} · ${e(dist(r))}</p><p class="note">${p.source ? '按名称匹配 GEM 参考点' : '本机补录'} · ${p.lng}, ${p.lat}。装车口以矿方为准。${p.source ? link(p.source, '查看来源') : ''}</p>` : '<p>位置待核。可补录同名坐标。</p>'}
 ${p ? journey(r) : ''}<div class="actions">${p ? btn('地图定位', 'loc', 'light', id) : btn('补录矿点', 'points', 'light', id)}${r.url ? `<a href="${e(r.url)}" class="solid" target="_blank" rel="noopener noreferrer">查看原文</a>` : btn('关闭', 'close', 'solid')}</div>`
     : moderationButtons(r)
 }`,
  )
}
function setDest(p, queryRoad = true) {
  roadJobs++
  roadFailure = ''
  roadWorking = false
  dest = p
  store('dest', p)
  if (!p) {
    delete pref.dmax
    if (+pref.sort === 1) pref.sort = 0
  } else pref.sort = 1
  store('filters', pref)
  focusIds = []
  closeSheet()
  rebuild()
  render()
  if (!p) hint('已移除收货地')
  else if (queryRoad && seatIndex(p) < 0) computeRoad()
  else hint('已按可用公路里程排序')
}
function destination() {
  modal(
    '设置收货地',
    `<p>选择旗区参考点，立即比较公路里程。也可以在地图上点选厂区或输入收货坐标。</p><div class="choices">${geo.seats.map((p, i) => btn(p.n, 'seat', 'chip', i)).join('')}</div>
 ${btn(ic('pin') + ' 在地图上选点', 'pick', 'light full')}
 <form id="dform"><label>自定义地点名<input name="n" maxlength="36" required value="${e(dest?.n)}" placeholder="例：一号厂区"></label><div class="grid">${['lng', 'lat'].map((k, i) => `<label>${['经度', '纬度'][i]}<input name="${k}" required type="number" step="any" min="${i ? 0 : 70}" max="${i ? 60 : 140}" value="${e(dest?.[k])}" placeholder="${i ? 39.61 : 109.79}"></label>`).join('')}</div><p class="note">WGS84 十进制度。确认自定义地点后，将收货点与矿点坐标发送给 OSRM 公路服务。返回的是普通驾车规划，未考虑重载限行。</p><div class="actions">${dest ? btn('移除', 'clearDest', 'light') : ''}<button class="solid">确认收货地</button></div></form>`,
  )
  $('dform').onsubmit = (ev) => {
    ev.preventDefault()
    let { n, lng, lat } = Object.fromEntries(new FormData(ev.target))
    if (n.trim()) setDest({ n: n.trim(), lng: +lng, lat: +lat })
  }
}
function editPoints(id) {
  let name = rows.find((r) => r.id === id)?.mine
  modal(
    '补录参考矿点',
    `<p>从 Excel 粘贴三列，每行一个矿点。按报价中的完整矿名匹配，优先使用补录位置。仅保存在这台设备。</p>
 <p class="note">矿名、经度、纬度（WGS84），用制表符或逗号分隔。清空并保存即可恢复默认位置。</p>
 <textarea rows="8" id="ptvals" placeholder="矿名,经度,纬度">${e(
   [
     ...Object.values(overrides)
       .filter((p) => p.n !== name)
       .map((p) => [p.n, p.lng, p.lat].join(',')),
     ...(name ? [name + ','] : []),
   ].join('\n'),
 )}</textarea>
 <p class="note">待核名称示例　${e([...new Set(rows.filter((r) => !r.point).map((r) => r.mine))].slice(0, 5).join('、'))}</p>${btn('保存并刷新地图', 'savePoints', 'solid full')}`,
  )
}
function savePoints() {
  let dict = Object.create(null)
  for (let line of $('ptvals').value.split('\n')) {
    if (!line.trim() || /^(矿名|煤矿名称)[,，\t]经度/.test(line)) continue
    let [name, x, y, ...rest] = line
      .trim()
      .split(/[,，\t]/)
      .map((t) => t.trim())
    if (!name || !x || !y || rest.length || !(+x >= 70 && +x <= 140 && +y >= 0 && +y <= 60)) {
      hint('请检查格式：' + line.slice(0, 20))
      return
    }
    dict[name] = { id: 'local-' + name, n: name, lng: +x, lat: +y, c: '自定义矿点' }
  }
  store('points', dict)
  overrides = dict
  rebuild()
  focusIds = []
  closeSheet()
  fitMap()
  render()
  hint('已保存 ' + Object.keys(dict).length + ' 个位置')
}
function about() {
  let n = market.rows.filter((x) => x.mid).length
  modal(
    '数据与口径',
    `<p>本地示例使用虚构供需记录，与实际矿方无关。可在下方访问交易中心。</p>
 ${kv(
   modes
     .map((m) => [m, market.rows.filter((r) => r.mode === m).length + ' 条'])
     .concat([
       ['样例总数', market.rows.length + ' 条'],
       ['原始匹配', n + ' 条'],
       ['矿点库', geo.mines.length + ' 条资料 · ' + geo.locations + ' 组坐标'],
       ['详情已读取', market.rows.filter((r) => r.address).length + ' 条'],
     ]),
 )}
 <p>${['挂牌', '竞价', '询价', '中长期交易'].map((n, i) => link('https://nmgctc.com.cn/page/' + ['list/coal', 'bidinfo/coal', 'inqyinfo/coal', 'longterm'][i], n)).join('　')}</p>
 <p>仅销售方上传可排除内置示例。邀约用于标识记录类型，所有本地采购账号都可以看到通过审核的报价。</p>
 <p>价格气泡代表该点在当前条件下最新的有价记录，灰色为历史，聚合数字为矿点数。参考位置按矿名和企业匹配，交收地可能不同。参考坐标有误差，区位示意仅供演示。海华煤矿结合鄂尔多斯市自然资源局 2026 年 10 月公告匹配江木图南井。</p>
 <p class="note">矿点来自 ${link('https://globalenergymonitor.org/projects/global-coal-mine-tracker/', 'Global Energy Monitor · GCMT')}（2026-08），经区域筛选与匹配。${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}。路网与河流来自 ${link('https://www.naturalearthdata.com/', 'Natural Earth')}，区域参考 DataV。地图和收货地均非导航定位。</p>`,
  )
}
function news() {
  modal(
    '成交公告索引',
    `<p>本地版仅提供交易中心公开栏目入口。</p><input placeholder="搜索公告标题" id="nq" type="search"><div id="ann"></div>`,
  )
  function update() {
    $('ann').innerHTML =
      market.news
        .filter((a) => a.title.includes($('nq').value.trim()))
        .map((a) => `<p>${link(a.url, a.title)}<br><small>${e(a.date)}</small></p>`)
        .join('') || '暂无匹配'
  }
  $('nq').oninput = update
  update()
}
function toolsPanel() {
  modal(
    '交易工具',
    `<p>保留 12 月 16 日历史演练场，单独使用当时的价格样本，模拟操作不会提交到交易中心。</p>${['交易演练', '煤质与价格测算', '单矿交易复盘'].map((s, i) => btn(s, 'tool', 'light full gap', i)).join('')}`,
  )
}
async function luck() {
  if (!window.Solar)
    await new Promise((ok, fail) => {
      let s = document.createElement('script')
      s.src = 'lunar.js'
      s.onload = ok
      s.onerror = fail
      document.head.append(s)
    })
  const day = today().slice(0, 10),
    lunar = Solar.fromYmd(...day.split('-').map(Number)).getLunar(),
    yi = lunar.getDayYi(),
    ji = lunar.getDayJi()
  const names =
    '乾 坤 屯 蒙 需 讼 师 比 小畜 履 泰 否 同人 大有 谦 豫 随 蛊 临 观 噬嗑 贲 剥 复 无妄 大畜 颐 大过 坎 离 咸 恒 遁 大壮 晋 明夷 家人 睽 蹇 解 损 益 夬 姤 萃 升 困 井 革 鼎 震 艮 渐 归妹 丰 旅 巽 兑 涣 节 中孚 小过 既济 未济'.split(
      ' ',
    )
  let i = Math.floor(Date.parse(day) / 86400000) % 64
  const say = ji.includes('交易')
    ? '黄历列为忌交易'
    : yi.includes('交易')
      ? '黄历列为宜交易'
      : ji.includes('诸事不宜') || yi.includes('诸事不宜')
        ? '黄历记为诸事不宜'
        : '黄历未单列交易宜忌'
  modal(
    '今日小彩蛋',
    `<div class="fortune"><small>${day} · 北京时间</small><div>${String.fromCodePoint(0x4dc0 + i)}</div><h2>周易日签 · ${names[i]}卦</h2><p>${say}</p></div><p class="note">卦名按日期顺序轮换，非传统起卦。宜忌另取自 ${link('https://github.com/6tail/lunar-javascript', '6tail / lunar-javascript')} 的黄历。仅供娱乐，不影响报价、排序或交易决策。</p>`,
  )
}

function editor(id) {
  const r = offers.find((o) => o.id === id) || {
    mode: mode || modes[0],
    start: today(),
    end: today(Date.now() + 7 * 86400000),
    coal: '动力煤',
    kind: '混煤',
    address: '',
    trade: '坑口交货',
    batch: '',
  }
  const field = (key, label, eg = '', type = 'text', optional = false, other = '') =>
    `<label>${label}${optional ? '' : ' *'}<input type="${type}" name="${key}" maxlength="160" value="${e(type === 'datetime-local' ? r[key]?.replace(' ', 'T') : r[key])}" placeholder="${e(eg)}" ${optional ? '' : 'required'} ${other}></label>`
  const sel = (k, label, arr) =>
    `<label>${label} *<select required name="${k}">${options(arr, r[k])}</select></label>`
  const number = (k, text, eg, max = 100, optional = true) =>
    field(k, text, eg, 'number', optional, `min="${optional ? '0' : '0.01'}" step="any" max="${max}"`)
  modal(
    id ? '编辑报价' : '录入销售报价',
    `<form id="offer"><small>* 必填 · 金额均为人民币。未测得的指标请留空。</small>
 <h4>交易方式</h4><div class="choices">${modes.map((t) => `<label><input type="radio" name="mode" value="${t}" ${t === r.mode ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
 <div id="inv">${field('invited', '邀约对象', '仅填写客户代号')}</div><p id="rule" class="note"></p>
 ${field('firm', '供货单位', '填企业简称或代号')}${field('mine', '煤矿 / 产地', '输入矿名或从矿点库选择', 'text', false, 'list="mines"')}<datalist id="mines">${geo.mines.map((p) => `<option value="${e(p.n)}">${e(p.c)}</option>`).join('')}</datalist>
 <div class="grid">${field('batch', '批次号', '选填', 'text', true)}${sel('coal', '煤类', ['动力煤', '化工煤', '炼焦煤', '其他'])}${field('kind', '煤种', '如混煤、块煤')}${field('brand', '品类 / 品牌', '选填', 'text', true)}</div>
 <h4>煤质指标</h4><div class="grid">${number('q', '热值 kcal/kg', '4500', 10000, false)}${number('s', '硫分 St %', '0.5')}${number('a', '灰分 Aad %', '12')}${number('w', '全水 Mt %', '15')}${number('v', '挥发分 Vad %', '30')}${field('size', '粒度 mm', '0–30', 'text', true)}</div>
 <h4>数量、价格与有效期</h4><div class="grid">${number('tons', '供应量 / 吨', '5000', 1e9, false)}${number('floor', '起购量 / 吨', '选填', 1e9)}${number('price', '<span id="pname"></span>', '元/吨', 1e6, false)}${sel('tax', '税费', ['待确认', '含税', '不含税'])}
 ${sel('lock', '锁价约定', ['待确认', '锁价', '不锁价', '按合同调整'])}${sel('pay', '付款方式', ['预付款', '现款', '账期', '银行承兑', '另行约定'])}</div>
 ${field('start', '开始时间 · 北京时间', '', 'datetime-local')}${field('end', '截止时间 · 北京时间', '', 'datetime-local')}
 <div class="grid">${sel('trade', '交货方式', ['坑口交货', '车板交货', '到厂交货', '港口交货', '另行约定'])}${sel('ship', '运输方式', ['汽车运输', '铁路运输', '水运', '多式联运', '自提'])}</div>
 ${field('address', '交收地', '写明装车点或交货地点')}${field('note', '其他约定', '如检测、账期或保证金要求', 'text', true)}
 <p class="warn">提交后需后台审核，修改已上线报价会暂停展示。通过后所有获授权采购方均可见，邀约只作类型标注。请勿录入敏感信息。</p>
 <div class="actions">${btn('取消', 'close', 'light')}<button type="submit" class="solid">${id ? '修改并送审' : '提交审核'}</button></div></form>`,
  )
  const form = $('offer')
  function rules() {
    const i = modes.indexOf(form.elements.mode.value)
    $('inv').hidden = i !== 3
    form.elements.invited.disabled = i !== 3
    $('rule').textContent = [
      '发布方定价，参与方按条件摘牌。',
      '设定起始价，多个参与方可竞价。',
      '每位参与方限报一次，参考价仅供说明。',
      '标记定向对象，真实邀约请走授权渠道。',
    ][i]
    $('pname').textContent = ['挂牌价', '起始价', '询价参考价', '邀约价'][i] + ' / 吨'
  }
  rules()
  form.onchange = rules
  form.onsubmit = (ev) => {
    ev.preventDefault()
    let o = Object.fromEntries(new FormData(form))
    for (let k of ['start', 'end']) o[k] = o[k].replace('T', ' ')
    if (o.end <= o.start || o.end <= today()) return hint('请核对截止时间')
    if (o.floor && (+o.floor <= 0 || +o.floor > +o.tons)) return hint('请核对起购量')
    saveQuote({ ...o, id: r.id, updated: r.updated })
  }
}
async function saveQuote(o) {
  if (busy) return
  busy = true
  try {
    await api('/api/mine', o)
    offers = await api('/api/mine')
    rebuild()
    mode = ''
    reviewTab = ''
    closeSheet()
    seller()
    window.scrollTo(0, 0)
    hint(o.action === 'withdraw' ? '已撤回' : '已提交，等待后台审核')
  } catch (err) {
    hint(err.message)
  } finally {
    busy = false
  }
}
function reset() {
  mode = query = ''
  onlyFav = false
  focusIds = []
  pref = defaults()
  store('filters', pref)
  $('search').value = ''
  closeSheet()
  fitMap()
  render()
}
const actions = {
  switch: (v) => login(v),
  enter: (v) => enter(v),
  exit: () => leave(),
  close: closeSheet,
  luck,
  about,
  news,
  tools: toolsPanel,
  tool: (i) => openTools(i),
  mode: (v) => {
    mode = v
    focusIds = []
    if (role === 'buyer') {
      fitMap()
      render()
    } else seller()
  },
  more: () => {
    limit += 16
    list()
  },
  filter,
  reset,
  detail,
  points: editPoints,
  savePoints,
  destination,
  seat: (i) => setDest(geo.seats[i]),
  clearDest: () => setDest(null),
  pick: () => {
    closeSheet()
    picking = true
    focusIds = []
    render()
    window.scrollTo(0, 0)
  },
  zin: () => zoom(1.6),
  zout: () => zoom(0.625),
  resetmap: () => {
    fitMap()
    focusIds = []
    picking = false
    render()
  },
  cancelPick: () => {
    picking = false
    render()
  },
  allpoints: () => {
    showAll = !showAll
    paint()
  },
  pin: (i) => selectPin(+i),
  unpin: () => {
    focusIds = []
    render()
  },
  loc: (id) => {
    closeSheet()
    const p = rows.find((r) => r.id === id).point
    focusIds = [p.id]
    centerPoint(p)
    render()
    window.scrollTo(0, 0)
  },
  home: () => {
    onlyFav = false
    focusIds = []
    render()
    window.scrollTo(0, 0)
  },
  favs: () => {
    onlyFav = true
    focusIds = []
    mode = query = ''
    $('search').value = ''
    render()
    window.scrollTo(0, 0)
  },
  fav: (id) => {
    fav = fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id]
    store('fav', fav)
    render(false)
  },
  edit: editor,
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]')
  if (!b || busy) return
  Promise.resolve()
    .then(() => actions[b.dataset.act]?.(b.dataset.val))
    .catch((err) => hint(err.message))
})
