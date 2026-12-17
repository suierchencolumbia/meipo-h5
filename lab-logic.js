const avg = (v) => v.reduce((s, x) => s + x, 0) / v.length
const round = (x, n = 2) => Number(x.toFixed(n))
const num = (x, n = 2) => (x == null ? '—' : x.toLocaleString('zh-CN', { maximumFractionDigits: n }))
const sign = (x, n = 2) => (x > 0 ? '+' + num(x, n) : num(x, n))
function settle(p, q, t) {
  if (
    !Number.isInteger(q) ||
    q < 3000 ||
    q > 9000 ||
    !Number.isFinite(p) ||
    p <= 0 ||
    p > 9999 ||
    t <= 0 ||
    t > 20000 ||
    !Number.isInteger(t)
  )
    return null
  const adj = q < 3500 ? -0.032 : q < 4500 ? -0.008 : q < 5000 ? 0 : q < 5500 ? 0.012 : 0.025
  const rate = (p / 4500 + adj) * q
  return rate > 0 ? { rate, total: rate * t, adj, delta: (rate - p) * t } : null
}
function estimate(q, s, a, ds, da, shock, world = 0, port = 0) {
  if (
    ![q, s, a, ds, da, shock, world, port].every(Number.isFinite) ||
    q < 4500 ||
    q > 5500 ||
    s < 0 ||
    s > 10 ||
    a < 0 ||
    a > 80 ||
    ds < 0 ||
    ds > 200 ||
    da < 0 ||
    da > 200 ||
    Math.max(Math.abs(shock), Math.abs(world), Math.abs(port)) > 30
  )
    return null
  const l = q < 5000 ? 4500 : 5000,
    h = l + 500,
    w = (q - l) / 500
  const band = benchmarks.pit[l].map((lo, i) => lo * (1 - w) + benchmarks.pit[h][i] * w)
  const quality = -(s - 1) * ds - (a - 12) * da
  const vals = band.map((v) => v + quality)
  const future = vals.map((v) => v * (1 + shock / 100) + port + world)
  if (Math.min(...vals, ...future) <= 0) return null
  return { band, quality, vals, future }
}
function report(rows) {
  const closed = rows.filter((r) => r.deal != null),
    known = rows.filter((r) => r.status === '已成交' || r.status === '已流标')
  const total = closed.reduce((s, r) => s + r.volume, 0),
    weighted = total ? closed.reduce((s, r) => s + r.volume * r.deal, 0) / total : null
  const premium = closed.length ? avg(closed.map((r) => r.deal - r.ask)) : null
  const shifts = rows.slice(1).map((r, i) => r.ask - rows[i].ask)
  return {
    closed,
    total,
    weighted,
    premium,
    shifts,
    falls: shifts.filter((x) => x < 0).length,
    failed: known.length - closed.length,
    unknown: rows.filter((r) => r.status === '结果未知').length,
    pre: rows.filter((r) => r.status === '预告').length,
  }
}
// A one-lag ridge regression of consecutive opening prices. Fit and evaluate only on past observations.
function forecast(rows) {
  let xs = rows.filter((r) => r.status !== '预告').map((r) => r.ask)
  if (xs.length < 6) return null
  const predict = (x) => {
    const a = x.slice(0, -1),
      b = x.slice(1),
      ma = avg(a),
      mb = avg(b)
    const beta =
      a.reduce((s, t, i) => s + (t - ma) * (b[i] - mb), 0) / (a.reduce((s, t) => s + (t - ma) ** 2, 0) + 400)
    return mb + beta * (x.at(-1) - ma)
  }
  let err = [],
    prior = []
  for (let i = 4; i < xs.length; i++) {
    err.push(Math.abs(predict(xs.slice(0, i)) - xs[i]))
    prior.push(Math.abs(xs[i - 1] - xs[i]))
  }
  return {
    n: xs.length,
    tests: err.length,
    fit: predict(xs),
    mae: avg(err),
    naive: avg(prior),
    last: xs.at(-1),
  }
}
function importHistory(str) {
  const lines = str
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((r) => r.trim())
  if (lines.length < 2 || lines.length > 501) throw Error('需粘贴表头和 1 至 500 行记录。')
  const split = (s) => s.split(/\t|,|，/).map((v) => v.trim())
  const head = split(lines.shift()).join(',')
  if (head !== '矿名,品种,热值,日期,时间,场次号,起拍价,计划吨数,状态,成交价,成交吨数')
    throw Error('请沿用模板的 11 列和表头。')
  let ids = new Set(),
    spec = null
  const rows = lines
    .map((line, i) => {
      const cols = split(line),
        [mine, product, heat, day, time, id, ask, tons, status, deal, volume] = cols
      const fail = (msg) => {
        throw Error('第 ' + (i + 2) + ' 行' + msg)
      }
      if (
        cols.length !== 11 ||
        !mine ||
        !product ||
        !id ||
        mine.length > 45 ||
        product.length > 30 ||
        id.length > 60
      )
        fail('字段不全或格式错误。请保留最后两列。')
      if (
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0, 10) !== day ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      )
        fail('日期或时间需为 YYYY-MM-DD 和 HH:mm。')
      if (ids.has(id)) fail('场次号重复。')
      ids.add(id)
      if (
        ![heat, ask, tons].every((v) => Number.isFinite(+v) && +v > 0 && +v <= 1e8) ||
        +heat > 10000 ||
        +ask > 99999
      )
        fail('热值、起拍价和计划量必须为合理正数。')
      let specKey = JSON.stringify([mine, product, +heat])
      if (spec && spec !== specKey) fail('请一次只导入一个煤矿、一个品种和一个热值。')
      spec = specKey
      if (!['已成交', '已流标', '结果未知'].includes(status)) fail('状态应为已成交、已流标或结果未知。')
      if (
        status === '已成交'
          ? !(Number.isFinite(+deal) && +deal > 0 && +deal < 1e5 && +volume > 0 && +volume <= +tons)
          : !!(deal || volume)
      )
        fail('请核对成交价和成交吨数。未成交场次这两列应留空。')
      return {
        mine,
        product,
        q: +heat,
        day,
        time,
        id,
        ask: +ask,
        tons: +tons,
        status,
        deal: deal ? +deal : null,
        volume: volume ? +volume : null,
      }
    })
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
  return { q: rows[0].q, name: rows[0].mine + ' · ' + rows[0].product, custom: true, rows }
}
