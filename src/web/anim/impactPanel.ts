// The Impact panel (plan 10 FR-1 to FR-9, D4, D5): computes the effect of each ingredient variable on every output on the worker
// pool (one sweep of 41 points plus the two local-stencil points per variable, newest wins), draws the tornado and the fan once,
// and moves a cursor along the shared axis on the plan 07 pure clock. Playing and the reading level never recompute. A change of
// the live inputs or of the panel being shown cancels a running computation; nothing of a cancelled run is painted.
import {
  IMPACT_DRAWS,
  IMPACT_OUTPUTS,
  IMPACT_POINTS,
  type ImpactOutput,
  type ImpactTable,
  impactTable,
  type LocalStencil,
  localValues,
} from "../../core/anim/impact"
import {
  CONTROLS,
  type ControlChoice,
  controlGap,
  initialSelection,
  type Selection,
  select,
} from "../../core/anim/impactSelect"
import { describeAll, OUTPUT_WORDS } from "../../core/anim/impactWords"
import {
  isFailure,
  liveValueOf,
  type SweepOutcome,
  type SweepVar,
  sweepValues,
} from "../../core/anim/sweep"
import {
  advance,
  type ClockState,
  initialClock,
  seek,
} from "../../core/anim/timeline"
import type { ModelContext } from "../../core/pipeline/context"
import type { LiveInputs, LiveResult } from "../../core/pipeline/live"
import { SPEEDS, type Speed } from "../design/atoms/speedSelect"
import {
  impactFan,
  impactTornado,
  OUTPUT_UNIT,
} from "../design/molecules/impactChart"
import {
  IMPACT_STATE_WORDS,
  type ImpactState,
  PROXY_OUTPUTS,
  readoutText,
  toCurves,
  toRows,
} from "../impactState"
import { LIVE_SEED } from "../liveState"
import { createPool, type Pool, type PoolOpts, sweepTasks } from "../pool"
import type { Loop } from "./loop"

type Fields = Record<string, string | number | boolean>
export type ImpactPanelDeps = {
  ctx: ModelContext
  ctxJson: string
  workerUrl: string
  /** The nine ingredient variables (plan 10: the design group of the sweep variables). */
  variables: readonly SweepVar[]
  live: () => LiveInputs
  /** The live simulator's controls (C0, C1) for the gap line; null before the first live result. */
  controls: () => LiveResult["controls"] | null
  loop: Loop
  /** Pool size; default "auto" (plan 07 D10). A fixed size is for the H3 proof. */
  workers?: number | "auto"
  inline?: PoolOpts["inlineSweep"]
  log?: (event: string, level: "debug" | "info" | "error", f: Fields) => void
  now?: () => number
}
export type ImpactPanel = {
  setOpen(open: boolean): void
  liveChanged(): void
  compute(): Promise<"done" | "cancelled" | "failed">
  select(action: Parameters<typeof select>[1]): void
  play(source?: "user" | "reduced"): void
  pause(source?: "user" | "reduced"): void
  seek(position01: number): void
  state(): {
    state: ImpactState
    cursor: number
    playing: boolean
    selection: Selection
    rows: number
  }
  /** `#test` hook: terminate lane `id` as if it had died. */
  killLane(id: number): void
  table(): ImpactTable | null
  poolStats(): { created: number; terminated: number; live: number } | null
  destroy(): void
}

const OUT_ALL = IMPACT_OUTPUTS as readonly ImpactOutput[]

export function mountImpactPanel(
  root: HTMLElement,
  deps: ImpactPanelDeps,
): ImpactPanel {
  const now = deps.now ?? (() => performance.now())
  const q = <T extends Element>(sel: string): T =>
    root.querySelector<T>(sel) as T
  const outSel = q<HTMLSelectElement>('[data-anim="impact-output"]')
  const aSel = q<HTMLSelectElement>('[data-anim="impact-a"]')
  const bSel = q<HTMLSelectElement>('[data-anim="impact-b"]')
  const ctlSel = q<HTMLSelectElement>('[data-anim="impact-control"]')
  const playBtn = q<HTMLButtonElement>('[data-anim="impact-play"]')
  const scrub = q<HTMLInputElement>('[data-anim="impact-scrub"]')
  const speedSel = q<HTMLSelectElement>('[data-anim="impact-speed"]')
  const computing = q<HTMLElement>('[data-anim="impact-computing"]')
  const status = q<HTMLElement>('[data-anim="impact-status"]')
  const message = q<HTMLElement>('[data-anim="impact-message"]')
  const tornado = q<HTMLElement>('[data-anim="impact-tornado"]')
  const fan = q<HTMLElement>('[data-anim="impact-fan"]')
  const words = q<HTMLElement>('[data-anim="impact-words"]')
  const readout = q<HTMLElement>('[data-anim="impact-readout"]')
  const gap = q<HTMLElement>('[data-anim="impact-gap"]')

  let open = false
  let state: ImpactState = "idle"
  let table: ImpactTable | null = null
  let tableKey = ""
  let runKey = ""
  let sel: Selection = initialSelection()
  let pool: Pool | null = null
  let poolP: Promise<Pool> | null = null
  let current: { cancel(): void } | null = null
  let runSeq = 0
  let clock: ClockState = initialClock("once")
  let off: (() => void) | null = null
  let speed: Speed = 1

  const key = (): string => JSON.stringify(deps.live())
  const cursor = (): number => clock.tH / 24
  const setState = (s: ImpactState): void => {
    state = s
    root.dataset.state = s
    status.textContent = IMPACT_STATE_WORDS[s]
    computing.dataset.state = s === "running" ? "busy" : "idle"
    const txt = computing.querySelector(".tv-computing__text")
    if (txt)
      txt.textContent = s === "running" ? "Computing in your browser" : "Idle"
  }

  const drawTable = (): void => {
    if (!table) return
    const o = sel.output
    tornado.innerHTML = impactTornado({ rows: toRows(table, sel), output: o })
    words.innerHTML = describeAll(table, o)
      .map((w) => `<p data-var="${w.key}">${esc(w.sentence)}</p>`)
      .join("")
    drawFan()
  }
  const esc = (s: string): string =>
    s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

  const drawFan = (): void => {
    if (!table) return
    const o = sel.output
    const g = deps.controls()
    const cg = g ? controlGap(table, g, sel.control, o, sel.a) : null
    const control =
      sel.control === "none"
        ? null
        : {
            label: sel.control,
            dy: cg && cg.level !== null ? cg.level - table.live[o] : Number.NaN,
          }
    fan.innerHTML = impactFan({
      curves: toCurves(table, o, sel),
      cursor: cursor(),
      control,
      unit: OUTPUT_UNIT[o],
      title: OUTPUT_WORDS[o],
      output: o,
      proxy: PROXY_OUTPUTS.has(o),
    })
    gap.textContent =
      cg && sel.control !== "none"
        ? cg.level === null
          ? `${sel.control}: ${cg.note}.`
          : `Live recipe against ${sel.control}: ${cg.gap && cg.gap > 0 ? "+" : ""}${Number((cg.gap as number).toPrecision(3))}${OUTPUT_UNIT[o] ? ` ${OUTPUT_UNIT[o]}` : ""}${cg.multipleOfSwing !== null ? `, ${Number(cg.multipleOfSwing.toPrecision(2))} times the full range of variable A` : ""} (${cg.note}).`
        : ""
  }

  const render = (): void => {
    scrub.value = String(clock.tH)
    if (table) {
      readout.textContent = readoutText(table, sel, cursor())
      const x = cursor()
      const cur = fan.querySelector('[data-source="clock:impact"]')
      const svg = fan.querySelector("svg")
      if (cur && svg) {
        const vb = (svg.getAttribute("viewBox") ?? "0 0 1 1")
          .split(" ")
          .map(Number)
        const w = vb[2] as number
        const px = 48 + Math.min(1, Math.max(0, x)) * (w - 48 - 10)
        cur.setAttribute("x1", String(Math.round(px * 100) / 100))
        cur.setAttribute("x2", String(Math.round(px * 100) / 100))
      }
    } else readout.textContent = ""
    playBtn.textContent = clock.playing
      ? "Pause"
      : clock.tH >= 24
        ? "Replay"
        : "Play"
    playBtn.dataset.state = clock.playing ? "playing" : "idle"
    playBtn.setAttribute(
      "aria-label",
      clock.playing ? "Pause the cursor" : "Play the cursor from low to high",
    )
    for (const [el, k] of [
      [aSel, sel.a],
      [bSel, sel.b],
    ] as const)
      el.value = k ?? ""
    outSel.value = sel.output
    ctlSel.value = sel.control
    message.hidden = sel.message === null
    message.textContent = sel.message ?? ""
  }

  const tick = (dt: number): void => {
    clock = advance(clock, dt, speed)
    render()
    if (!clock.playing) {
      off?.()
      off = null
      deps.log?.("impact.pause", "info", { source: "end" })
    }
  }

  const poolFor = (): Promise<Pool> => {
    if (poolP) return poolP
    const mk: Promise<Pool> = createPool(
      deps.workers ?? "auto",
      deps.workerUrl,
      deps.ctxJson,
      {
        ...(deps.inline ? { inlineSweep: deps.inline } : {}),
        onEvent: (n, l, f) => deps.log?.(n, l, f),
      },
    ).then(
      (p) => {
        if (poolP === mk) pool = p
        return p
      },
      (e) => {
        if (poolP === mk) poolP = null
        throw e
      },
    )
    poolP = mk
    return mk
  }
  const closePool = (): void => {
    const pending = poolP
    poolP = null
    pool = null
    void pending?.then(
      (p) => p.terminate(),
      () => {},
    )
  }
  const cancelRun = (reason: "live_changed" | "closed" | "recompute"): void => {
    if (!current) return
    runSeq++
    current.cancel()
    current = null
    deps.log?.("impact.cancel", "info", { reason })
  }

  async function compute(): Promise<"done" | "cancelled" | "failed"> {
    cancelRun("recompute")
    const me = ++runSeq
    current = { cancel() {} }
    const live = deps.live()
    runKey = JSON.stringify(live)
    const vars = deps.variables
    const lives = vars.map((v) => liveValueOf(v, live, deps.ctx))
    setState("running")
    const t0 = now()
    deps.log?.("impact.compute.start", "info", {
      variables: vars.length,
      points: IMPACT_POINTS,
      draws: IMPACT_DRAWS,
    })
    try {
      const p = await poolFor()
      if (me !== runSeq) return "cancelled"
      const sweeps: SweepOutcome[][] = []
      const locals: (LocalStencil | null)[] = []
      const failedKeys = new Set<string>()
      for (let i = 0; i < vars.length; i++) {
        const v = vars[i] as SweepVar
        const grid = sweepValues(v, lives[i] as number, IMPACT_POINTS)
        const loc = localValues(v, lives[i] as number)
        const values = [...grid, ...loc]
        const r = p.run<SweepOutcome>(sweepTasks(values.length), () => {}, {
          sweep: {
            base: live,
            v,
            values,
            nDraws: IMPACT_DRAWS,
            seed: LIVE_SEED,
          },
        })
        current = r
        try {
          const pts = await r.done
          if (me !== runSeq) return "cancelled"
          sweeps.push(pts.slice(0, grid.length))
          const a = pts[grid.length]
          const b = pts[grid.length + 1]
          locals.push(
            a && b && !isFailure(a) && !isFailure(b)
              ? { x: loc, y: [a.nominal, b.nominal] }
              : null,
          )
        } catch (e) {
          if (me !== runSeq) return "cancelled"
          if ((e as { reason?: string }).reason === "cancelled")
            return "cancelled"
          deps.log?.("impact.failed", "error", {
            variable: v.key,
            reason: "worker_failed",
          })
          sweeps.push([])
          locals.push(null)
        }
      }
      let liveOutcome = null as ReturnType<typeof liveOf>
      for (let i = 0; i < vars.length && !liveOutcome; i++)
        liveOutcome = liveOf(sweeps[i] as SweepOutcome[], lives[i] as number)
      if (!liveOutcome) {
        current = null
        table = null
        setState("error")
        deps.log?.("impact.failed", "error", { reason: "no_live_point" })
        return "failed"
      }
      table = impactTable(vars, lives, sweeps, liveOutcome, locals)
      tableKey = JSON.stringify(live)
      for (const v of table.vars)
        if (v.unavailable && !failedKeys.has(v.key))
          deps.log?.("impact.failed", "error", {
            variable: v.key,
            reason: "model_point",
          })
      current = null
      setState("ready")
      drawTable()
      render()
      deps.log?.("impact.compute.done", "info", {
        ms: Math.round(now() - t0),
        workers: p.mode === "inline" ? 1 : p.size,
        unavailable: table.vars.filter((x) => x.unavailable).length,
      })
      return "done"
    } catch (e) {
      if (me !== runSeq) return "cancelled"
      if ((e as { reason?: string }).reason === "cancelled") return "cancelled"
      current = null
      table = null
      setState("error")
      deps.log?.("impact.failed", "error", { reason: "no_worker" })
      return "failed"
    }
  }

  const play = (src: "user" | "reduced" = "user"): void => {
    const go = (): void => {
      if (!table) return
      if (clock.tH >= 24) clock = seek(clock, 0)
      clock = { ...clock, playing: true }
      if (!off) off = deps.loop.add((dt) => tick(dt))
      deps.log?.("impact.play", "info", { source: src })
      render()
    }
    if (table && state === "ready" && tableKey === key()) {
      go()
      return
    }
    void compute().then((r) => {
      if (r === "done") go()
    })
  }
  const pause = (src: "user" | "reduced" = "user"): void => {
    if (!clock.playing) return
    clock = { ...clock, playing: false }
    off?.()
    off = null
    deps.log?.("impact.pause", "info", { source: src })
    render()
  }
  const apply = (a: Parameters<typeof select>[1]): void => {
    sel = select(sel, a, table ?? undefined)
    deps.log?.("impact.select", "info", { type: a.type })
    drawTable()
    render()
  }

  const onClick = (e: Event): void => {
    const t = e.target as Element
    if (t.closest('[data-anim="impact-play"]')) {
      if (clock.playing) pause("user")
      else play("user")
      return
    }
    if (t.closest('[data-anim="impact-recompute"]')) {
      void compute()
      return
    }
    const row = t.closest<HTMLElement>("[data-var][aria-pressed]")
    if (row?.dataset.var && table) {
      const k = row.dataset.var
      if (sel.a === k) apply({ type: "a", key: k })
      else if (sel.b === k) apply({ type: "b", key: k })
      else if (sel.a === null) apply({ type: "a", key: k })
      else apply({ type: "b", key: k })
    }
  }
  const onInput = (e: Event): void => {
    const el = e.target as HTMLInputElement
    if (el.dataset.anim === "impact-scrub") {
      clock = seek(clock, Number(el.value))
      render()
    }
  }
  const onChange = (e: Event): void => {
    const el = e.target as HTMLSelectElement
    const a = el.dataset.anim
    if (a === "impact-output" && OUT_ALL.includes(el.value as ImpactOutput))
      apply({ type: "output", output: el.value as ImpactOutput })
    else if (
      a === "impact-control" &&
      (CONTROLS as readonly string[]).includes(el.value)
    )
      apply({ type: "control", control: el.value as ControlChoice })
    else if ((a === "impact-a" || a === "impact-b") && table) {
      const side = a === "impact-a" ? "a" : "b"
      if (el.value === "") {
        if ((side === "a" ? sel.a : sel.b) !== null)
          apply({ type: side, key: (side === "a" ? sel.a : sel.b) as string })
      } else apply({ type: side, key: el.value })
    } else if (a === "impact-speed") {
      const n = Number(el.value)
      if ((SPEEDS as readonly number[]).includes(n)) speed = n as Speed
    }
    render()
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== " ") return
    if ((e.target as HTMLElement).closest("input,select,button,textarea,a"))
      return
    e.preventDefault()
    if (clock.playing) pause("user")
    else play("user")
  }
  root.addEventListener("click", onClick)
  root.addEventListener("input", onInput)
  root.addEventListener("change", onChange)
  root.addEventListener("keydown", onKey)

  return {
    setOpen(o) {
      if (o === open) return
      open = o
      if (!o) {
        pause("user")
        cancelRun("closed")
        closePool()
        if (state === "running") setState(table ? "ready" : "idle")
        return
      }
      if (!table || state === "idle") void compute()
    },
    liveChanged() {
      // a live result with the same inputs as the running compute changes nothing (the first result arrives after the tab opens)
      if (current && key() === runKey) return
      if (current) {
        cancelRun("live_changed")
        setState("stale")
        return
      }
      if (table && tableKey !== key()) setState("stale")
    },
    compute,
    select: apply,
    play,
    pause,
    seek(x) {
      clock = seek(clock, Math.min(1, Math.max(0, x)) * 24)
      render()
    },
    state: () => ({
      state,
      cursor: cursor(),
      playing: clock.playing,
      selection: sel,
      rows: tornado.querySelectorAll("button[data-var]").length,
    }),
    killLane(id) {
      pool?.killLane(id)
    },
    table: () => table,
    poolStats: () => pool?.stats() ?? null,
    destroy() {
      root.removeEventListener("click", onClick)
      root.removeEventListener("input", onInput)
      root.removeEventListener("change", onChange)
      root.removeEventListener("keydown", onKey)
      off?.()
      off = null
      cancelRun("closed")
      closePool()
    },
  }
}

function liveOf(
  sweep: readonly SweepOutcome[],
  live: number,
): Extract<SweepOutcome, { nominal: unknown }>["nominal"] | null {
  for (const p of sweep) if (!isFailure(p) && p.value === live) return p.nominal
  return null
}
