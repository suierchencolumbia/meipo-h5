'use strict'
let cx,
  cy,
  z,
  mapRows = [],
  groups = [],
  picking = false,
  showAll = false,
  observer,
  pointerMap = new Map(),
  pending
const dims = () => [$('atlas').clientWidth, $('atlas').clientHeight]
const project = (x, y) => [(x - cx) * z * 0.78 + mw / 2, (cy - y) * z + mh / 2]
const invert = (x, y) => ({
  lng: +(cx + (x - mw / 2) / z / 0.78).toFixed(6),
  lat: +(cy - (y - mh / 2) / z).toFixed(6),
})
let mw, mh
function fitMap() {
  const [w, h] = dims()
  cx = 109.97
  cy = 39.14
  z = Math.min((w - 90) / 2.04, (h - 60) / 2.11)
}
function centerPoint(p) {
  cx = p.lng
  cy = p.lat
  z = Math.max(z, 950)
}
function zoom(by, x = mw / 2, y = mh / 2) {
  let a = invert(x, y)
  z = Math.max(40, Math.min(12000, z * by))
  let b = invert(x, y)
  cx += a.lng - b.lng
  cy += a.lat - b.lat
  paint()
}
function initMap() {
  ;[mw, mh] = dims()
  observer?.disconnect()
  pointerMap.clear()
  picking = false
  showAll = false
  const el = $('atlas')
  fitMap()
  observer = new ResizeObserver(() => {
    if (role === 'buyer' && el.isConnected) paint()
  })
  observer.observe(el)
  let moved = false,
    start
  const pos = (ev) => {
    const r = el.getBoundingClientRect()
    return [ev.clientX - r.left, ev.clientY - r.top]
  }
  const span = () => {
    let [a, b] = [...pointerMap.values()]
    return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }
  el.onpointerdown = (ev) => {
    if (ev.target.closest('button')) return
    el.setPointerCapture(ev.pointerId)
    start = pos(ev)
    pointerMap.set(ev.pointerId, start)
    moved = pointerMap.size > 1
  }
  el.onpointermove = (ev) => {
    let old = pointerMap.get(ev.pointerId)
    if (!old) return
    let cur = pos(ev),
      dist = pointerMap.size === 2 ? span()[0] : 0
    pointerMap.set(ev.pointerId, cur)
    if (dist) {
      const [d, x, y] = span()
      zoom(d / dist, x, y)
      return
    }
    if (Math.hypot(cur[0] - start[0], cur[1] - start[1]) > 4) moved = true
    if (moved) {
      cx -= (cur[0] - old[0]) / z / 0.78
      cy += (cur[1] - old[1]) / z
      cx = Math.max(70, Math.min(140, cx))
      cy = Math.max(0, Math.min(60, cy))
      cancelAnimationFrame(pending)
      pending = requestAnimationFrame(paint)
    }
  }
  el.onpointerup = (ev) => {
    if (!pointerMap.has(ev.pointerId)) return
    pointerMap.delete(ev.pointerId)
    if (moved || pointerMap.size) return
    const [x, y] = pos(ev)
    if (picking) {
      const pt = invert(x, y)
      modal(
        '确认地图选点',
        `<p>经度 ${pt.lng}　纬度 ${pt.lat}</p><p class="note">确认后将起终点坐标发送给 OSRM 查询普通驾车里程。</p><input id="chosenName" value="我的收货地" maxlength="36"><div class="actions">${btn('重新选择', 'close', 'light')}<button class="solid" id="usePt">设为收货地</button></div>`,
      )
      $('usePt').onclick = () => {
        picking = false
        setDest({ ...pt, n: $('chosenName').value.trim() || '我的收货地' })
      }
    } else if (showAll) {
      const p = geo.mines.find((p) => {
        const [u, v] = project(p.lng, p.lat)
        return Math.hypot(u - x, v - y) < 9
      })
      if (p)
        modal(
          '参考矿点',
          `<h3>${e(
            geo.mines
              .filter((t) => t.lng === p.lng && t.lat === p.lat)
              .map((t) => t.n)
              .join(' / '),
          )}</h3><p>${p.c} · ${p.lng}, ${p.lat}</p><p>${dest ? '至 ' + e(dest.n) + ' · ' + e(dist({ point: p, road: getRoute(p), dist: getRoute(p)?.km })) : ''}</p>${link(p.source, '矿点来源')}`,
        )
    }
  }
  el.onpointercancel = (ev) => pointerMap.delete(ev.pointerId)
  el.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault()
      zoom(ev.deltaY < 0 ? 1.22 : 0.82, ...pos(ev))
    },
    { passive: false },
  )
}
function drawMap(a) {
  mapRows = a
  paint()
}
function paint() {
  if (!$('terrain')) return
  const cvs = $('terrain'),
    ctx = cvs.getContext('2d'),
    dpr = Math.min(2, devicePixelRatio || 1)
  ;[mw, mh] = dims()
  cvs.width = mw * dpr
  cvs.height = mh * dpr
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#e7eee6'
  ctx.fillRect(0, 0, mw, mh)
  const path = (coords) => {
    ctx.beginPath()
    coords.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...project(x, y)))
  }
  const fills = [
    '#e7efd9',
    '#f1efdd',
    '#deeccd',
    '#f3efda',
    '#e9ecdc',
    '#e3eedc',
    '#e4ebda',
    '#f2ecd6',
    '#e6efde',
  ]
  geo.districts.forEach(([, line], i) => {
    path(line)
    ctx.fillStyle = fills[i % fills.length]
    ctx.fill()
    ctx.strokeStyle = '#becfbd'
    ctx.setLineDash([4, 4])
    ctx.lineWidth = 1
    ctx.stroke()
  })
  const lines = (k, w, color, dash = []) => {
    ctx.strokeStyle = color
    ctx.lineWidth = w
    ctx.setLineDash(dash)
    for (let line of geo[k]) {
      path(line)
      ctx.stroke()
    }
  }
  lines('water', 6, '#acd5ec')
  lines('roads', 4, '#e4d3a7')
  lines('roads', 2.5, '#fffef9')
  lines('rail', 1.3, '#a4ad9f', [4, 4])
  ctx.setLineDash([])
  function name(text, x, y, big = false) {
    ctx.font = (big ? 'bold 17' : 'bold 13') + 'px sans-serif'
    ctx.textAlign = 'center'
    ctx.strokeStyle = 'rgba(255,255,255,.95)'
    ctx.lineWidth = 3
    ctx.strokeText(text, x, y)
    ctx.fillStyle = big ? '#496456' : '#768372'
    ctx.fillText(text, x, y)
  }
  const places = [
    ...geo.seats.filter((p) => !['康巴什区', '伊金霍洛旗'].includes(p.n)),
    { n: '鄂尔多斯', lng: 109.72, lat: 39.58 },
    { n: '神木', lng: 110.5, lat: 38.82 },
    { n: '榆林', lng: 109.73, lat: 38.28 },
    { n: '包头', lng: 109.84, lat: 40.65 },
    { n: '府谷', lng: 111.06, lat: 39.03 },
  ]
  if (z > 580) places.push(...geo.seats.slice(1, 2), geo.seats.at(-1))
  const used = []
  for (let p of places) {
    const [x, y] = project(p.lng, p.lat)
    if (used.some(([a, b]) => Math.abs(x - a) < 65 && Math.abs(y - b) < 17)) continue
    name(p.n, x, y, p.n === '鄂尔多斯')
    used.push([x, y])
  }
  if (showAll)
    for (let p of geo.mines) {
      ctx.fillStyle = '#32756eb0'
      ctx.beginPath()
      ctx.arc(...project(p.lng, p.lat), 3.2, 0, 2 * Math.PI)
      ctx.fill()
    }
  const points = new Map()
  for (let r of mapRows) {
    if (!r.point) continue
    const p = r.point
    if (!points.has(p.id)) points.set(p.id, { p, rows: [] })
    points.get(p.id).rows.push(r)
  }
  groups = []
  for (let { p, rows: rs } of points.values()) {
    const [x, y] = project(p.lng, p.lat)
    if (x < 0 || x > mw || y < 0 || y > mh) continue
    const a = groups.find((g) => Math.abs(x - g.x) < 69 && Math.abs(y - g.y) < 39)
    if (a) {
      a.ids.push(p.id)
      a.rows.push(...rs)
    } else groups.push({ x, y, ids: [p.id], rows: [...rs], p })
  }
  let html = ''
  if (dest) {
    let [x, y] = project(dest.lng, dest.lat)
    html += `<div class="destination" style="left:${x}px;top:${y}px">${ic('pin', 23)}收</div>`
  }
  if (!picking)
    html += groups
      .map(({ x, y, ids, rows: rs, p }, i) => {
        let active = ids.some((id) => focusIds.includes(id)),
          current = rs.filter((r) => r.price).sort((a, b) => b.start.localeCompare(a.start))[0] || rs[0]
        let cluster = ids.length > 1,
          old = ['历史挂牌', '已结束', '已过期'].includes(current.status)
        let label = cluster ? ids.length + ' 矿' : current.price ? '¥' + num(current.price) : '询价'
        return `<button class="bubble ${active ? 'hot' : cluster ? 'cluster' : old ? 'history' : ''}" title="${e(cluster ? label : current.mine + ' · ' + current.priceLabel + ' · ' + price(current))}" style="left:${Math.min(mw - 30, Math.max(30, x))}px;top:${Math.max(34, y)}px" data-act="pin" data-val="${i}">${label}</button>`
      })
      .join('')
  $('pins').innerHTML = html
  $('maptools').innerHTML = picking
    ? btn('点击收货位置 · 取消', 'cancelPick', 'light')
    : btn(showAll ? '隐藏参考点' : '全部矿点 ' + geo.locations, 'allpoints', '') +
      (focusIds.length ? btn('取消选点', 'unpin') : '')
}
function selectPin(i) {
  let g = groups[i]
  if (!g) return
  if (g.ids.length > 1 && z < 11900) {
    const ps = g.ids.map((id) => g.rows.find((r) => r.point.id === id).point)
    cx = ps.reduce((n, p) => n + p.lng, 0) / ps.length
    cy = ps.reduce((n, p) => n + p.lat, 0) / ps.length
    z = Math.min(12000, z * 2)
    focusIds = g.ids
  } else focusIds = focusIds.length === 1 && focusIds[0] === g.ids[0] ? [] : g.ids
  render()
  const r = ranked[0]
  if (r)
    hint(
      g.ids.length === 1 ? r.mine + ' · ' + ranked.length + ' 条' : g.ids.length + ' 个矿点，继续放大可拆分',
    )
}
