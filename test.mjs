import assert from 'node:assert/strict'
import { createDemo } from './demo.mjs'
const { dispatch, demoB, demoS } = createDemo()
function call(path, id = 'test', payload) {
  const headers = { 'Content-Type': 'application/json' }
  if (id && id !== 'test') headers['X-Meipo-Pass'] = id
  return dispatch(
    new Request('http://127.0.0.1' + path, {
      headers,
      method: payload ? 'POST' : 'GET',
      body: payload ? JSON.stringify(payload) : undefined,
    }),
    id === 'test',
  )
}
async function check(path, id, o, status = 200) {
  const r = await call(path, id, o)
  const data = await r.json()
  assert.equal(r.status, status, JSON.stringify([path, r.status, data.error]))
  return data
}
{
  const input = {
    firm: '测试',
    mine: '陶忽图煤矿',
    mode: '挂牌',
    coal: '动力煤',
    kind: '工程煤',
    q: '4500',
    tons: 3500,
    price: 334,
    trade: '坑口交货',
    ship: '汽运',
    pay: '预付款',
    lock: '待确认',
    tax: '含税',
    address: '坑口',
    start: '2026-12-17 11:00',
    end: '2099-12-20 11:00',
    published: true,
    review: 'approved',
  }
  const issue = (kind) => check('/api/passes', 'test', { action: 'issue', label: '样例', days: 7, kind })
  const b = (await issue('buyer')).plain,
    a = (await issue('seller')).plain,
    c = (await issue('seller')).plain
  assert.equal((await check('/api/session', '')).kind, 'guest')
  await check('/api/session', 'X'.repeat(16), null, 401)
  for (const [id, path] of [
    [a, '/api/all'],
    [b, '/api/mine'],
    [b, '/api/queue'],
    [a, '/api/queue'],
    [b, '/api/passes'],
    [a, '/market.json'],
    [a, '/api/lab'],
    [a, '/tools/market.js'],
    ['', '/market.json'],
    ['', '/geo.json'],
    ['', '/routes.json'],
    ['', '/api/all'],
  ])
    await check(path, id, null, id ? 403 : 401)
  await check('/api/mine', b, input, 403)
  const submitted = await check('/api/mine', a, input)
  const view = () => check('/api/all', b)
  assert.equal(submitted.review, 'pending')
  assert.equal((await view()).length, 0)
  assert.equal((await check('/api/mine', c)).length, 0)
  await check('/api/mine', c, { ...input, ...submitted }, 409)
  await check('/api/mine', a, { ...input, mode: '邀约' }, 400)
  await check('/api/review', a, { ...submitted, action: 'approve' }, 403)
  await check('/api/review', 'test', { ...submitted, action: 'return', reason: '' }, 400)
  const rejection = await check('/api/review', 'test', { ...submitted, action: 'return', reason: '请改价格' })
  assert.equal((await check('/api/mine', a))[0].feedback, '请改价格')
  const update = await check('/api/mine', a, { ...input, ...rejection, price: 351 })
  const approve = (info) => check('/api/review', 'test', { ...info, action: 'approve' })
  await check('/api/review', 'test', { ...submitted, action: 'approve' }, 409)
  assert.equal((await view()).length, 0)
  const yes = await approve(update)
  assert.equal((await view())[0].price, 351)
  assert.equal((await view())[0].feedback, undefined)
  const edit = await check('/api/mine', a, { ...input, ...yes, price: 390 })
  assert.equal((await view()).length, 0)
  const last = await approve(edit)
  await check('/api/mine', a, { action: 'withdraw', ...last })
  assert.equal((await view()).length, 0)
  const all = await check('/api/passes', 'test')
  await check('/api/passes', 'test', {
    action: 'revoke',
    id: all.find((p) => p.kind === 'buyer' && !p.id.startsWith('welcome-')).id,
  })
  await check('/api/all', b, null, 401)
  assert.equal((await check('/market.json', 'test')).rows.length, 8)
  const rr = await check('/routes.json', 'test')
  assert.equal(rr.points.M2236.m[1], 73765.7)
  assert.equal(Object.keys(rr.points).length, 46)
  await check('/api/truck', 'test', {}, 409)
  {
    assert.equal((await check('/api/session', demoB)).kind, 'buyer')
    await check('/api/passes', 'test', { action: 'revoke', id: 'welcome-buyer' })
    await check('/api/session', demoB, null, 401)
  }
  console.log(
    'PASS guest denial, access codes, owner, seller isolation, submit-return-edit-approve-withdraw, stale updates, permissions, roads, revocation',
  )
}
