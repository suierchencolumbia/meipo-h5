const hash = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
const res = (data, type = 'application/json', status = 200) =>
  new Response(typeof data === 'string' ? data : JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  })
const error = (msg, code = 400) => res({ error: msg }, undefined, code)
const validate = (o) => {
  const record = { dir: '销售' }
  for (const key of 'mode firm mine coal kind brand q s a w v size tons price start end trade ship pay lock tax address batch invited note floor'.split(
    ' ',
  )) {
    const v = String(o[key] ?? '').trim()
    if (v.length > 160) throw Error('单个字段最多 160 字')
    record[key] = v
  }
  for (const key of 'mode firm mine coal kind q tons price start end trade ship pay lock tax address'.split(
    ' ',
  ))
    if (!record[key]) throw Error('请补全必填信息')
  if (!['挂牌', '竞价', '询价', '邀约'].includes(record.mode) || (record.mode === '邀约' && !record.invited))
    throw Error('请核对交易方式和邀约对象')
  for (const [key, max] of Object.entries({
    s: 100,
    a: 100,
    w: 100,
    v: 100,
    q: 10000,
    price: 1000000,
    tons: 1e9,
    floor: 1e9,
  })) {
    const v = record[key]
    if (
      v &&
      (!/^\d+(\.\d+)?$/.test(v) || +v > max || (['q', 'price', 'tons', 'floor'].includes(key) && +v === 0))
    )
      throw Error('请核对数字范围')
  }
  if (+record.floor > +record.tons) throw Error('起购量超过供应量')
  if (
    ![record.start, record.end].every(
      (x) => /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(x) && isFinite(Date.parse(x.replace(' ', 'T') + '+08:00')),
    ) ||
    record.end <= record.start
  )
    throw Error('结束时间应晚于开始时间')
  record.price = Number(record.price)
  record.tons = Number(record.tons)
  if (record.end <= clock()) throw Error('报价已过期，请修改截止时间')
  return record
}

const clock = () => new Date(Date.now() + 28800000).toISOString().slice(0, 16).replace('T', ' ')
const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const issue = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => codeAlphabet[b % 32]).join('')
const expire = Date.now() + 86400000
const exec = (db, sql, ...args) => (args.length ? db.prepare(sql).bind(...args) : db.prepare(sql))
const initial = (env) =>
  ['buyer', 'seller']
    .filter((k) => env['MP_' + k.toUpperCase()])
    .map((k) => ({
      id: 'welcome-' + k,
      label: k === 'buyer' ? '首张采购体验卡' : '首张销售体验卡',
      kind: k,
      digest: env['MP_' + k.toUpperCase()],
      expires: expire,
    }))
async function identity(req, env) {
  const pass = req.headers.get('x-meipo-pass')
  if (pass) {
    const clean = pass.toUpperCase().replace(/[\s-]/g, '')
    if (!/^[A-Z2-9]{16}$/.test(clean)) return null
    const digest = await hash('mp-v1:' + clean)
    let grant = await exec(
      env.DB,
      'SELECT id,kind,expires,revoked FROM access_passes WHERE digest=?',
      digest,
    ).first()
    if (!grant) grant = initial(env).find((p) => p.digest === digest)
    if (grant && !grant.revoked && grant.expires > Date.now())
      return { uid: 'pass:' + grant.id, kind: grant.kind, expires: grant.expires }
    return null
  }
  // The HTTP adapter explicitly supplies local preview authority. Never trust a client header.
  if (env.localOwner === true) return { uid: 'local-reviewer', kind: 'admin' }
  return null
}
async function passes(db, env, data) {
  if (data.action === 'issue') {
    const label = String(data.label || '').trim(),
      kind = data.kind
    if (
      !label ||
      label.length > 36 ||
      !['buyer', 'seller'].includes(kind) ||
      ![1, 7, 14, 30].includes(+data.days)
    )
      return error('请核对客户名称、角色与有效期')
    const plain = issue(),
      expires = Date.now() + Number(data.days) * 86400000
    await exec(
      db,
      'INSERT INTO access_passes (id,digest,kind,label,expires) VALUES(?,?,?,?,?)',
      crypto.randomUUID(),
      await hash('mp-v1:' + plain),
      kind,
      label,
      expires,
    ).run()
    return res({ plain, expires })
  }
  if (data.action === 'revoke') {
    const demo = initial(env).find((p) => p.id === data.id)
    if (demo)
      await exec(
        db,
        'INSERT OR IGNORE INTO access_passes (id,digest,kind,label,expires,revoked) VALUES(?,?,?,?,?,1)',
        demo.id,
        demo.digest,
        demo.kind,
        demo.label,
        demo.expires,
      ).run()
    await exec(db, 'UPDATE access_passes SET revoked=1 WHERE id=?', String(data.id)).run()
    return res({ ok: true })
  }
  const saved = (
    await db.prepare('SELECT id,label,kind,expires,revoked FROM access_passes ORDER BY expires DESC').all()
  ).results
  return res([
    ...saved,
    ...initial(env)
      .filter((d) => !saved.some((p) => p.id === d.id))
      .map(({ digest, ...row }) => row),
  ])
}
async function offers(db, actor, section) {
  const mine = section === 'mine',
    all = section === 'all'
  let sql =
    'SELECT id,payload,review,updated,feedback,decision_time FROM offers WHERE ' +
    (mine
      ? 'owner=?'
      : all
        ? "published=1 AND review='approved' AND json_extract(payload,'$.end')>?"
        : '1=1') +
    ' ORDER BY updated DESC'
  const out = await exec(db, sql, ...(mine ? [actor.uid] : all ? [clock()] : [])).all()
  return res(
    out.results.map((r) => ({
      ...JSON.parse(r.payload),
      id: r.id,
      updated: r.updated,
      published: r.review === 'approved',
      review: r.review,
      ...(all ? {} : { feedback: r.feedback, decision: r.decision_time }),
    })),
  )
}
const stale = () => error('此笔报价已变更或无权操作，请刷新', 409)
async function editOffer(db, actor, o) {
  const uid = actor.uid,
    id = o.id ? String(o.id) : crypto.randomUUID(),
    old = Number(o.updated) || 0,
    ts = Math.max(Date.now(), old + 1)
  if (o.action === 'withdraw') {
    const q = await exec(
      db,
      "UPDATE offers SET published=0, review='withdrawn', feedback='', reviewer=NULL,decision_time=NULL, updated=? WHERE id=? AND owner=? AND updated=? AND review IN ('pending','approved')",
      ts,
      id,
      uid,
      old,
    ).run()
    return q.meta.changes ? res({ id, updated: ts }) : stale()
  }
  let row
  try {
    row = validate(o)
  } catch (ex) {
    return error(ex.message)
  }
  if (o.id) {
    const q = await exec(
      db,
      "UPDATE offers SET payload=?,published=0,review='pending',feedback='',reviewer=NULL,decision_time=NULL,updated=? WHERE id=? AND owner=? AND updated=?",
      JSON.stringify(row),
      ts,
      id,
      uid,
      old,
    ).run()
    if (!q.meta.changes) return stale()
  } else
    await exec(
      db,
      "INSERT INTO offers(id,owner,payload,published,updated,review) VALUES (?,?,?,0,?,'pending')",
      id,
      uid,
      JSON.stringify(row),
      ts,
    ).run()
  return res({ id, updated: ts, review: 'pending' })
}
async function review(db, actor, o) {
  const { id, action, updated } = o,
    yes = action === 'approve',
    take = action === 'takeDown',
    why = String(o.reason || '').trim()
  if (!id || !['approve', 'return', 'takeDown'].includes(action) || !Number.isSafeInteger(updated))
    return error('请选择操作')
  if (!yes && (!why || why.length > 160)) return error('请填写原因，最多 160 个字')
  const ts = Math.max(Date.now(), updated + 1)
  const q = await exec(
    db,
    'UPDATE offers SET published=?,review=?,feedback=?,reviewer=?,decision_time=?,updated=? WHERE id=? AND review=? AND updated=?' +
      (yes ? " AND json_extract(payload,'$.end')>?" : ''),
    yes ? 1 : 0,
    yes ? 'approved' : 'returned',
    yes ? '' : why,
    actor.uid,
    ts,
    ts,
    String(id),
    take ? 'approved' : 'pending',
    updated,
    ...(yes ? [clock()] : []),
  ).run()
  return q.meta.changes ? res({ id, updated: ts }) : error('记录已过期或已变更，请刷新后再审核', 409)
}
const publicFiles = new Set([
  '/index.html',
  '/app.css',
  '/app.js',
  '/portal.js',
  '/mine.svg',
  '/sunset.svg',
  '/map.js',
  '/lunar.js',
  '/lunar.LICENSE',
  '/mark.svg',
])
const asset = (ASSETS, f) =>
  res(
    ASSETS[f],
    {
      js: 'text/javascript',
      html: 'text/html',
      css: 'text/css',
      svg: 'image/svg+xml',
      json: 'application/json',
    }[f.split('.').pop()] || 'text/plain',
  )
export default {
  async fetch(req, env) {
    const ASSETS = env.assets
    try {
      const url = new URL(req.url),
        p = url.pathname === '/' ? '/index.html' : url.pathname,
        method = req.method,
        db = env.DB
      if ((method === 'GET' || method === 'HEAD') && publicFiles.has(p) && Object.hasOwn(ASSETS, p))
        return asset(ASSETS, p)
      if (!['GET', 'POST'].includes(method)) return error('无效请求', 405)
      const actor = await identity(req, env)
      if (method === 'GET' && p === '/api/session') {
        if (!actor)
          return req.headers.has('x-meipo-pass')
            ? error('访问码无效、已撤销或已到期', 401)
            : res({ kind: 'guest' })
        return res({
          kind: actor.kind,
          expires: actor.expires,
          scope: (await hash('meipo/v1/' + actor.uid)).slice(0, 24),
          truck: !!env.AMAP_TRUCK_KEY,
        })
      }
      if (!actor) return error('请登录或重新输入有效的访问码', 401)
      const admin = actor.kind === 'admin',
        buy = actor.kind === 'buyer' || admin,
        sell = actor.kind === 'seller' || admin
      if (method === 'GET') {
        if (p === '/api/mine' && sell) return await offers(db, actor, 'mine')
        if (p === '/api/all' && buy) return await offers(db, actor, 'all')
        if (p === '/api/queue' && admin) return await offers(db, actor, 'queue')
        if (p === '/api/passes' && admin) return await passes(db, env, {})
        if (p === '/api/lab' && buy)
          return res(Object.fromEntries(Object.entries(ASSETS).filter(([k]) => k.startsWith('/tools/'))))
        if (
          ['/aliases.json', '/geo.json'].includes(p) ||
          (buy && ['/market.json', '/routes.json'].includes(p))
        )
          return asset(ASSETS, p)
      } else {
        if (
          !req.headers.get('content-type')?.startsWith('application/json') ||
          req.headers.get('sec-fetch-site') === 'cross-site' ||
          (req.headers.get('origin') && req.headers.get('origin') !== url.origin)
        )
          return error('请在本站提交', 403)
        if (Number(req.headers.get('content-length')) > 24000) return error('内容过长')
        let data
        try {
          const s = await req.text()
          if (s.length > 24000) throw Error()
          data = JSON.parse(s)
          if (!data || typeof data !== 'object') throw Error()
        } catch {
          return error('无效的记录')
        }
        if (p === '/api/mine' && sell) return await editOffer(db, actor, data)
        if (p === '/api/review' && admin) return await review(db, actor, data)
        if (p === '/api/passes' && admin) return await passes(db, env, data)
        if (p === '/api/road' && buy) return await road(env, data)
        if (p === '/api/truck' && buy) return await truck(env, data)
      }
      return error('该身份没有此权限', 403)
    } catch {
      return error('服务暂时不可用，请稍后重试', 503)
    }
  },
}

function coord(p) {
  if (
    !p ||
    !Number.isFinite(p.lng) ||
    !Number.isFinite(p.lat) ||
    p.lng < 70 ||
    p.lng > 140 ||
    p.lat < 1 ||
    p.lat > 59
  )
    throw Error()
  return p.lng.toFixed(6) + ',' + p.lat.toFixed(6)
}
async function rate(db, key, ms) {
  const now = Date.now()
  const r = await exec(
    db,
    'INSERT INTO route_limits(channel,last_time) VALUES(?,?) ON CONFLICT(channel) DO UPDATE SET last_time=excluded.last_time WHERE route_limits.last_time<?',
    key,
    now,
    now - ms,
  ).run()
  return !!r.meta.changes
}
async function query(url, headers = {}) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000)
  try {
    const r = await fetch(url, { headers, signal: controller.signal, redirect: 'error' })
    if (!r.ok) throw Error()
    return await r.json()
  } finally {
    clearTimeout(timer)
  }
}
async function road(env, { dest, points }) {
  if (!Array.isArray(points) || !points.length || points.length > 60) return error('请检查起点数量')
  let locations
  try {
    locations = [...points, dest].map(coord).join(';')
  } catch {
    return error('请核对装车点和收货点坐标')
  }
  if (!(await rate(env.DB, 'routing', 2500))) return error('请稍等三秒再重新计算', 429)
  try {
    let api =
      'https://routing.openstreetmap.de/routed-car/table/v1/driving/' +
      locations +
      '?sources=' +
      points.map((p, i) => i).join(';') +
      '&destinations=' +
      points.length +
      '&annotations=distance'
    const data = await query(api, {
      'User-Agent': 'Meipo-Mobile-Demo/1.0 (https://github.com/suierchencolumbia/meipo-h5)',
    })
    if (data.code !== 'Ok' || data.distances?.length !== points.length) throw Error()
    const last = data.destinations[0].distance
    return res(
      data.distances.map(([m], i) => ({
        m: Number.isFinite(m) && m > 0 ? m : null,
        snap: Math.round(data.sources[i].distance),
        last: Math.round(last),
      })),
    )
  } catch {
    return error('道路服务暂不可用，可通过高德查看路线', 502)
  }
}
async function truck(env, { from, dest, vehicle }) {
  if (!env.AMAP_TRUCK_KEY) return error('高德货车服务暂未开通', 409)
  let loc
  try {
    loc = [coord(from), coord(dest)].join('|')
  } catch {
    return error('请核对起点与终点')
  }
  if (
    !vehicle ||
    !['height', 'width', 'load', 'weight', 'axis'].every(
      (k) =>
        +vehicle[k] > 0 && +vehicle[k] <= (k === 'axis' ? 20 : k === 'width' || k === 'height' ? 25.5 : 100),
    ) ||
    +vehicle.load <= +vehicle.weight ||
    !Number.isInteger(+vehicle.axis)
  )
    return error('请核对车辆参数，车辆总重应大于核定载重')
  if (!(await rate(env.DB, 'truck', 1300))) return error('请稍后重试', 429)
  try {
    const key = env.AMAP_TRUCK_KEY
    const geo = await query(
      'https://restapi.amap.com/v3/assistant/coordinate/convert?' +
        new URLSearchParams({ key, locations: loc, coordsys: 'gps' }),
    )
    if (geo.status !== '1' || geo.locations.split(';').length !== 2) throw Error()
    const [origin, destination] = geo.locations.split(';')
    const args = { origin, destination, strategy: '11', size: '4', key, nosteps: '1' }
    for (const k of ['height', 'width', 'load', 'weight', 'axis']) args[k] = String(+vehicle[k])
    const result = await query('https://restapi.amap.com/v4/direction/truck?' + new URLSearchParams(args))
    const path = result.data?.route?.paths?.[0]
    if (!path || !(Number(path.distance) > 0)) throw Error()
    return res({ m: +path.distance, seconds: +path.duration, restriction: String(path.restriction ?? 0) })
  } catch {
    return error('高德未返回可用的货车路线，请核对接口权限与车辆参数', 502)
  }
}
