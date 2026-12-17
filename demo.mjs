import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import worker from './worker.js'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const digest = (pass) =>
  createHash('sha256')
    .update('mp-v1:' + pass)
    .digest('hex')

// Only serve explicit frontend assets. Neither source files nor arbitrary paths can be read.
function loadAssets() {
  const assets = {}
  for (const name of [
    'index.html',
    'app.css',
    'portal.js',
    'map.js',
    'app.js',
    'lunar.js',
    'lunar.LICENSE',
    'mine.svg',
    'mark.svg',
    'sunset.svg',
    'aliases.json',
    'geo.json',
    'routes.json',
  ]) {
    assets['/' + name] = read(name)
  }
  for (const name of ['index.html', 'logic.js', 'market.js', 'ui.js', 'style.css', 'mine.svg']) {
    assets['/tools/' + name] = read('lab-' + name)
  }
  assets['/market.json'] = read('sample-market.json')
  return assets
}

// Minimal adapter for the database interface used by the Worker.
export function createDemo() {
  const db = new DatabaseSync(':memory:')
  db.exec(read('schema.sql'))
  const DB = {
    prepare(sql, values = []) {
      const op = db.prepare(sql)
      return {
        bind: (...v) => DB.prepare(sql, v),
        all: () => ({ results: op.all(...values) }),
        first: () => op.get(...values),
        run: () => ({ meta: op.run(...values) }),
      }
    },
  }
  const demoB = 'B'.repeat(16),
    demoS = 'S'.repeat(16)
  const env = { DB, assets: loadAssets(), MP_BUYER: digest(demoB), MP_SELLER: digest(demoS) }
  return {
    demoB,
    demoS,
    dispatch: (request, localOwner = false) => worker.fetch(request, { ...env, localOwner }),
  }
}
