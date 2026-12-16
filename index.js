import { createHash } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  defaults,
  settings,
  Queue,
  measure,
  peak,
  price,
  day,
  PRICE_SOURCE,
  PRICE_REFRESH_MS,
  builtinPriceBook,
  validPriceBook,
  parsePriceMarkdown,
  multiplierMap,
} from './core.js'
export const name = 'dsh-pilot'
export const inject = ['connection', 'llm']
const VERSION = '0.2.1'
const hash = (v) => createHash('sha256').update(String(v)).digest('hex').slice(0, 24)
const blank = () => ({ calls: 0, miss: 0, read: 0, write: 0, out: 0, cost: 0, unknown: 0 })
function add(t, m, purpose) {
  t.calls++
  if (purpose) {
    t.aux = (t.aux || 0) + 1
    t.auxTokens = (t.auxTokens || 0) + m.input + m.out
  }
  for (const k of ['read', 'write', 'miss', 'out']) t[k] += m[k]
  if (m.cost === null) t.unknown++
  else t.cost += m.cost
}
const stop = (code, message) => ({
  type: 'finish',
  reason: { kind: code === 'ABORTED' ? 'aborted' : 'error', failure: { code, message } },
})
const num = (n) => n.toLocaleString('zh-CN')
export class Pilot {
  constructor(folder, now = Date.now, options = {}) {
    this.now = now
    this.fetchImpl = options.fetch || globalThis.fetch
    this.roots = new Map()
    this.children = new Map()
    this.chains = new Map()
    this.cfg = { ...defaults }
    this.days = {}
    this.saved = {}
    this.alerts = []
    this.recent = []
    this.fault = ''
    this.closed = false
    this.priceBook = builtinPriceBook()
    this.priceCheckedAt = 0
    this.priceError = ''
    this.priceRefreshing = false
    this.priceTask = null
    this.priceAbort = null
    this.multipliers = new Map()
    if (!folder) return
    this.file = join(folder, 'pilot-v1.json')
    this.priceFile = join(folder, 'prices-v1.json')
    try {
      mkdirSync(folder, { recursive: true })
      if (existsSync(this.file)) {
        const data = JSON.parse(readFileSync(this.file, 'utf8'))
        const cfg = settings(data.cfg)
        if (!data.days || !data.saved || !Array.isArray(data.recent) || !Array.isArray(data.alerts))
          throw Error('invalid')
        for (const t of [...Object.values(data.days), ...Object.values(data.saved)])
          if (!t || Object.keys(blank()).some((k) => !Number.isFinite(t[k]))) throw Error('invalid')
        if (
          data.recent.some(
            (r) =>
              !r ||
              !Number.isFinite(r.at) ||
              !Number.isFinite(r.input) ||
              !Number.isFinite(r.out) ||
              (r.cost !== null && !Number.isFinite(r.cost)),
          ) ||
          data.alerts.some((a) => !a || !Number.isFinite(a.at) || typeof a.text !== 'string')
        )
          throw Error('invalid')
        this.cfg = cfg
        this.days = data.days
        this.saved = data.saved
        this.recent = data.recent
        this.alerts = data.alerts
      }
    } catch {
      this.fault = '本地记录无法读取，已保留原文件。当前仅在内存中统计。'
      this.file = null
    }
    this.multipliers = multiplierMap(this.cfg.multipliers)
    this.loadPriceCache()
  }
  loadPriceCache() {
    if (!this.priceFile || !existsSync(this.priceFile)) return
    try {
      const data = JSON.parse(readFileSync(this.priceFile, 'utf8'))
      if (!validPriceBook(data)) throw Error('invalid')
      this.priceBook = { ...data, source: PRICE_SOURCE }
      this.priceCheckedAt = data.fetchedAt
    } catch {
      this.priceError = '本地价目缓存无法读取，当前使用内置备用价目。'
    }
  }
  savePriceCache() {
    if (!this.priceFile) return
    try {
      const tmp = this.priceFile + '.' + process.pid + '.tmp'
      writeFileSync(tmp, JSON.stringify(this.priceBook), { mode: 0o600 })
      renameSync(tmp, this.priceFile)
    } catch {
      this.priceError = '实时价目已更新，但本地缓存写入失败，重启后需要重新联网获取。'
    }
  }
  rateFor(model, provider, high) {
    return price(model, high, this.priceBook, this.multipliers.get(String(provider || '')) ?? 1)
  }
  async refreshPrices() {
    if (this.closed) return false
    if (this.priceTask) return this.priceTask
    if (typeof this.fetchImpl !== 'function') {
      this.priceCheckedAt = this.now()
      this.priceError = '当前运行环境不支持自动联网更新，继续使用现有价目。'
      return false
    }
    this.priceRefreshing = true
    this.priceTask = (async () => {
      const controller = new AbortController()
      this.priceAbort = controller
      const timeout = setTimeout(() => controller.abort(), 15000)
      timeout.unref?.()
      try {
        const response = await this.fetchImpl(PRICE_SOURCE, {
          method: 'GET',
          headers: { accept: 'text/markdown', 'user-agent': `dsh-pilot/${VERSION}` },
          signal: controller.signal,
          redirect: 'follow',
        })
        if (!response.ok) throw Error(`HTTP ${response.status}`)
        const book = parsePriceMarkdown(await response.text())
        book.fetchedAt = this.now()
        if (!validPriceBook(book)) throw Error('价目结构校验失败')
        if (this.closed) return false
        this.priceBook = book
        this.priceCheckedAt = book.fetchedAt
        this.priceError = ''
        this.savePriceCache()
        return true
      } catch (error) {
        if (this.closed) return false
        this.priceCheckedAt = this.now()
        const detail = String(error?.message || '网络错误').slice(0, 160)
        const basis = this.priceBook.fetchedAt ? '上次成功的价目' : '内置备用价目'
        this.priceError = `自动更新失败：${detail}。继续使用${basis}。`
        return false
      } finally {
        clearTimeout(timeout)
        if (this.priceAbort === controller) this.priceAbort = null
        this.priceRefreshing = false
        this.priceTask = null
      }
    })()
    return this.priceTask
  }
  flush() {
    clearTimeout(this.timer)
    this.timer = null
    if (!this.file) return
    try {
      const { cfg, days, saved, recent, alerts } = this,
        tmp = this.file + '.' + process.pid + '.tmp'
      writeFileSync(tmp, JSON.stringify({ cfg, days, saved, recent, alerts }), { mode: 0o600 })
      renameSync(tmp, this.file)
      this.fault = ''
    } catch {
      this.fault = '无法写入本地文件，当前统计和设置可能在重启后丢失。'
    }
  }
  dirty() {
    if (!this.closed && !this.timer) this.timer = setTimeout(() => this.flush(), 500).unref()
  }
  group(id) {
    const key = this.children.get(id)?.root ?? hash(id)
    if (!this.roots.has(key)) {
      const t = this.saved[key] ?? blank()
      this.roots.set(key, {
        key,
        t,
        q: new Queue(),
        kids: new Set(),
        last: t.last,
        burst: [],
        errors: [],
        inFlight: 0,
        activeChildren: 0,
      })
    }
    const g = this.roots.get(key)
    g.at = this.now()
    return g
  }
  start({ id, parentSessionId, local, runId }) {
    if (!id || !parentSessionId || local === false || this.closed) return
    const g = this.group(parentSessionId)
    if (!g.kids.size && !g.q.active) {
      g.q.set(1)
      g.sample = null
    }
    this.children.set(id, { root: g.key, runId })
    g.kids.add(id)
    const n = g.kids.size
    if (n >= 2 && g.last?.input >= this.cfg.context) {
      const worst = n * g.last.input,
        rate = this.rateFor(g.last.model, g.last.provider, peak(this.now(), this.cfg))
      this.warn(
        g,
        'parallel',
        `${n} 个子智能体并行。若均继承上次主会话上下文且缓存未命中，首轮约需 ${num(worst)} 个输入 Token${rate ? '，约 ¥' + (worst * rate[0]).toFixed(3) : ''}。${this.cfg.adaptive ? '已启用分批调度。' : '建议分批运行。'}`,
        true,
      )
    }
  }
  end({ id, runId }) {
    const c = this.children.get(id)
    if (!c || c.runId !== runId) return
    this.roots.get(c.root)?.kids.delete(id)
    this.children.delete(id)
    this.chains.delete(id)
  }
  warn(g, kind, text, replace = false) {
    const at = this.now(),
      idx = this.alerts.findIndex((a) => a.kind === kind && a.root === g.key && at - a.at < 30000)
    if (idx >= 0) {
      if (!replace) return
      this.alerts.splice(idx, 1)
    }
    this.alerts.unshift({ at, kind, text, root: g.key })
    this.alerts.length = Math.min(this.alerts.length, 60)
    this.dirty()
  }
  tool(id, name, args) {
    if (!id || !name) return
    const at = this.now(),
      prev = this.chains.get(id),
      key = hash(name + '\0' + JSON.stringify(args)),
      n = prev?.key === key && at - prev.at < 90000 ? prev.n + 1 : 1
    this.chains.set(id, { key, n, at })
    if (n >= 3)
      this.warn(
        this.group(id),
        'repeat',
        `工具 ${String(name).slice(0, 56)} 已连续 ${n} 次使用相同参数，建议检查是否在重复执行。`,
        true,
      )
  }
  record(g, opt, child, usage, at, failed) {
    const now = this.now(),
      cfg = this.cfg
    if (failed) {
      g.errors = g.errors.filter((t) => now - t < 60000)
      g.errors.push(now)
      if (g.errors.length >= 3)
        this.warn(g, 'errors', '近 60 秒内出现至少 3 次请求错误，请检查模型状态或重试设置。')
    }
    if (!usage) {
      const daily = (this.days[day(at)] ??= blank())
      for (const t of [daily, g.t]) t.missing = (t.missing || 0) + 1
      g.t.at = now
      this.saved[g.key] = g.t
      this.trim(now)
      this.dirty()
      if (child && !opt.purpose && cfg.adaptive) {
        g.sample = null
        g.q.set(1)
      }
      return
    }
    const high = peak(at, cfg),
      m = measure(usage, opt.model, high, this.rateFor(opt.model, opt.provider, high)),
      model = String(opt.model).slice(0, 90),
      provider = String(opt.provider || '').slice(0, 64),
      date = day(at)
    add((this.days[date] ??= blank()), m, opt.purpose)
    add(g.t, m, opt.purpose)
    g.t.at = now
    this.saved[g.key] = g.t
    if (!child && !opt.purpose)
      g.last = g.t.last = { model, provider, input: m.input, ratio: m.ratio }
    if (child && !opt.purpose) {
      g.sample = failed ? null : m.ratio
      if (cfg.adaptive) g.q.set(!failed && m.ratio !== null && m.ratio * 100 >= cfg.hit ? cfg.parallel : 1)
      if (m.input >= cfg.context && m.ratio * 100 < cfg.hit)
        this.warn(
          g,
          'cold',
          `子请求缓存命中率 ${Math.round(m.ratio * 100)}%，本次有 ${num(m.miss)} 个输入 Token 未命中。${cfg.adaptive ? '后续子请求按单路放行。' : ''}`,
        )
    }
    g.burst = g.burst.filter((e) => now - e.at < 60000)
    g.burst.push({ at: now, n: m.miss + m.write })
    const sum = g.burst.reduce((n, e) => n + e.n, 0)
    if (sum >= cfg.spike)
      this.warn(g, 'spike', `近 60 秒未命中及写入合计 ${num(sum)} Token，请检查上下文和并发数。`, true)
    if (cfg.budget && g.t.cost >= cfg.budget * 0.8)
      this.warn(
        g,
        'budget',
        `会话估算已达预算的 ${Math.floor((g.t.cost * 100) / cfg.budget)}%。${cfg.block && g.t.cost >= cfg.budget ? '后续请求将被拦截。' : '请留意接下来的消耗。'}`,
        true,
      )
    this.recent.unshift({
      at,
      root: g.key,
      model,
      provider,
      child,
      high,
      aux: !!opt.purpose,
      title: opt.purpose === 'session-title',
      ...m,
    })
    this.recent.length = Math.min(120, this.recent.length)
    this.trim(now)
    this.dirty()
  }
  trim(now) {
    for (const d of Object.keys(this.days)) if (d < day(now - 29 * 86400000)) delete this.days[d]
    if (Object.keys(this.saved).length > 1000) {
      const old =
        Object.keys(this.saved)
          .sort((a, b) => this.saved[a].at - this.saved[b].at)
          .find((k) => !this.roots.has(k)) ??
        Object.keys(this.saved).sort((a, b) => this.saved[a].at - this.saved[b].at)[0]
      if (old) delete this.saved[old]
    }
  }
  async *stream(opt, next) {
    if (this.closed) {
      yield* next()
      return
    }
    const { sessionId: id, signal } = opt,
      child = this.children.has(id),
      g = this.group(id || 'unassigned')
    const release = child && this.cfg.adaptive ? await g.q.enter(signal) : () => {}
    if (!release || signal?.aborted) {
      release?.()
      if (this.closed && !signal?.aborted) {
        yield* next()
        return
      }
      yield stop('ABORTED', '已取消排队请求')
      return
    }
    let usage,
      failed = false,
      started = false,
      at = this.now()
    try {
      const c = this.cfg
      if (id && c.block && c.budget > 0 && g.t.cost >= c.budget) {
        this.warn(g, 'blocked', '已拦截新请求。请在智能成本管家中调高预算或关闭拦截。')
        yield stop('PILOT_BUDGET', 'DSH Pilot 已达到会话预算，请在设置中调高预算或关闭拦截。')
        return
      }
      g.inFlight++
      if (child) g.activeChildren++
      started = true
      for await (const part of next()) {
        if (part.type === 'usage') usage = part.usage
        if (part.type === 'finish') failed = part.reason?.kind === 'error'
        yield part
      }
    } catch (e) {
      failed = true
      throw e
    } finally {
      try {
        if (started && !this.closed) {
          g.inFlight--
          if (child) g.activeChildren--
          this.record(g, opt, child, usage, at, failed)
        }
      } catch {
        this.fault = '一条用量记录无法处理，请检查适配器。'
      } finally {
        release()
      }
    }
  }
  configure(raw) {
    this.cfg = settings(raw)
    this.multipliers = multiplierMap(this.cfg.multipliers)
    for (const g of this.roots.values())
      g.q.set(!this.cfg.adaptive ? Infinity : g.sample * 100 >= this.cfg.hit ? this.cfg.parallel : 1)
    this.flush()
  }
  snapshot(id) {
    const now = this.now(),
      k = this.children.get(id)?.root ?? hash(id || ''),
      g = id ? this.roots.get(k) : null
    const matches = (r) => !id || r.root === k
    const groups = id ? (g ? [g] : []) : [...this.roots.values()]
    const total = (fn) => groups.reduce((n, r) => n + fn(r), 0)
    const last = (g?.t ?? this.saved[k])?.last
    return {
      reference: this.rateFor(last?.model, last?.provider, peak(now, this.cfg)),
      cfg: this.cfg,
      day: day(now),
      today: this.days[day(now)] ?? blank(),
      session: id ? (g?.t ?? this.saved[k] ?? blank()) : null,
      high: peak(now, this.cfg),
      active: total((r) => r.activeChildren),
      queued: total((r) => r.q.waiting.length),
      kids: total((r) => r.kids.size),
      limit: g?.kids.size && this.cfg.adaptive ? g.q.limit : null,
      recent: this.recent.filter(matches).slice(0, 15),
      alerts: this.alerts.filter(matches).slice(0, 8),
      fault: this.fault,
      pricing: {
        source: PRICE_SOURCE,
        fetchedAt: this.priceBook.fetchedAt,
        checkedAt: this.priceCheckedAt,
        refreshing: this.priceRefreshing,
        error: this.priceError,
        models: Object.keys(this.priceBook.models),
      },
      now,
    }
  }
  sweep() {
    const before = this.now() - 1800000
    for (const [k, g] of this.roots)
      if (g.at < before && !g.inFlight && !g.kids.size && !g.q.active && !g.q.waiting.length)
        this.roots.delete(k)
    for (const [k, v] of this.chains) if (v.at < before) this.chains.delete(k)
  }
  dispose() {
    this.closed = true
    this.priceAbort?.abort()
    for (const g of this.roots.values()) g.q.close()
    this.flush()
  }
}
export function apply(ctx, _config, options = {}) {
  const profile = ctx.get('profileContext')
  const home = profile?.home || process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  const pilot = new Pilot(
    join(home, 'plugins-data', 'dsh-pilot', (profile?.name || 'desktop').replace(/[^a-zA-Z0-9_-]/g, '_')),
    Date.now,
    options,
  )
  ctx.effect(() => {
    const timer = setInterval(() => pilot.sweep(), 300000).unref()
    const priceTimer = setInterval(() => void pilot.refreshPrices(), PRICE_REFRESH_MS).unref()
    if (options.autoRefresh !== false) void pilot.refreshPrices()
    return () => {
      clearInterval(timer)
      clearInterval(priceTimer)
      pilot.dispose()
    }
  }, 'dsh-pilot lifecycle')
  ctx.on('subagent/start', (info) => pilot.start(info), { global: true })
  ctx.on('subagent/end', (info) => pilot.end(info), { global: true })
  ctx.on(
    'tools/post-execute',
    (exec, result, next) => {
      try {
        if (!exec.parent) pilot.tool(exec.agent?.session?.id, exec.name, exec.arguments)
      } catch {}
      return next()
    },
    { global: true },
  )
  // A local budget decision is terminal even for a provider configured to retry forever.
  ctx.on(
    'agent/request-error',
    (event, next) => (event.failure?.code === 'PILOT_BUDGET' ? Promise.resolve() : next()),
    { global: true, prepend: true },
  )
  ctx.on('llm/stream', (options, next) => pilot.stream(options, next), { global: true })
  ctx.connection.fetch.register({
    path: '/api/dsh-pilot',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const id = new URL(request.url).searchParams.get('session')?.slice(0, 256)
      try {
        if (request.method === 'POST') {
          if (!request.headers.get('content-type')?.startsWith('application/json'))
            return new Response(null, { status: 415 })
          if (new URL(request.url).searchParams.get('refresh') === '1') {
            await request.arrayBuffer()
            await pilot.refreshPrices()
            return Response.json(pilot.snapshot(id), { headers: { 'cache-control': 'no-store' } })
          }
          const raw = await request.text()
          if (raw.length > 4096) return new Response(null, { status: 413 })
          pilot.configure(JSON.parse(raw))
        }
        return Response.json(pilot.snapshot(id), { headers: { 'cache-control': 'no-store' } })
      } catch (e) {
        return Response.json(
          { error: e instanceof SyntaxError ? '配置格式错误' : e.message },
          { status: 400 },
        )
      }
    },
  })
}
