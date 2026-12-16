// RMB per million tokens. Snapshot 2026-12-16. https://api-docs.deepseek.com/zh-cn/quick_start/pricing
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
})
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
export function price(model, high) {
  const table = ['deepseek-flash', 'deepseek-v4-flash', 'deepseek-v4-flash-vision-exp'].includes(model)
    ? [1, 0.02, 4]
    : model === 'deepseek-v4-pro'
      ? [4.5, 0.15, 13.5]
      : null
  return table?.map((n) => (n * (high ? 2 : 1)) / 1e6) ?? null
}
const integer = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0)
export function measure(usage, model, high) {
  const miss = integer(usage.inputTokens),
    write = integer(usage.cacheWriteTokens),
    read = integer(usage.cacheReadTokens),
    out = integer(usage.outputTokens)
  const rates = price(model, high),
    input = miss + read + write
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
