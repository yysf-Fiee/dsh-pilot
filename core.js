// RMB per million tokens. The embedded table is the offline fallback snapshot
// from 2026-12-16. The Host refreshes it from PRICE_SOURCE while online.
export const PRICE_SOURCE = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md'
export const PRICE_REFRESH_MS = 60 * 60 * 1000
export const defaults = Object.freeze({
  adaptive: true,
  parallel: 3,
  hit: 75,
  context: 80000,
  budget: 0,
  block: false,
  spike: 100000,
  period: 'auto',
  holidays: '',
  multipliers: '',
})

const embeddedModels = {
  'deepseek-flash': {
    off: { read: 0.02, miss: 1, out: 4 },
    peak: { read: 0.04, miss: 2, out: 8 },
  },
  'deepseek-v4-pro': {
    off: { read: 0.15, miss: 4.5, out: 13.5 },
    peak: { read: 0.3, miss: 9, out: 27 },
  },
}
const embeddedBook = { source: PRICE_SOURCE, fetchedAt: 0, models: embeddedModels }
const words = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

export function builtinPriceBook() {
  return {
    source: PRICE_SOURCE,
    fetchedAt: 0,
    models: Object.fromEntries(
      Object.entries(embeddedModels).map(([id, price]) => [
        id,
        { off: { ...price.off }, peak: { ...price.peak } },
      ]),
    ),
  }
}

export function validPriceBook(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  if (typeof value.source !== 'string' || !value.source) return false
  if (!Number.isFinite(value.fetchedAt) || value.fetchedAt < 0) return false
  if (!value.models || typeof value.models !== 'object' || Array.isArray(value.models)) return false
  const ids = Object.keys(value.models)
  if (!ids.length) return false
  for (const id of ids) {
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(id)) return false
    const item = value.models[id]
    if (!item || typeof item !== 'object') return false
    for (const period of ['off', 'peak'])
      for (const kind of ['read', 'miss', 'out']) {
        const n = item[period]?.[kind]
        if (!Number.isFinite(n) || n < 0) return false
      }
  }
  return true
}

const markdownCells = (line) => {
  const text = line.trim()
  if (!text.startsWith('|')) return null
  const body = text.endsWith('|') ? text.slice(1, -1) : text.slice(1)
  return body.split('|').map((cell) => cell.replace(/<[^>]*>/g, '').trim())
}

// Parse the official Chinese markdown pricing table. It is data, never code.
export function parsePriceMarkdown(markdown) {
  if (typeof markdown !== 'string' || markdown.length > 1000000)
    throw Error('官方价目内容格式不正确')
  const models = {}
  let columns
  for (const line of markdown.split(/\r?\n/)) {
    const cells = markdownCells(line)
    if (!cells) continue
    if (!columns && /^(模型|model)$/i.test(cells[0] ?? '')) {
      const found = []
      for (let i = 1; i < cells.length; i++) {
        const label = cells[i].trim()
        if (!label || /^(模型|model)$/i.test(label)) continue
        const id = label.replace(/\s*\(\d+\)\s*$/, '')
        if (/^[a-z0-9][a-z0-9._-]*$/i.test(id)) found.push({ index: i, id })
      }
      if (found.length) columns = found
      continue
    }
    if (!columns || !/^(价格|pricing)/i.test(cells[0] ?? '')) continue
    const metric = cells[1] ?? ''
    const period = /空闲|off[\s-]?peak/i.test(cells[2] ?? '')
      ? 'off'
      : /高峰|peak/i.test(cells[2] ?? '')
        ? 'peak'
        : null
    const kind = /缓存未命中|cache\s*miss/i.test(metric)
      ? 'miss'
      : /缓存命中|cache\s*hit/i.test(metric)
        ? 'read'
        : /输出|output/i.test(metric)
          ? 'out'
          : null
    if (!period || !kind) continue
    for (const { index, id } of columns) {
      const raw = (cells[index] ?? '').replace(/,/g, '')
      if (/\$|USD|美元/i.test(raw)) throw Error('官方价目不是人民币格式')
      if (!/(元|CNY|¥|￥|人民币)/i.test(raw))
        throw Error(`官方价目缺少人民币单位：${id} ${period} ${kind}`)
      const amount = raw.match(/\d+(?:\.\d+)?/)
      const value = amount ? Number(amount[0]) : NaN
      if (!Number.isFinite(value) || value < 0)
        throw Error(`官方价目数值无效：${id} ${period} ${kind}`)
      models[id] ??= { off: {}, peak: {} }
      models[id][period][kind] = value
    }
  }
  if (!columns || !Object.keys(models).length) throw Error('官方价目缺少模型价格表')
  for (const [id, entry] of Object.entries(models))
    for (const period of ['off', 'peak'])
      for (const kind of ['read', 'miss', 'out'])
        if (!Number.isFinite(entry[period][kind]) || entry[period][kind] <= 0)
          throw Error(`官方价目不完整：${id} ${period} ${kind}`)
  return { source: PRICE_SOURCE, fetchedAt: 0, models }
}

function priceFamily(id) {
  return (
    words(id)
      .filter((word) => word !== 'deepseek' && !/^v\d+$/.test(word) && !/^\d+$/.test(word))
      .at(-1) ?? null
  )
}

export function canonicalPriceModel(model, book = embeddedBook) {
  const raw = String(model || '').trim()
  if (!raw) return null
  const lower = raw.toLowerCase()
  const exact = Object.keys(book.models).find((id) => id.toLowerCase() === lower)
  if (exact) return exact
  const tokens = words(raw)
  if (!tokens.includes('deepseek')) return null
  const matches = Object.keys(book.models).filter((id) => {
    const family = priceFamily(id)
    return family && tokens.includes(family)
  })
  return matches.length === 1 ? matches[0] : null
}

export function multiplierMap(text) {
  const map = new Map()
  if (text == null || text === '') return map
  if (typeof text !== 'string') throw Error('渠道倍率格式不正确')
  for (const item of text.split(/[,，;；\n]+/)) {
    const part = item.trim()
    if (!part) continue
    const at = part.indexOf('=')
    const provider = at > 0 ? part.slice(0, at).trim() : ''
    const raw = at > 0 ? part.slice(at + 1).trim() : ''
    if (!provider || /\s/.test(provider) || !/^\d+(?:\.\d+)?$/.test(raw))
      throw Error('渠道倍率格式应为 provider=倍率，例如 qwenbailian=0.8')
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0 || value > 1000)
      throw Error('渠道倍率需在 0–1000 之间')
    map.set(provider, value)
  }
  return map
}

export function settings(raw) {
  const out = { ...defaults }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('配置格式不正确')
  for (const key of Object.keys(raw)) {
    const value = raw[key]
    if (!Object.hasOwn(out, key) || typeof value !== typeof out[key]) throw Error('配置字段不正确')
    out[key] = value
  }
  for (const [k, min, max] of [
    ['parallel', 1, 16],
    ['hit', 1, 100],
    ['budget', 0, 1000000],
    ['context', 1000, 2000000],
    ['spike', 1000, 100000000],
  ]) {
    if (
      !Number.isFinite(out[k]) ||
      out[k] < min ||
      out[k] > max ||
      (k !== 'budget' && !Number.isInteger(out[k]))
    )
      throw Error(`${k} 需在 ${min}–${max} 之间`)
  }
  if (!['auto', 'peak', 'off'].includes(out.period)) throw Error('请选择计价时段')
  multiplierMap(out.multipliers)
  out.multipliers = out.multipliers.trim()
  if (
    out.holidays.length > 2200 ||
    out.holidays
      .split(/[,，\s]+/)
      .some(
        (x) =>
          x &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(x) ||
            !Number.isFinite(Date.parse(x)) ||
            new Date(x).toISOString().slice(0, 10) !== x),
      )
  )
    throw Error('休假日请按 YYYY-MM-DD 填写，用逗号分隔')
  return out
}
export const day = (time) => new Date(time + 28800000).toISOString().slice(0, 10)
export function peak(time, cfg) {
  if (cfg.period !== 'auto') return cfg.period === 'peak'
  const d = new Date(time + 28800000),
    w = d.getUTCDay(),
    h = d.getUTCHours()
  return (
    w > 0 &&
    w < 6 &&
    ((h >= 9 && h < 12) || (h >= 14 && h < 18)) &&
    !cfg.holidays.split(/[,，\s]+/).includes(day(time))
  )
}
export function price(model, high, book = embeddedBook, multiplier = 1) {
  const canonical = canonicalPriceModel(model, book)
  const rate = canonical && book.models[canonical][high ? 'peak' : 'off']
  if (!rate || !Number.isFinite(multiplier) || multiplier < 0) return null
  return [rate.miss, rate.read, rate.out].map((n) => (n * multiplier) / 1e6)
}
const integer = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0)
export function measure(usage, model, high, rates = price(model, high)) {
  const miss = integer(usage.inputTokens),
    write = integer(usage.cacheWriteTokens),
    read = integer(usage.cacheReadTokens),
    out = integer(usage.outputTokens)
  const input = miss + read + write
  const complete = [
    usage.inputTokens,
    usage.outputTokens,
    usage.cacheReadTokens ?? 0,
    usage.cacheWriteTokens ?? 0,
  ].every((v) => Number.isSafeInteger(v) && v >= 0)
  const cost = complete && rates && !write ? miss * rates[0] + read * rates[1] + out * rates[2] : null
  return { miss, write, read, out, input, cost, ratio: input ? read / input : null }
}
// Only child model streams take a slot. Parent tools and the child lifetimes never hold it.
export class Queue {
  constructor() {
    this.active = 0
    this.waiting = []
    this.limit = 1
    this.closed = false
  }
  drain() {
    while (this.waiting.length && (this.closed || this.active < this.limit))
      this.waiting.shift().resolve(!this.closed)
  }
  enter(signal) {
    if (signal?.aborted || this.closed) return Promise.resolve(null)
    return new Promise((done) => {
      const cancel = () => {
        const i = this.waiting.indexOf(item)
        if (i >= 0) {
          this.waiting.splice(i, 1)
          item.resolve(false)
        }
      }
      const item = {
        resolve: (ok) => {
          signal?.removeEventListener('abort', cancel)
          if (!ok) return done(null)
          this.active++
          let held = true
          done(() => {
            if (held) {
              held = false
              this.active--
              this.drain()
            }
          })
        },
      }
      this.waiting.push(item)
      signal?.addEventListener('abort', cancel, { once: true })
      this.drain()
    })
  }
  set(n) {
    this.limit = n
    this.drain()
  }
  close() {
    this.closed = true
    this.drain()
  }
}
