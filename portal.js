'use strict'
let grant = '',
  owner = false,
  routeBook,
  reviewTab = '',
  timerPoll,
  refreshBusy = false,
  lastLoad = 0,
  loginTab = '',
  epoch = 0,
  roadJobs = 0,
  roadWorking = false,
  roadFailure = '',
  customRoads = {},
  choice = 'all'
const roleName = { buyer: '采购方', seller: '销售方', admin: '审核后台' }
const cardState = { pending: '待审核', approved: '已通过', returned: '已退回', withdrawn: '已撤回' }
const cleanCode = (x) => x.toUpperCase().replace(/[\s-]/g, '')
const formatTime = (ms) => today(ms).replace('T', ' ')
function keep(value) {
  try {
    if (value)
      sessionStorage.setItem('mp-access', JSON.stringify({ grant, role, until: Date.now() + 4 * 3600000 }))
    else sessionStorage.removeItem('mp-access')
  } catch {}
}
async function api(path, payload) {
  const headers = {}
  if (grant) headers['X-Meipo-Pass'] = grant
  if (payload) headers['Content-Type'] = 'application/json'
  const key = grant
  let r
  try {
    r = await fetch(path, {
      headers,
      method: payload ? 'POST' : 'GET',
      body: payload ? JSON.stringify(payload) : undefined,
      cache: 'no-store',
    })
  } catch {
    throw Error('连接失败，请检查网络')
  }
  let obj
  try {
    obj = await r.json()
  } catch {
    throw Error('服务繁忙，请稍后再试')
  }
  if (!r.ok) {
    if (r.status === 401 && key === grant && role) {
      leave()
      hint('访问权限已失效，请重新登录')
    }
    throw Error(obj.error || '加载失败')
  }
  return obj
}
function login(side = 'buyer', message = '') {
  const buy = side === 'buyer',
    admin = side === 'admin'
  loginTab = side
  document.body.className = 'landing ' + (buy ? 'buy' : admin ? 'audit' : 'sell')
  const alt = admin ? '后台审核' : buy ? '采购找煤' : '销售报价'
  $('app').innerHTML = `<main class="door">
  <section class="illustration"><div class="stripe">${brand}<span>鄂尔多斯 · 煤炭供需</span></div>
  <div class="slogan"><h1>${admin ? '报价审核' : buy ? '按矿找煤，按质比价' : '一矿一价，批次可查'}</h1><p>${admin ? '核对煤质、价格与交收条件' : buy ? '查看矿点报价，比较到货路线' : '管理供货信息，追踪审核进度'}</p></div></section>
  <section class="access"><div class="rolebar">${['buyer', 'seller', 'admin'].map((k) => btn(roleName[k], 'switch', k === side ? 'chosen' : '', k)).join('')}</div>
  <div class="entrytitle"><h2>${alt}</h2><span>${ic(admin ? 'user' : buy ? 'map' : 'box', 23)}</span></div>
  ${
    admin
      ? `<p>${owner ? '仅限本机演示，可审核本地报价及管理本地访问码。' : '未启用本机审核，请检查本地服务。'}</p>${owner ? btn('进入审核后台', 'direct', 'solid full', 'admin') : ''}`
      : `<form id="accessForm"><label for="code">${roleName[side]}访问码</label>
   <div class="codebox"><input id="code" type="password" required placeholder="仅限本地签发的访问码" autocorrect="off" autocapitalize="characters" autocomplete="current-password" spellcheck="false" maxlength="32">
   ${btn('显示', 'reveal', 'quiet')}</div>
   <button id="inbtn" type="submit" class="solid full">进入${alt}</button></form>
   ${owner ? btn('本地体验' + roleName[side], 'direct', 'quiet full', side) : '<small class="explain">请向平台管理员领取访问码</small>'}`
  }
  <div id="err" role="alert">${e(message)}</div><p class="privacy">${admin ? '只有审核通过的记录才会进入采购大厅。' : buy ? '可查看公开场次和审核通过的供应报价。' : '只展示你的报价。每次修改都需重新审核。'}</p></section>
  </main><div class="copyright">煤婆 · 本地沙盒　请勿输入手机站访问码</div>`
  if (!admin)
    $('accessForm').onsubmit = (ev) => {
      ev.preventDefault()
      grant = cleanCode($('code').value)
      if (!/^[A-Z2-9]{16}$/.test(grant)) {
        grant = ''
        $('err').textContent = '请核对 16 位访问码'
        return
      }
      enter(side)
    }
}
function leave() {
  epoch++
  clearInterval(timerPoll)
  roadJobs++
  roadWorking = false
  roadFailure = ''
  refreshBusy = false
  closeSheet()
  $('dialog').innerHTML = ''
  $('historyPane')?.remove()
  const back = role || loginTab || 'buyer'
  role = grant = ''
  keep(false)
  clearTimeout(timer)
  $('toast').className = ''
  $('toast').textContent = ''
  offers = []
  rows = []
  ranked = []
  mapRows = []
  groups = []
  market = routeBook = geo = aliases = auth = dest = null
  customRoads = {}
  overrides = {}
  pref = null
  mode = query = reviewTab = ''
  onlyFav = false
  focusIds = []
  observer?.disconnect()
  login(back)
  window.scrollTo(0, 0)
}
async function init() {
  const wanted = new URLSearchParams(location.search).get('entry')
  const side = Object.hasOwn(roleName, wanted) ? wanted : 'buyer'
  try {
    const session = await api('/api/session')
    owner = session.kind === 'admin'
    let existing
    try {
      existing = JSON.parse(sessionStorage.getItem('mp-access'))
    } catch {}
    if (existing && existing.until > Date.now() && (!wanted || existing.role === side)) {
      grant = existing.grant || ''
      await enter(existing.role)
    } else login(side)
  } catch (err) {
    login(side, err.message)
  }
}
const endpoint = (side) => (side === 'buyer' ? '/api/all' : side === 'admin' ? '/api/queue' : '/api/mine')
async function enter(side) {
  if (busy) return
  busy = true
  const signal = ++epoch
  try {
    if ($('inbtn')) $('inbtn').textContent = '正在核验…'
    auth = await api('/api/session')
    if (auth.kind !== side && auth.kind !== 'admin') throw Error('此访问码与入口不匹配，请选择对应身份')
    ;[geo, aliases, offers, market, routeBook] = await Promise.all([
      api('/geo.json'),
      api('/aliases.json'),
      api(endpoint(side)),
      side === 'buyer' ? api('/market.json') : null,
      side === 'buyer' ? api('/routes.json') : null,
    ])
    if (epoch !== signal) return
    geo.locations = new Set(geo.mines.map((p) => p.lng + ',' + p.lat)).size
    role = side
    keep(true)
    pref = read('filters', defaults())
    fav = read('fav', [])
    dest = side === 'buyer' ? read('dest', null) : null
    overrides = side === 'buyer' ? read('points', {}) : {}
    if (side === 'buyer') customRoads = read('roads', {})
    lastLoad = Date.now()
    rebuild()
    reviewTab = role === 'admin' ? 'pending' : ''
    if (side === 'buyer') buyer()
    else if (side === 'seller') seller()
    else adminPanel()
    window.scrollTo(0, 0)
    clearInterval(timerPoll)
    timerPoll = setInterval(() => syncOffers(false), 15000)
  } catch (err) {
    role = grant = ''
    keep(false)
    login(side, err.message)
  } finally {
    busy = false
  }
}
function head(buy) {
  const title = buy ? '采购找煤' : role === 'admin' ? '审核后台' : '销售报价'
  return `<header class="top"><div class="flex">${brand}<strong>${title}</strong></div><div class="flex">${buy ? btn(ic('db') + ' 数据', 'about', 'quiet') : role === 'admin' ? btn('访问码', 'passes', 'quiet') : ''}${btn('刷新', 'sync', 'quiet')}${btn('退出', 'exit', 'quiet')}</div></header>`
}
function offerState(r) {
  if (r.review === 'approved') return r.end <= today() ? '已过期' : r.start > today() ? '未开始' : '已发布'
  return cardState[r.review] || '待审核'
}
function revision(a) {
  return a.map((r) => r.id + '/' + r.updated).join('|')
}
async function syncOffers(manual) {
  if (refreshBusy || !role || busy || (!manual && document.hidden)) return
  if (!manual && $('dialog').open) {
    if (grant)
      try {
        await api('/api/session')
      } catch {}
    return
  }
  const k = epoch,
    kind = role
  refreshBusy = true
  try {
    const fresh = await api(endpoint(kind))
    if (k !== epoch || kind !== role || busy || (!manual && $('dialog').open)) return
    const different = revision(offers) !== revision(fresh)
    offers = fresh
    lastLoad = Date.now()
    if (different || manual) {
      rebuild()
      if (role === 'buyer') {
        render(false)
        if (different) $('sync').innerHTML = btn('报价已更新 · 查看已审核货源', 'verified', 'syncbutton')
      } else if (role === 'admin') adminPanel()
      else seller()
    }
    if (manual) hint('已同步最新审核状态')
    else if (different) hint(kind === 'buyer' ? '采购报价已更新' : '审核状态已更新')
  } catch (err) {
    if (manual) hint(err.message)
  } finally {
    if (k === epoch) refreshBusy = false
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncOffers(false)
})
function moderatorIntro(admin) {
  let pending = offers.filter((r) => r.review === 'pending').length,
    approved = offers.filter((r) => r.review === 'approved' && r.end > today()).length
  return `<div class="hero minihero"><small>${admin ? '平台管理 · 全部销售方' : '仅本人 · 供货管理'}</small><h1>${admin ? '报价审核' : '我的报价'}</h1><p>${pending} 笔待审核　${approved} 笔已通过且未过期</p>
 ${admin ? btn('管理客户访问码', 'passes', 'solid') : btn('＋ 录入新报价', 'edit', 'solid')}</div>
 <div class="stage">${['', 'pending', 'approved', 'returned', 'withdrawn'].map((k) => btn(k ? cardState[k] : '全部', 'stage', reviewTab === k ? 'sel' : '', k)).join('')}</div>`
}
function moderationList(admin) {
  const list = rows.filter((r) => (!reviewTab || r.review === reviewTab) && (!mode || mode === r.mode))
  return `<div id="cards">${list.map(card).join('') || `<div class="empty">${ic(admin ? 'db' : 'box', 36)}<h3>暂无${cardState[reviewTab] || mode}报价</h3><p>${admin ? '销售方提交后会出现在这里。' : '每笔报价都能单独维护煤质、价格和交收条款。'}</p>${admin ? btn('查看所有记录', 'stage', 'light', '') : btn('新建' + (mode || '挂牌') + '报价', 'edit', 'light')}</div>`}</div>`
}
function seller() {
  document.body.className = 'sell'
  $('app').innerHTML = `<div class="shell seller">${head(false)}${moderatorIntro(false)}
 <div id="tabs">${tabBar()}</div>${moderationList(false)}
 <p class="note">审核通过后采购方可见。修改会重新进入审核，撤回会停止展示。</p>${footer()}</div>`
}
function adminPanel() {
  document.body.className = 'audit'
  $('app').innerHTML = `<div class="shell seller">${head(false)}${moderatorIntro(true)}
 <p class="note">每 15 秒自动同步。先核对详情，再决定通过或填写退回原因。</p>${moderationList(true)}</div>`
}
function rowActions(r) {
  return `${r.feedback ? `<p class="warn">退回原因　${e(r.feedback)}</p>` : ''}<div class="manage"><span>${formatTime(r.updated)} 更新</span>${role === 'admin' ? btn(r.review === 'pending' ? '查看并审核' : '查看审核记录', 'detail', 'light', r.id) : r.review === 'approved' || r.review === 'pending' ? btn(r.review === 'approved' ? '下架' : '撤回', 'withdraw', 'quiet', r.id) : btn('修改并送审', 'edit', 'quiet', r.id)}</div>`
}
function moderationButtons(r) {
  const pending = r.review === 'pending',
    ok = r.review === 'approved'
  if (role === 'seller')
    return `<div class="actions">${pending || ok ? btn(ok ? '下架' : '撤回', 'withdraw', 'light', r.id) : ''}${btn('修改报价', 'edit', 'solid', r.id)}</div>`
  return `<p class="note">${r.decision ? '上次审核于 ' + formatTime(r.decision) : '最近提交于 ' + formatTime(r.updated)}</p>
 ${
   pending || ok
     ? `<label>${ok ? '下架原因（必填）' : '退回时请填写原因，通过可留空'}<textarea id="why" rows="2" maxlength="160" placeholder="例如，交收地请补充装车口"></textarea></label>
 <div class="actions">${btn(ok ? '下架并退回' : '退回修改', 'reject', 'light', r.id)}${pending ? btn('审核通过', 'approve', 'solid', r.id) : ''}</div>`
     : btn('关闭', 'close', 'light full')
 }`
}
async function decide(id, yes) {
  let r = offers.find((x) => x.id === id),
    reason = $('why')?.value.trim()
  if (!yes && !reason) {
    hint('请填写退回原因')
    return
  }
  if (yes && r.end <= today()) {
    hint('报价已过期，请退回修改')
    return
  }
  if (yes && reason) {
    hint('已填写退回原因。如要通过，请先清空原因')
    return
  }
  busy = true
  try {
    await api('/api/review', {
      id,
      updated: r.updated,
      action: yes ? 'approve' : r.review === 'approved' ? 'takeDown' : 'return',
      reason,
    })
    offers = await api('/api/queue')
    rebuild()
    closeSheet()
    adminPanel()
    hint(yes ? '审核通过，已同步采购渠道' : '已退回销售方')
  } catch (err) {
    hint(err.message)
  } finally {
    busy = false
  }
}
async function showPasses() {
  const items = await api('/api/passes')
  modal(
    '客户访问码',
    `<p class="note">每家公司、每个角色单独发码。销售记录归属于该码，请勿多人共用。撤销后该码立即失效，已审核的报价可在后台单独下架。</p>
 <form id="issue"><label>客户简称<input name="label" required maxlength="36" placeholder="如 北区采购一组"></label>
 <div class="grid"><label>权限<select name="kind"><option value="buyer">采购方</option><option value="seller">销售方</option></select></label>
 <label>有效期<select name="days">${[1, 7, 14, 30].map((d) => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${d} 天</option>`).join('')}</select></label></div>
 <button type="submit" class="solid full gap">生成专属访问码</button></form><h4>已发放 · ${items.length}</h4>
 ${items.map((t) => `<div class="ticket"><div><b>${e(t.label)} · ${roleName[t.kind]}</b><small>${formatTime(t.expires)} 到期</small></div>${t.revoked ? '已撤销' : t.expires <= Date.now() ? '已过期' : btn('撤销', 'confirmRevoke', 'quiet', t.id)}</div>`).join('')}`,
  )
  $('issue').onsubmit = async (ev) => {
    ev.preventDefault()
    if (busy) return
    busy = true
    const f = Object.fromEntries(new FormData(ev.target))
    try {
      const result = await api('/api/passes', { action: 'issue', ...f })
      let url = location.origin + '/?entry=' + f.kind
      modal(
        '访问码已生成',
        `<p>${e(f.label)} · ${roleName[f.kind]}</p><p class="warn">仅显示一次，请保存后单独发给对应客户。</p>
    <textarea rows="5" readonly id="accessText">煤婆 · ${roleName[f.kind]}\n${url}\n访问码 ${result.plain}\n有效至 ${formatTime(result.expires)}（北京时间）</textarea>
    <div class="actions">${btn('查看列表', 'passes', 'light')}${btn('复制给客户', 'copy', 'solid')}</div>`,
      )
    } catch (err) {
      hint(err.message)
    } finally {
      busy = false
    }
  }
}
Object.assign(actions, {
  reveal: () => {
    const c = $('code')
    c.type = c.type === 'password' ? 'text' : 'password'
    document.querySelector('[data-act=reveal]').textContent = c.type === 'password' ? '显示' : '隐藏'
  },
  direct: (side) => {
    grant = side === 'admin' ? '' : (side === 'buyer' ? 'B' : 'S').repeat(16)
    enter(side)
  },
  sync: () => syncOffers(true),
  stage: (v) => {
    reviewTab = v
    if (role === 'admin') adminPanel()
    else seller()
  },
  approve: (id) => decide(id, true),
  reject: (id) => decide(id, false),
  passes: showPasses,
  withdraw: (id) => {
    const r = offers.find((t) => t.id === id)
    modal(
      r.published ? '下架报价' : '撤回送审',
      `<h3>${e(r.mine)}</h3><p>${price(r)} / 吨 · ${e(r.mode)}</p><p>撤回后可修改再提交。采购方不会再看到此笔报价。</p><div class="actions">${btn('取消', 'close', 'light')}${btn('确认撤回', 'takeBack', 'solid', id)}</div>`,
    )
  },
  takeBack: (id) => saveQuote({ id, action: 'withdraw', updated: offers.find((r) => r.id === id).updated }),
  confirmRevoke: (id) =>
    modal(
      '确认撤销访问码',
      `<p>此操作不可恢复。持码方将不能继续查看或维护原账户资料。</p><div class="actions">${btn('取消', 'passes', 'light')}${btn('确认撤销', 'revoke', 'solid', id)}</div>`,
    ),
  revoke: async (id) => {
    await api('/api/passes', { action: 'revoke', id })
    await showPasses()
  },
  copy: async () => {
    const t = $('accessText')
    t.select()
    try {
      await navigator.clipboard.writeText(t.value)
      hint('已复制')
    } catch {
      hint('请长按选中内容复制')
    }
  },
  verified: () => {
    reset()
    pref.onlyOwn = true
    render()
    $('sync').innerHTML = ''
  },
})

const roadKey = (p) => p.lng + ',' + p.lat
const seatIndex = (p) => routeBook?.seats.findIndex((t) => t.lng === p.lng && t.lat === p.lat) ?? -1
function getRoute(p) {
  if (!p || !dest || !routeBook) return null
  const seat = seatIndex(dest),
    item = routeBook.points[p.id]
  if (seat >= 0 && item && item.from.join(',') === roadKey(p))
    return { km: item.m[seat] / 1000, snap: item.snap, last: [11, 77, 2, 77, 27, 29, 7, 20, 68][seat] }
  const cached = customRoads[roadKey(dest) + '/' + roadKey(p)]
  return cached?.m ? { km: cached.m / 1000, snap: cached.snap, last: cached.last } : null
}
function updateRoadNote() {
  const el = $('roadnote')
  if (!el) return
  if (!dest) {
    el.innerHTML = ''
    return
  }
  const extra = rows.some((r) => r.point && !r.road)
  el.innerHTML = `<div class="ribbon"><span>${roadWorking ? '路线查询中…' : roadFailure ? e(roadFailure) : '普通公路参考 · 未计货车限行'}</span>${extra && !roadWorking ? btn('查缺失路线', 'roadConfirm', 'quiet') : btn('里程说明', 'roadInfo', 'quiet')}</div><div class="refs">© ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')} · OSRM　${link('https://www.openstreetmap.org/fixthemap', '修正地图')}</div>`
}
let roadAttempt = 0
async function browserRoad(points, dest) {
  const now = Date.now()
  if (now - roadAttempt < 3000) throw Error('连续查询请间隔三秒')
  roadAttempt = now
  const location = (p) => [p.lng.toFixed(6), p.lat.toFixed(6)].join(',')
  const coordinates = [...points, dest].map(location).join(';')
  const url =
    'https://routing.openstreetmap.de/routed-car/table/v1/driving/' +
    coordinates +
    '?sources=' +
    points.map((_, i) => i).join(';') +
    '&destinations=' +
    points.length +
    '&annotations=distance'
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 14000)
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'origin',
      signal: controller.signal,
      redirect: 'error',
    })
    if (!response.ok) throw Error('公路服务暂不可用')
    const data = await response.json()
    if (data.code !== 'Ok' || data.distances?.length !== points.length) throw Error('未查到可用路线')
    return data.distances.map(([m], i) => ({
      m: Number.isFinite(m) && m > 0 ? m : null,
      snap: Math.round(data.sources[i].distance),
      last: Math.round(data.destinations[0].distance),
    }))
  } finally {
    clearTimeout(timer)
  }
}
async function computeRoad(viaServer = false) {
  if (!dest || role !== 'buyer') return
  const ps = [
    ...new Map(
      [...ranked, ...rows]
        .filter((r) => r.point && !getRoute(r.point))
        .map((r) => [roadKey(r.point), r.point]),
    ).values(),
  ].slice(0, 60)
  if (!ps.length) {
    hint('已有可用里程')
    return
  }
  const key = roadKey(dest),
    job = ++roadJobs
  roadWorking = true
  roadFailure = ''
  updateRoadNote()
  try {
    const pair = (p) => ({ lng: p.lng, lat: p.lat })
    const result = viaServer
      ? await api('/api/road', { dest: pair(dest), points: ps.map(pair) })
      : await browserRoad(ps, dest)
    if (job !== roadJobs || !dest || key !== roadKey(dest)) return
    result.forEach((t, i) => {
      customRoads[key + '/' + roadKey(ps[i])] = t
    })
    store('roads', customRoads)
    rebuild()
    render()
    hint('已取得 ' + result.filter((t) => t.m).length + ' 条普通公路路线')
  } catch (err) {
    if (job === roadJobs) roadFailure = '未取得公路里程，请在详情中打开高德'
  } finally {
    if (job === roadJobs) {
      roadWorking = false
      updateRoadNote()
    }
  }
}
function journey(r) {
  if (!dest) return btn('选择收货地，查看路线', 'destination', 'light full')
  const d = r.road
  const mapurl =
    'https://uri.amap.com/navigation?from=' +
    roadKey(r.point) +
    ',' +
    encodeURIComponent('供货矿点') +
    '&to=' +
    roadKey(dest) +
    ',' +
    encodeURIComponent('收货点') +
    '&mode=car&policy=0&coordinate=wgs84&src=meipo&callnative=1'
  return `<div class="trip"><small>到 ${e(dest.n)} · 普通驾车规划</small><h3>${d ? d.km.toFixed(1) + ' 公里' : '暂无公路里程'}</h3>
 <p class="note">${d ? '起点偏离可通行道路约 ' + d.snap + ' 米，终点约 ' + d.last + ' 米。' : ''}未考虑重载限行，实际以装车口、厂门和承运车辆为准。</p>
 ${d?.snap > 1000 || d?.last > 1000 ? '<p class="warn">道路起终点与参考坐标相差超过 1 公里，建议补录准确位置。</p>' : ''}
 <a href="${e(mapurl)}" target="_blank" rel="noreferrer" class="solid full">用高德查看驾车路线</a>
 ${auth.truck ? btn('按车型查询货车里程', 'vehicle', 'light full gap', r.id) : '<p class="note">专业货车服务未开通。请在高德中核对起终点并切换为货车模式。</p>'}</div>`
}
function vehicle(id) {
  const r = rows.find((x) => x.id === id)
  modal(
    '高德重型货车规划',
    `<p>${e(r.mine)} 至 ${e(dest.n)}</p><form id="vehicle"><div class="grid">${[
      ['height', '车高 / 米'],
      ['width', '车宽 / 米'],
      ['load', '总重 / 吨'],
      ['weight', '核定载重 / 吨'],
      ['axis', '轴数'],
    ]
      .map(
        ([k, n]) =>
          `<label>${n}<input name="${k}" type="number" min="0.1" step="${k === 'axis' ? '1' : 'any'}" required></label>`,
      )
      .join('')}</div>
 <p class="warn">将起终点和车辆参数提交高德。未提供车牌，不含车牌政策限行判断。请在出车前核实。</p>
 <button class="solid full" type="submit">查询规划里程</button><div id="truckResult"></div></form>`,
  )
  $('vehicle').onsubmit = async (ev) => {
    ev.preventDefault()
    const params = Object.fromEntries(new FormData(ev.target)),
      el = $('truckResult'),
      pair = (p) => ({ lng: p.lng, lat: p.lat })
    el.textContent = '正在查询…'
    try {
      const out = await api('/api/truck', { from: pair(r.point), dest: pair(dest), vehicle: params })
      el.textContent =
        '高德规划 ' +
        (out.m / 1000).toFixed(1) +
        ' 公里 · ' +
        ({ '-1': '路线未提示限行', 1: '已规避部分限行', 2: '起点限行', 3: '终点限行' }[out.restriction] ||
          '请另核限行')
    } catch (err) {
      el.textContent = err.message
    }
  }
}
Object.assign(actions, {
  vehicle,
  roadConfirm: () =>
    modal(
      '查询公路里程',
      `<p>将缺失路线的矿点与收货点坐标发送给 OSRM 公路服务，由浏览器直接查询，单次最多 60 个矿点。</p>${btn('浏览器查询', 'roadQuery', 'solid full')}${btn('尝试服务器查询', 'serverQuery', 'light full gap')}`,
    ),
  roadQuery: () => {
    closeSheet()
    computeRoad()
  },
  serverQuery: () => {
    closeSheet()
    computeRoad(true)
  },
  roadInfo: () =>
    modal(
      '里程来源',
      `<p>普通驾车距离来自 OpenStreetMap 路网及 OSRM 道路规划。预置了 46 个矿点到 9 个旗区参考点的 414 组路线。</p><p>公路数据截至 2026 年 12 月 17 日。自定义位置按查询结果保存于当前浏览器。带 ⚠ 的矿点距道路超过一公里。矿点坐标可能与实际装车位置不同。</p><p>普通路线未计限高、限重和货车限行。请在报价详情中使用高德复核。</p>`,
    ),
})
async function openTools(i) {
  const data = await api('/api/lab')
  const f = document.createElement('iframe')
  f.title = '测算与复盘'
  f.id = 'historyPane'
  f.style.cssText = 'position:fixed;z-index:99;inset:0;background:white;width:100%;height:100dvh;border:none'
  const code = (k) =>
    '<script>' +
    data['/tools/' + k + '.js']
      .replace('go(Number(new URLSearchParams(location.search).get("tab"))||0);', 'go(' + Number(i) + ');')
      .replace(/<\/script/gi, '<\\/script') +
    '<\/script>'
  f.srcdoc = data['/tools/index.html']
    .replace(
      'href="/"',
      'href="#" onclick="parent.document.getElementById(\'historyPane\').remove();return false"',
    )
    .replace(
      '<link rel="stylesheet" href="style.css">',
      () => '<style>' + data['/tools/style.css'] + '</style>',
    )
    .replace(/<script src="(market|logic|ui)\.js"><\/script>/g, (_, k) => code(k))
  closeSheet()
  document.body.append(f)
}
window.addEventListener('DOMContentLoaded', init)
