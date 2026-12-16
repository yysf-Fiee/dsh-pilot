import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Pilot } from '../index.js'
import {
  measure,
  peak,
  defaults,
  settings,
  Queue,
  PRICE_SOURCE,
  parsePriceMarkdown,
  validPriceBook,
  canonicalPriceModel,
  price,
  multiplierMap,
} from '../core.js'
const fixed = () => Date.parse('2026-12-16T02:00:00Z')
const lab = () => new Pilot(null, fixed)
const child = (p, id, parentSessionId = 'root') => p.start({ id, runId: id, local: true, parentSessionId })
const opts = (id) => ({ sessionId: id, model: 'deepseek-flash' })
const usage = { inputTokens: 10000, cacheReadTokens: 90000, outputTokens: 1000, reasoningTokens: 400 }
const events = [
  { type: 'usage', usage },
  { type: 'finish', reason: { kind: 'stop' } },
]
const priceMarkdown = [
  '| 模型 | 模型 | 模型 | deepseek-flash(1) | deepseek-v4-pro |',
  '| --- | --- | --- | --- | --- |',
  '| 价格(2) | 百万tokens输入 / （缓存命中） | 空闲时段 | 0.02元 | 0.15元 |',
  '| 价格(2) | 百万tokens输入 / （缓存命中） | 高峰时段 | 0.04元 | 0.30元 |',
  '| 价格(2) | 百万tokens输入 / （缓存未命中） | 空闲时段 | 1元 | 4.5元 |',
  '| 价格(2) | 百万tokens输入 / （缓存未命中） | 高峰时段 | 2元 | 9.0元 |',
  '| 价格(2) | 百万tokens输出 | 空闲时段 | 4元 | 13.5元 |',
  '| 价格(2) | 百万tokens输出 | 高峰时段 | 8元 | 27.0元 |',
].join('\n')
async function call(p, id = 'root', stream = () => events, signal) {
  return Array.fromAsync(p.stream({ ...opts(id), signal }, stream))
}
const wait = () => new Promise((r) => setImmediate(r))
test('北京时间峰谷边界、周末、额外休假日', () => {
  const at = (d, h) => peak(Date.parse(`2026-12-${d}T${h}:00+08:00`), defaults)
  assert.deepEqual(
    ['08:59', '09:00', '12:00', '14:00', '18:00'].map((h) => at('16', h)),
    [false, true, false, true, false],
  )
  assert.equal(at('19', '09:30'), false)
  assert.equal(peak(fixed(), { ...defaults, holidays: '2026-12-16' }), false)
})
test('命中与未命中分开计费，思考用量不重复累计', () => {
  assert.ok(Math.abs(measure(usage, 'deepseek-flash', true).cost - 0.0316) < 1e-8)
  assert.ok(Math.abs(measure(usage, 'deepseek-v4-pro', false).cost - 0.072) < 1e-8)
  assert.equal(measure(usage, 'deepseek-v4-flash', false).ratio, 0.9)
  assert.equal(measure(usage, 'unlisted', false).cost, null)
  assert.equal(measure({ ...usage, cacheWriteTokens: 1 }, 'deepseek-flash', true).cost, null)
})
test('零预算关闭拦截，未设置预算默认只观测', async () => {
  const p = lab()
  assert.deepEqual(await call(p), events)
  assert.equal(p.snapshot('root').session.calls, 1)
  p.dispose()
})
test('设置校验拒绝非法数字、额外属性和不存在的日期', () => {
  for (const cfg of [
    { hit: 101 },
    { parallel: 1.2 },
    { budget: -1 },
    { block: 1 },
    { abc: 'x' },
    { holidays: '2026-02-31' },
  ])
    assert.throws(() => settings(cfg))
})
test('长上下文并行提醒、嵌套子请求归入主会话，独立会话分开统计', async () => {
  const p = lab()
  await call(p)
  child(p, 'a')
  child(p, 'b', 'a')
  await call(p, 'b')
  await call(p, 'else')
  assert.equal(p.snapshot('root').session.calls, 2)
  assert.equal(p.snapshot('else').session.calls, 1)
  assert.equal(p.snapshot('a').kids, 2)
  assert.equal(p.snapshot('root').alerts[0].kind, 'parallel')
  p.end({ id: 'b', runId: 'wrong' })
  assert.equal(p.snapshot('root').kids, 2)
  p.end({ id: 'b', runId: 'b' })
  assert.equal(p.snapshot('root').kids, 1)
  p.dispose()
})
for (const hot of [true, false])
  test(hot ? '先单路采样，再放宽至三路' : '缓存命中低时维持单路', async () => {
    const p = lab(),
      ids = ['a', 'b', 'c', 'd']
    ids.forEach((id) => child(p, id))
    const releases = []
    let active = 0,
      top = 0
    const promises = ids.map((id) =>
      call(p, id, async function* () {
        top = Math.max(++active, top)
        await new Promise((r) => releases.push(r))
        active--
        yield { type: 'usage', usage: hot ? usage : { inputTokens: 120000, outputTokens: 3 } }
        yield events[1]
      }),
    )
    await wait()
    assert.equal(active, 1)
    assert.equal(p.snapshot('root').queued, 3)
    releases.shift()()
    await wait()
    assert.equal(active, hot ? 3 : 1)
    while (releases.length) {
      releases.shift()()
      await wait()
    }
    await Promise.all(promises)
    assert.equal(top, hot ? 3 : 1)
    assert.equal(p.snapshot('root').active, 0)
    if (!hot) assert(p.alerts.some((a) => a.kind === 'cold'))
    p.dispose()
  })
test('达到预算后重新检查排队项，不发起下一个请求，主会话可恢复', async () => {
  const p = lab()
  p.configure({ budget: 0.01, block: true })
  child(p, 'a')
  child(p, 'b')
  let sent = 0
  const query = () => {
    sent++
    return events
  }
  const [, b] = await Promise.all([call(p, 'a', query), call(p, 'b', query)])
  assert.equal(sent, 1)
  assert.equal(b[0].reason.failure.code, 'PILOT_BUDGET')
  assert.equal((await call(p))[0].reason.kind, 'error')
  p.configure({ budget: 1, block: true })
  assert.deepEqual(await call(p), events)
  p.dispose()
})
test('排队中取消释放等待项，工具错误不会锁死并发', async () => {
  const p = lab()
  child(p, 'a')
  const q = p.group('a').q,
    unlock = await q.enter()
  const c = new AbortController(),
    pending = call(p, 'a', () => events, c.signal)
  c.abort()
  assert.equal((await pending)[0].reason.kind, 'aborted')
  assert.equal(q.waiting.length, 0)
  unlock()
  await assert.rejects(
    call(p, 'a', () => {
      throw Error('test')
    }),
  )
  assert.equal(q.active, 0)
  p.dispose()
})
test('重复调用、短时消耗、连续请求错误均提醒', async () => {
  const p = lab()
  p.configure({ spike: 1000 })
  for (let i = 0; i < 3; i++) {
    p.tool('root', 'read', { x: 1 })
    await call(p, 'root', () => [events[0], { type: 'finish', reason: { kind: 'error' } }])
  }
  assert.deepEqual(p.alerts.map((x) => x.kind).sort(), ['errors', 'repeat', 'spike'])
  p.dispose()
})
test('关闭队列放行等待者且不占用新配额', async () => {
  const q = new Queue(),
    release = await q.enter(),
    w = q.enter()
  q.close()
  assert.equal(await w, null)
  release()
  release()
  assert.equal(q.active, 0)
})
test('本地重启恢复设置与累计值，不保存原始会话 ID、工具参数或消息', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'pilot-tests-')),
    p = new Pilot(folder, fixed)
  p.configure({ budget: 2.5 })
  p.tool('private_session', 'read', { text: 'user_secret' })
  await call(p, 'private_session')
  p.dispose()
  const restored = new Pilot(folder, fixed)
  assert.equal(restored.cfg.budget, 2.5)
  assert.equal(restored.snapshot('private_session').session.calls, 1)
  assert.doesNotMatch(readFileSync(restored.file, 'utf8'), /private_session|user_secret/)
  restored.dispose()
})

test('多次 usage 取最后快照，标题归入辅助请求且不覆盖主会话估算', async () => {
  const p = lab()
  await call(p, 'root', () => [{ type: 'usage', usage: { inputTokens: 42, outputTokens: 1 } }, ...events])
  await Array.fromAsync(
    p.stream({ ...opts('root'), purpose: 'session-title' }, () => [
      { type: 'usage', usage: { inputTokens: 40, outputTokens: 7 } },
      events[1],
    ]),
  )
  const d = p.snapshot('root')
  assert.equal(d.session.last.input, 100000)
  assert.equal(d.session.aux, 1)
  assert.equal(d.session.miss, 10040)
  assert.equal(d.session.auxTokens, 47)
  assert.equal(d.recent[0].title, true)
  p.dispose()
})
test('缺失用量单独提示，字段残缺和第三方模型不计价', async () => {
  const p = lab()
  await call(p, 'root', () => [events[1]])
  await Array.fromAsync(p.stream({ ...opts('root'), model: 'another-model' }, () => events))
  assert.equal(p.snapshot('root').session.missing, 1)
  assert.equal(p.snapshot().today.unknown, 1)
  assert.equal(measure({ inputTokens: 100 }, 'deepseek-flash', false).cost, null)
  p.dispose()
})
test('关闭智能并发放行等待项，辅助请求不改变命中率采样', async () => {
  const p = lab()
  child(p, 'a')
  child(p, 'b')
  await Array.fromAsync(p.stream({ ...opts('a'), purpose: 'session-title' }, () => events))
  assert.equal(p.snapshot('root').limit, 1)
  const release = await p.group('a').q.enter()
  const request = call(p, 'b')
  assert.equal(p.snapshot('root').queued, 1)
  p.configure({ adaptive: false })
  assert.deepEqual(await request, events)
  release()
  p.dispose()
})
test('损坏的记录不会覆盖原文件或恢复部分预算配置', async () => {
  const { writeFileSync } = await import('node:fs')
  const folder = mkdtempSync(join(tmpdir(), 'pilot-corrupt-')),
    file = join(folder, 'pilot-v1.json'),
    raw = JSON.stringify({ cfg: { budget: 1, block: true }, days: {}, saved: {}, recent: [null], alerts: [] })
  writeFileSync(file, raw)
  const p = new Pilot(folder, fixed)
  assert.ok(p.fault)
  assert.equal(p.cfg.block, false)
  await call(p)
  p.dispose()
  assert.equal(readFileSync(file, 'utf8'), raw)
})
test('解析官方中文价目表并识别 DeepSeek Flash / Pro 别名', () => {
  const book = parsePriceMarkdown(priceMarkdown)
  assert.ok(validPriceBook({ ...book, fetchedAt: fixed() }))
  assert.deepEqual(book.models['deepseek-flash'], {
    off: { read: 0.02, miss: 1, out: 4 },
    peak: { read: 0.04, miss: 2, out: 8 },
  })
  assert.deepEqual(book.models['deepseek-v4-pro'].peak, { read: 0.3, miss: 9, out: 27 })
  assert.equal(canonicalPriceModel('deepseek-v4.1-flash-1214', book), 'deepseek-flash')
  assert.equal(canonicalPriceModel('DeepSeek-V4-Pro-0813', book), 'deepseek-v4-pro')
  assert.equal(canonicalPriceModel('deepseek-v4-flash-vision-exp', book), 'deepseek-flash')
  assert.equal(canonicalPriceModel('qwen-max', book), null)
  assert.equal(canonicalPriceModel('deepseek-flash-pro', book), null)
  assert.throws(() => parsePriceMarkdown('not a price table'))
  assert.throws(() => parsePriceMarkdown(priceMarkdown.replace('0.02元', '$0.02')))
})
test('渠道倍率校验、计价与官方别名映射', () => {
  assert.equal(settings({ multipliers: ' qwenbailian=0.8 ' }).multipliers, 'qwenbailian=0.8')
  assert.equal(multiplierMap('qwenbailian=0.8, official=1').get('qwenbailian'), 0.8)
  assert.throws(() => settings({ multipliers: 'qwenbailian:0.8' }))
  assert.throws(() => settings({ multipliers: 'qwenbailian=-1' }))
  assert.throws(() => settings({ multipliers: 'qwenbailian=1001' }))
  const rates = price('deepseek-v4.1-flash-1214', false, parsePriceMarkdown(priceMarkdown), 0.8)
  assert.ok(Math.abs(rates[0] - 0.0000008) < 1e-12)
  assert.ok(Math.abs(rates[1] - 0.000000016) < 1e-12)
  assert.ok(Math.abs(measure(usage, 'deepseek-v4.1-flash-1214', false, rates).cost - 0.01264) < 1e-9)
})
test('自动联网更新价目、按渠道倍率计费并持久化缓存', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'pilot-price-'))
  let fetchCalls = 0
  const fetchPrices = async (url, init) => {
    fetchCalls++
    assert.equal(url, PRICE_SOURCE)
    assert.ok(init.signal)
    return new Response(priceMarkdown, { status: 200, headers: { 'content-type': 'text/markdown' } })
  }
  const p = new Pilot(folder, fixed, { fetch: fetchPrices })
  assert.equal(p.snapshot().pricing.fetchedAt, 0)
  assert.equal(await p.refreshPrices(), true)
  assert.equal(fetchCalls, 1)
  assert.equal(p.snapshot().pricing.fetchedAt, fixed())
  assert.equal(p.snapshot().pricing.error, '')
  assert.ok(p.snapshot().pricing.models.includes('deepseek-flash'))
  assert.ok(existsSync(join(folder, 'prices-v1.json')))
  p.configure({ multipliers: 'qwenbailian=0.8', period: 'off' })
  await Array.fromAsync(
    p.stream({ sessionId: 'root', provider: 'qwenbailian', model: 'deepseek-v4.1-flash-1214' }, () => events),
  )
  const d = p.snapshot('root')
  assert.ok(Math.abs(d.session.cost - 0.01264) < 1e-9)
  assert.equal(d.session.unknown, 0)
  assert.equal(d.recent[0].provider, 'qwenbailian')
  assert.ok(Math.abs(d.reference[0] - 0.8e-6) < 1e-12)
  p.dispose()
  const restored = new Pilot(folder, fixed)
  assert.equal(restored.snapshot().pricing.fetchedAt, fixed())
  assert.equal(restored.multipliers.get('qwenbailian'), 0.8)
  restored.dispose()
})
test('价目更新失败继续使用上次成功价目并记录错误', async () => {
  let offline = false
  const p = new Pilot(null, fixed, {
    fetch: async () => {
      if (offline) throw Error('offline')
      return new Response(priceMarkdown, { status: 200 })
    },
  })
  assert.equal(await p.refreshPrices(), true)
  const before = p.snapshot().pricing.fetchedAt
  offline = true
  assert.equal(await p.refreshPrices(), false)
  const pricing = p.snapshot().pricing
  assert.equal(pricing.fetchedAt, before)
  assert.equal(pricing.refreshing, false)
  assert.match(pricing.error, /offline/)
  assert.match(pricing.error, /上次成功的价目/)
  p.dispose()
})
test('设置接口校验类型、大小和数值，预算错误终止重试，其他错误继续传递', async () => {
  const { apply } = await import('../index.js')
  const home = mkdtempSync(join(tmpdir(), 'pilot-route-'))
  let handler, close
  const hooks = {}
  let fetchCalls = 0
  apply({
    get: () => ({ home, name: 'lab' }),
    effect: (f) => {
      close = f()
    },
    on: (name, f) => {
      hooks[name] = f
    },
    connection: {
      fetch: {
        register: (r) => {
          handler = r.fetch
        },
      },
    },
  }, undefined, {
    autoRefresh: false,
    fetch: async (url) => {
      fetchCalls++
      assert.equal(url, PRICE_SOURCE)
      return new Response(priceMarkdown, { status: 200 })
    },
  })
  const post = (body, content = 'application/json') =>
    handler(
      new Request('http://localhost/api/dsh-pilot', {
        method: 'POST',
        body,
        headers: { 'content-type': content },
      }),
    )
  assert.equal((await post('{}', 'text/plain')).status, 415)
  assert.equal((await post(' '.repeat(4500))).status, 413)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post('{"parallel":0}')).status, 400)
  const resp = await post('{"budget":1.2}')
  assert.equal((await resp.json()).cfg.budget, 1.2)
  const refreshed = await handler(
    new Request('http://localhost/api/dsh-pilot?refresh=1', {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json' },
    }),
  )
  assert.equal(refreshed.status, 200)
  const live = await refreshed.json()
  assert.ok(live.pricing.fetchedAt > 0)
  assert.equal(live.pricing.error, '')
  assert.equal(fetchCalls, 1)
  let passed = 0
  for (const code of ['PILOT_BUDGET', 'OTHER'])
    await hooks['agent/request-error']({ failure: { code } }, () => passed++)
  assert.equal(passed, 1)
  close()
})
test('启用插件时自动联网刷新价目', async () => {
  const { apply } = await import('../index.js')
  const home = mkdtempSync(join(tmpdir(), 'pilot-auto-price-'))
  let handler, close, fetchCalls = 0
  apply(
    {
      get: () => ({ home, name: 'lab' }),
      effect: (f) => {
        close = f()
      },
      on: () => {},
      connection: { fetch: { register: (r) => { handler = r.fetch } } },
    },
    undefined,
    {
      fetch: async (url) => {
        assert.equal(url, PRICE_SOURCE)
        fetchCalls++
        return new Response(priceMarkdown, { status: 200 })
      },
    },
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(fetchCalls, 1)
  const d = await (await handler(new Request('http://localhost/api/dsh-pilot'))).json()
  assert.ok(d.pricing.fetchedAt > 0)
  assert.equal(d.pricing.error, '')
  close()
})
