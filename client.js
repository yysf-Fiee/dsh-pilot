;(() => {
  const css = `
  .dp0{display:flex;flex-direction:column;min-width:0;gap:22px;padding:8px 0 16px;font-size:14px;line-height:1.55;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .dp0 h2{margin:0;font-size:18px;font-weight:500;line-height:28px}.dp0 h3{margin:0;font-size:13px;font-weight:500;line-height:22px}
  .dp0 small,.dpdim{display:block;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:19px;font-weight:400}.dp0 small{margin-top:3px}
  .dphead,.dprow,.dpactions,.dpname{display:flex;align-items:center;gap:10px}.dphead,.dprow{justify-content:space-between}.dphead{flex-wrap:wrap}.dpactions{flex-wrap:wrap;justify-content:flex-end}.dpname{gap:6px;min-width:0}
  .dpbox{padding:0 16px;margin-top:9px;background:var(--dsw-alias-settings-card-fill);border:.5px solid var(--dsw-alias-settings-card-stroke);border-radius:var(--dsw-radius-xl);min-width:0}
  .dprow{padding:14px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}.dprow:last-child{border:none}.dprow>div:first-child{min-width:0}.dprow>span{flex-shrink:0}.dp0 .dpinput{width:112px}.dp0 .dpinput input{text-align:right;font-variant-numeric:tabular-nums}.dp0 .dpwide{width:min(430px,100%)}.dp0 .dpwide input{width:100%}
  .dp0 .dpcontrol{box-sizing:border-box;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background-color:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1));box-shadow:none;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
  .dp0 .dpcontrol:focus-within{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}
  .dp0 .dpselector{display:inline-flex;align-items:center;gap:12px;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1));font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);cursor:pointer;white-space:nowrap}
  .dp0 .dpchevron{flex:none}
  .dp0 .dpcontrol:has(input:disabled),.dp0 .dpselector:disabled{opacity:.4;cursor:not-allowed}
  @media(hover:hover){.dp0 .dpcontrol:not(:disabled):not(:has(input:disabled)):hover{background-color:var(--dsw-alias-interactive-bg-hover)}.dp0 .dpcontrol:not(:disabled):not(:has(input:disabled)):active{background-color:var(--dsw-alias-interactive-bg-active)}}
  @media(hover:hover){.dp0 .dpselector:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
  .dpmetrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:16px 0 12px}.dpvalue{font-size:clamp(16px,2.1vw,22px);font-weight:550;letter-spacing:-.4px;margin-top:4px;line-height:1.3}
  .dpbar{height:6px;display:flex;overflow:hidden;border-radius:20px;gap:2px;background:var(--dsw-alias-interactive-bg-hover)}.dpbar i{display:block;border-radius:20px}.dplegend{display:flex;gap:12px;flex-wrap:wrap;padding:10px 0 14px;color:var(--dsw-alias-label-secondary);font-size:12px}.dplegend i{width:7px;height:7px;border-radius:50%;display:inline-block;margin-right:5px}
  .dp0 .dpwarn,.dppill.dpwarn{color:var(--dsw-alias-state-warn-label)}.dp0 .dperr{color:var(--dsw-alias-state-error-primary)}.dpalert{font-size:13px;line-height:20px;align-items:flex-start;justify-content:flex-start;gap:8px;padding:11px 0}.dpalert svg{flex-shrink:0;margin-top:2px}.dpalert time{font-size:12px;color:var(--dsw-alias-label-tertiary);margin-left:auto;white-space:nowrap}
  .dp0 details>summary{cursor:pointer;font-size:13px;font-weight:500}.dp0 details[open]>summary{margin-bottom:10px}
  .dpsticky{position:sticky;bottom:0;padding:12px 0;z-index:1;background:var(--dsw-alias-settings-card-fill);border-top:.5px solid var(--dsw-alias-border-l2)}.dp0 .dpdates{width:100%;margin:10px 0 16px;box-sizing:border-box}.dppill{display:inline-flex;align-items:center;gap:5px;line-height:20px;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;font-size:12px;padding:1px 8px;background:transparent;cursor:pointer;border:none;border-radius:var(--dsw-radius-sm)}.dppill:hover{background:var(--dsw-alias-interactive-bg-hover)}
  .dppanel{position:fixed;z-index:1100;box-sizing:border-box;width:min(420px,calc(100vw - 24px));min-width:0;max-width:min(440px,calc(100vw - 24px));padding:16px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:default;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));overflow-x:hidden;overflow-y:auto;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;position-try-fallbacks:--dsh-pilot-cost-window,--dsh-pilot-cost-opposite,--dsh-pilot-cost-wide-opposite,--dsh-pilot-cost-tall,--dsh-pilot-cost-viewport;align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0}
  .dppanel .dp0{width:100%;gap:16px;padding:0;font-size:13px;line-height:1.5}
  .dppanel .dpbox{margin-top:5px}.dppanel .dpmetrics{padding:12px 0 10px}.dppanel .dpvalue{font-size:20px}
  .dptitle{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;font-weight:500}
  .dptitleLabel{display:inline-flex;align-items:center;gap:6px;min-width:0}.dptitleValue{font-variant-numeric:tabular-nums;white-space:nowrap}.dptitleRule{margin-bottom:10px;border-top:.5px solid var(--dsw-alias-border-l2)}
  @position-try --dsh-pilot-cost-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end}
  @position-try --dsh-pilot-cost-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start}
  @position-try --dsh-pilot-cost-wide-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;left:12px;right:12px;align-self:start;justify-self:safe end}
  @position-try --dsh-pilot-cost-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start}
  @position-try --dsh-pilot-cost-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top,12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end}
  .dp0 .dpmini{font-size:12px;margin:12px 0}.dp0 .dpok{color:var(--dsw-alias-state-success-primary)}
  @media(max-width:540px){.dp0 .dpbox{padding:0 11px}.dp0 .dpmetrics{grid-template-columns:repeat(2,minmax(0,1fr))}.dprow{flex-wrap:wrap}.dp0 .dpalert{flex-wrap:nowrap}.dp0 .dpalert time{display:none}.dp0 .dpinput{width:96px}.dp0 .dpname{flex-wrap:wrap}}
  `
  // DSH 0.3.0-rc.2 browser module. React and all interactive atoms come from the host.
  window.__ModuleLoader__.load({
    id: 'dsh-pilot',
    factory: (require) => {
      const { createElement: h, useState, useEffect, useId, useRef } = require('react')
      const { createPortal } = require('react-dom')
      const {
        Switch,
        Button,
        Input,
        Menu,
        useDismissOnOutsidePointer,
        IconChevronDownOutlineRegular: ChevronDown,
        IconGaugeOutlineRegular: Gauge,
        IconWarningOutlineRegular: Warning,
      } = require('@deepseek-ai/dsh-client-ui-primitives/client')
      const cls = (name, ...content) => h('div', { className: name }, ...content)
      const n = (x) => x.toLocaleString('zh-CN'),
        pct = (x) => (x == null ? '—' : (100 * x).toFixed(1) + '%')
      const money = (x) =>
        x === null ? '未定价' : x > 0 && x < 0.0001 ? '<¥0.0001' : '¥' + x.toFixed(x < 1 ? 4 : 2)
      const clock = (t) => new Date(t + 28800000).toISOString().slice(11, 16)
      const stamp = (t) => new Date(t + 28800000).toISOString().slice(0, 16).replace('T', ' ')
      const periodOptions = [
        { id: 'auto', label: '自动' },
        { id: 'peak', label: '固定高峰' },
        { id: 'off', label: '固定空闲' },
      ]
      const cost = (t) =>
        !t.calls ? '—' : t.unknown === t.calls ? '未定价' : money(t.cost) + (t.unknown ? ' +' : '')
      const endpoint = (id, refresh) => {
        const q = []
        if (id) q.push('session=' + encodeURIComponent(id))
        if (refresh) q.push('refresh=1')
        return 'api/dsh-pilot' + (q.length ? '?' + q.join('&') : '')
      }
      function usePilot(id) {
        const [data, set] = useState(null),
          [error, fail] = useState(''),
          seq = useRef(0),
          pending = useRef(false)
        async function read(cfg, refresh = false) {
          const token = ++seq.current
          pending.current = true
          try {
            const r = await fetch(endpoint(id, refresh), {
              cache: 'no-store',
              signal: AbortSignal.timeout(9000),
              ...(cfg || refresh
                ? {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify(cfg || {}),
                  }
                : {}),
            })
            if (!r.ok)
              throw Error(r.status === 400 ? (await r.json()).error : `无法读取成本记录（${r.status}）`)
            const d = await r.json()
            if (token === seq.current) {
              set({ id, d })
              fail('')
            }
            return d
          } catch (e) {
            if (token === seq.current) fail(e.message)
            return null
          } finally {
            if (token === seq.current) pending.current = false
          }
        }
        useEffect(() => {
          read()
          const t = setInterval(() => {
            if (!document.hidden && !pending.current) read()
          }, 4500)
          return () => {
            clearInterval(t)
            seq.current++
          }
        }, [id])
        return [data?.id === id ? data.d : null, error, read]
      }
      function useCostDialog() {
        const [open, setOpen] = useState(false)
        const rootRef = useRef(null)
        const panelRef = useRef(null)
        const id = useId().replace(/[^\w-]/g, '')
        const anchorName = '--dsh-pilot-cost-' + id
        const panelId = 'dsh-pilot-cost-panel-' + id
        useDismissOnOutsidePointer(rootRef, open, setOpen, panelRef)
        useEffect(() => {
          if (!open) return
          const onKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false)
          }
          const onClick = (event) => {
            if (
              event.target instanceof Node &&
              rootRef.current?.contains(event.target) !== true &&
              panelRef.current?.contains(event.target) !== true
            )
              setOpen(false)
          }
          document.addEventListener('keydown', onKeyDown)
          document.addEventListener('click', onClick, true)
          return () => {
            document.removeEventListener('keydown', onKeyDown)
            document.removeEventListener('click', onClick, true)
          }
        }, [open, setOpen])
        return { open, setOpen, rootRef, panelRef, anchorName, panelId }
      }
      function group(title, extra, ...items) {
        return h('section', null, cls('dphead', h('h3', null, title), extra), cls('dpbox', ...items))
      }
      function row(title, hint, field) {
        return cls('dprow', h('div', null, title, hint && h('small', null, hint)), field)
      }
      function CostCoin({ size = 14, className }) {
        return h(
          'svg',
          {
            width: size,
            height: size,
            viewBox: '0 0 16 16',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.15,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            className,
            'aria-hidden': true,
            'data-icon': 'dsh-pilot-cost-coin',
          },
          h('circle', { cx: 8, cy: 8, r: 6.25 }),
          h('path', { d: 'M5.25 4.95 8 8.15l2.75-3.2M8 8.15v3.9M5.4 8.75h5.2M5.4 10.35h5.2' }),
        )
      }
      function PeriodSelect({ value, onChange, disabled }) {
        const [open, setOpen] = useState(false)
        const current = periodOptions.find((item) => item.id === value) || periodOptions[0]
        return h(Menu, {
          open,
          onClose: () => setOpen(false),
          items: periodOptions,
          selectedId: value,
          onSelect: (id) => {
            onChange(id)
            setOpen(false)
          },
          align: 'end',
          portal: true,
          anchor: h(
            'button',
            {
              type: 'button',
              className: 'dpselector',
              disabled,
              'aria-label': '计价时段，当前：' + current.label,
              'aria-haspopup': 'menu',
              'aria-expanded': open,
              onClick: () => setOpen((shown) => !shown),
            },
            current.label,
            h(ChevronDown, { className: 'dpchevron' }),
          ),
        })
      }
      function Report({ d }) {
        const t = d.session || d.today,
          input = t.read + t.miss + t.write,
          all = input + t.out,
          ratio = input ? t.read / input : null
        const parts = [
          ['缓存命中', t.read, 'business-primary'],
          [t.write ? '未命中及写入' : '未命中', t.miss + t.write, 'warn-primary'],
          ['输出', t.out, 'success-primary'],
        ]
        const metric = (label, value) => h('div', null, cls('dpdim', label), cls('dpvalue', value))
        return h(
          'section',
          null,
          cls(
            'dphead',
            h('h3', null, d.session ? '当前会话及子智能体' : '今日用量'),
            cls('dpdim', `${d.day} · 北京时间 · ${d.high ? '高峰价' : '空闲价'}`),
          ),
          cls(
            'dpbox',
            cls(
              'dpmetrics',
              metric('预估费用', cost(t)),
              metric('总 Token', n(all)),
              metric('缓存命中率', pct(ratio)),
            ),
            cls(
              'dpbar',
              ...parts.map(([key, v, color]) =>
                v ? h('i', { key, style: { flex: v, background: `var(--dsw-alias-state-${color})` } }) : null,
              ),
            ),
            cls(
              'dplegend',
              ...parts.map(([key, v, color]) =>
                h(
                  'span',
                  { key },
                  h('i', { style: { background: `var(--dsw-alias-state-${color})` } }),
                  key + ' ' + n(v),
                ),
              ),
            ),
            t.aux > 0 &&
              cls('dpmini dpdim', `含生成标题等辅助请求 ${t.aux} 次，共 ${n(t.auxTokens)} Token。`),
            t.unknown > 0 && cls('dpmini dpwarn', `${t.unknown} 次请求未计价，费用仅含已知部分。`),
            t.missing > 0 &&
              cls('dpmini dpwarn', `另有 ${n(t.missing)} 次请求未返回用量，已从费用和用量中排除。`),
            !t.calls &&
              !t.missing &&
              cls('dpmini dpdim', '已开始监听。收到模型返回的用量后，这里会显示统计。'),
            d.session &&
              d.cfg.budget > 0 &&
              cls('dpmini', `已使用会话预算的 ${pct(t.cost / d.cfg.budget)} · 上限 ¥${d.cfg.budget}`),
          ),
          h(
            'small',
            null,
            `${t.calls} 次用量记录 · ${d.kids} 个子智能体 · ${d.active} 路子请求执行中 · ${d.queued} 个排队${d.limit ? ' · 当前上限 ' + d.limit + ' 路' : ''}`,
          ),
        )
      }
      function Alerts({ d }) {
        const [expand, toggle] = useState(false)
        if (!d.alerts.length) return null
        return group(
          '成本提醒',
          d.alerts.length > 2
            ? h(
                Button,
                { size: 'sm', onClick: () => toggle(!expand) },
                expand ? '收起' : '查看全部 ' + d.alerts.length + ' 条',
              )
            : null,
          ...d.alerts
            .slice(0, expand ? 8 : 2)
            .map((a) =>
              h(
                'div',
                { className: 'dprow dpalert', key: a.at + a.root + a.kind },
                h(Warning, { className: 'dpwarn', size: 16 }),
                h('div', null, a.text),
                h(
                  'time',
                  { title: new Date(a.at).toLocaleString() },
                  d.now - a.at < 86400000
                    ? clock(a.at)
                    : new Date(a.at + 28800000).toISOString().slice(5, 10),
                ),
              ),
            ),
        )
      }
      function Estimate({ d }) {
        const [count, change] = useState(d.cfg.parallel),
          last = d.session?.last
        if (!last || !last.input) return null
        const rates = d.reference
        const input = last.input * count,
          estimate = rates ? money(input * rates[1]) + ' – ' + money(input * rates[0]) : '模型未定价'
        return group(
          '并行前估算',
          null,
          row(
            '计划启动的子智能体',
            `按主会话上次输入 ${n(last.input)} Token 和相同模型估算。`,
            h(Input, {
              type: 'number',
              min: 1,
              max: 32,
              className: 'dpinput dpcontrol',
              'aria-label': '计划启动的子智能体',
              value: count,
              onChange: (e) => change(Math.max(1, Math.min(32, Math.round(Number(e.target.value) || 1)))),
            }),
          ),
          row(estimate, `首轮合计 ${n(input)} 输入 Token，区间对应全部命中至全部未命中。未含输出。`),
        )
      }
      function History({ d }) {
        if (!d.recent.length) return null
        return h(
          'details',
          null,
          h('summary', null, '最近请求 · ' + d.recent.length),
          cls(
            'dpbox',
            ...d.recent.map((m, i) =>
              h(
                'div',
                { className: 'dprow', key: i },
                h(
                  'div',
                  null,
                  m.model,
                  h(
                    'small',
                    null,
                    `${m.provider ? m.provider + ' · ' : ''}${clock(m.at)} · ${m.title ? '会话标题' : m.aux ? '辅助请求' : m.child ? '子智能体' : '主会话'} · ${m.high ? '高峰' : '空闲'} · 输入 ${n(m.input)} · 输出 ${n(m.out)}`,
                  ),
                ),
                h(
                  'div',
                  { style: { textAlign: 'right' } },
                  money(m.cost),
                  h('small', null, '命中 ' + pct(m.ratio)),
                ),
              ),
            ),
          ),
        )
      }
      function Settings() {
        const [d, error, read] = usePilot(''),
          [edit, set] = useState(null),
          [saving, busy] = useState(false),
          [syncing, busySync] = useState(false),
          [note, message] = useState('')
        if (!d) return cls('dp0', error || '正在读取成本记录…')
        const c = edit || d.cfg
        const change = (k, v) => {
          set({ ...c, [k]: v, ...(k === 'budget' && !v ? { block: false } : {}) })
          message('')
        }
        const sw = (k, label) =>
          h(Switch, { checked: c[k], label, onChange: (v) => change(k, v), disabled: saving })
        const field = (k, label, min, max, step = 1) =>
          h(Input, {
            type: 'number',
            'aria-label': label,
            className: 'dpinput dpcontrol',
            min,
            max,
            step,
            required: true,
            value: c[k],
            disabled: saving,
            onChange: (e) => change(k, e.target.value === '' ? '' : Number(e.target.value)),
          })
        const save = async (e) => {
          e.preventDefault()
          if (!edit || saving) return
          busy(true)
          const result = await read(c)
          busy(false)
          if (result) {
            set(null)
            message(result.fault || '已保存')
          } else message('保存失败，请检查配置')
        }
        const refreshPrices = async () => {
          if (syncing || saving) return
          busySync(true)
          await read(null, true)
          busySync(false)
        }
        const p = d.pricing || {}
        return h(
          'form',
          { className: 'dp0', onSubmit: save },
          cls('dphead', h('h2', null, '智能成本管家'), cls('dpdim', 'DSH Pilot · 0.2.6')),
          (error || d.fault) && cls('dperr', error || d.fault),
          h(Report, { d }),
          h(Alerts, { d }),
          group(
            '实时价目',
            null,
            row(
              p.fetchedAt ? `官方价目更新于 ${stamp(p.fetchedAt)}` : '当前使用内置备用价目',
              p.error
                ? h('span', { className: 'dperr' }, p.error)
                : p.refreshing || syncing
                  ? '正在从 DeepSeek 官方文档检查最新价目…'
                  : '启动时和每小时自动检查。只影响之后的新请求，历史费用保留原始估算。',
              h(
                Button,
                {
                  size: 'sm',
                  type: 'button',
                  disabled: saving || syncing || p.refreshing,
                  onClick: refreshPrices,
                },
                syncing || p.refreshing ? '更新中…' : '立即检查',
              ),
            ),
          ),
          group(
            '子智能体调度',
            null,
            row('智能并发', '首个子请求先行。低于命中阈值时，后续请求逐个执行。', sw('adaptive', '智能并发')),
            c.adaptive &&
              row('并发上限', '每个主会话最多同时放行的子模型请求数。', field('parallel', '并发上限', 1, 16)),
            c.adaptive &&
              row('缓存命中阈值（%）', '达到阈值后允许并行。', field('hit', '缓存命中阈值', 1, 100)),
            row(
              '长上下文预警（Token）',
              '多个子智能体同时在场时，估算首轮输入风险。',
              field('context', '长上下文预警', 1000, 2000000),
            ),
          ),
          group(
            '预算与异常检测',
            null,
            row(
              '每个主会话的预算（元）',
              '包含子智能体，达到 80% 时提醒。填 0 关闭。',
              field('budget', '会话预算', 0, 1000000, 'any'),
            ),
            c.budget > 0 &&
              row(
                '预算用尽后拦截新请求',
                '会中断后续模型调用，已发出的请求仍可能超支。',
                sw('block', '预算用尽后拦截新请求'),
              ),
            row(
              '每分钟未命中预警（Token）',
              '另会提醒连续 3 次相同工具调用，或一分钟内 3 次请求错误。',
              field('spike', '每分钟未命中预警', 1000, 100000000),
            ),
          ),
          group(
            '估算方式',
            null,
            row(
              '计价时段',
              '按北京时间计算，周一至周五 9–12 时、14–18 时为高峰，额外空闲日期除外。',
              h(PeriodSelect, {
                value: c.period,
                disabled: saving,
                onChange: (value) => change('period', value),
              }),
            ),
            c.period === 'auto' &&
              h(
                'div',
                { style: { paddingTop: 14 } },
                '额外空闲日期',
                h('small', null, '法定节假日需手动填写。多个日期用逗号分隔，例如 2027-01-01。'),
                h(Input, {
                  className: 'dpdates dpcontrol',
                  'aria-label': '额外空闲日期',
                  placeholder: 'YYYY-MM-DD',
                  value: c.holidays,
                  onChange: (e) => change('holidays', e.target.value),
                }),
              ),
            row(
              '渠道倍率',
              '中转站按官方实时价估算时使用。格式：渠道=倍率；1 为官方价，0.8 为八折，多个用逗号分隔。',
              h(Input, {
                className: 'dpwide dpcontrol',
                'aria-label': '渠道倍率',
                placeholder: '例如 qwenbailian=0.8',
                value: c.multipliers,
                disabled: saving,
                onChange: (e) => change('multipliers', e.target.value),
              }),
            ),
          ),
          h(History, { d }),
          cls(
            'dpdim',
            '按 DeepSeek 官方中文价目自动估算，包含 Flash 和 V4 Pro；DeepSeek 系列的 Flash / Pro 别名会自动识别，中转站按渠道倍率估算。未定价和未返回用量的请求无法纳入费用预算，实际扣费以供应商账单为准。',
          ),
          (edit || note) &&
            cls(
              'dphead dpsticky',
              h(
                'span',
                { role: 'status', className: note === '已保存' ? 'dpok' : note ? 'dperr' : 'dpdim' },
                note || '有更改尚未保存',
              ),
              edit &&
                cls(
                  'dpactions',
                  h(
                    Button,
                    {
                      disabled: saving,
                      onClick: () => {
                        set(null)
                        message('')
                      },
                    },
                    '取消',
                  ),
                  h(
                    Button,
                    { variant: 'primary', type: 'submit', disabled: saving },
                    saving ? '保存中…' : '保存更改',
                  ),
                ),
            ),
        )
      }
      function Dock({ sessionId }) {
        const [d, error] = usePilot(sessionId),
          { open, setOpen, rootRef, panelRef, anchorName, panelId } = useCostDialog()
        if (!d?.session)
          return error ? h('span', { className: 'dppill dpwarn', title: error }, '成本暂不可用') : null
        const a = d.alerts[0],
          urgent = a && d.now - a.at < 120000
        return h(
          'span',
          { ref: rootRef, style: { anchorName } },
          h(
            'button',
            {
              type: 'button',
              className: 'dppill' + (urgent ? ' dpwarn' : ''),
              title: error || a?.text || '查看当前会话成本',
              'aria-label': '智能成本管家 · 当前会话',
              'aria-haspopup': 'dialog',
              'aria-controls': panelId,
              'aria-expanded': open,
              onClick: () => setOpen((shown) => !shown),
            },
            h(urgent ? Warning : CostCoin, { size: 14 }),
            d.queued
              ? `排队 ${d.queued}`
              : d.session.calls
                ? cost(d.session)
                : d.session.missing
                  ? '用量缺失'
                  : '成本',
          ),
          open &&
            createPortal(
              h(
                'div',
                {
                  id: panelId,
                  ref: panelRef,
                  role: 'dialog',
                  'aria-label': '智能成本管家',
                  className: 'dppanel',
                  style: { positionAnchor: anchorName },
                },
                cls(
                  'dptitle',
                  cls('dptitleLabel', h(CostCoin, { size: 14 }), '智能成本管家'),
                  cls('dptitleValue', cost(d.session)),
                ),
                cls('dptitleRule'),
                cls(
                  'dp0',
                  h(Report, { d }),
                  h(Alerts, { d }),
                  h(Estimate, { d }),
                  h(History, { d }),
                  cls('dpdim', error || d.fault || '可在「设置 → 智能成本管家」调整全局预算和并发策略。'),
                ),
              ),
              document.body,
            ),
        )
      }
      function apply(ctx) {
        const register = (name, component, options = {}) =>
          ctx.slots.inject(name, () => ctx.slots.register({ name, id: 'dsh-pilot', ...options }, component))
        register('settings.section', Settings, { order: 45, label: () => '智能成本管家' })
        register('settings.section.icon', ({ size }) => h(Gauge, { size }))
        register('conversation.composer.dock', Dock, { order: 4 })
      }
      return { apply, inject: ['slots'] }
    },
    meta: () => ({ stylesheets: { 'pilot.css': { text: () => css } } }),
  })
})()
