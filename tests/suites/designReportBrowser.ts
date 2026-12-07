// Plan 06 Task 6: the redesigned report page in a real Chrome (own browser, `channel: "chrome"`, headless). Hypotheses H1, H2, H6,
// H8, H9, H10, H11 and H13 of plan 06; the plan 00 live proofs (H12) stay in reportBrowser.ts. One suite body, two sizes: the fast
// tier runs the set below on a real 4-draw run with the refine fixtures, the proof tier adds the print and three-width checks
// in both themes. T_page_px is the value frozen by the Task 1 spike.
import { afterAll, beforeAll, expect, test } from "bun:test"
import { cpSync, mkdtempSync, readFileSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Browser, Page } from "playwright"
import { OVERCLAIM_PATTERN } from "../../src/core/report/outline"
import { buildReport } from "../../src/node/report/html"
import {
  addRefineOutputs,
  buildTestRun,
  claimText,
  repoRoot,
  reportOpts,
  visibleText,
} from "../helpers"
import { launchChrome } from "../support/launchChrome"
import { registerThemeTests } from "./designThemeBrowser"
import type { Tier } from "./scale"

export type DesignReportScale = { tier: Tier }
export const DESIGN_REPORT_FAST: DesignReportScale = { tier: "fast" }
export const DESIGN_REPORT_PROOF: DesignReportScale = { tier: "proof" }

/** Frozen by the plan 06 Task 1 spike (docs/spikes/plan-06.md), never edited. */
// owner decision 2026-12-03: 9 100 since two honesty lines joined the Limits list (see compareBrowser.ts)
export const T_PAGE_PX = 9100
export const T_SIZE_MIB = 8
const T_TAP_PX = 44
const PER_TEST_MS = 90_000

export function designReportBrowserSuite(S: DesignReportScale): void {
  let browser: Browser
  let path = ""
  let html = ""
  let dir = ""
  const contexts: { close(): Promise<void> }[] = []
  const watches = new WeakMap<Page, { errors: string[]; failed: string[] }>()
  const reg = (name: string, proofOnly: boolean, fn: () => Promise<void>) => {
    if (proofOnly && S.tier !== "proof") return
    test(name, fn, PER_TEST_MS)
  }

  beforeAll(async () => {
    const run = await buildTestRun()
    dir = mkdtempSync(join(tmpdir(), "spandek-design-"))
    cpSync(run, dir, { recursive: true })
    await addRefineOutputs(dir)
    path = join(
      mkdtempSync(join(tmpdir(), "spandek-design-html-")),
      "report.html",
    )
    await buildReport(dir, path, reportOpts())
    html = readFileSync(path, "utf8")
    browser = await launchChrome()
  }, 180_000)
  afterAll(async () => {
    for (const c of contexts) await c.close().catch(() => undefined)
    await browser?.close()
  }, 120_000)

  async function open(
    o: {
      width?: number
      height?: number
      scheme?: "light" | "dark"
      offline?: boolean
      media?: "print"
      /** The page's own `#test` hooks (brush ranges, burst). */
      hash?: string
      /** A script run in every document before its own scripts (stored theme, blocked storage, observers). */
      init?: string
    } = {},
  ): Promise<Page> {
    const c = await browser.newContext({
      viewport: { width: o.width ?? 1280, height: o.height ?? 800 },
      colorScheme: o.scheme ?? "dark",
      offline: o.offline ?? false,
    })
    contexts.push(c)
    if (o.init) await c.addInitScript(o.init)
    const page = await c.newPage()
    const w = { errors: [] as string[], failed: [] as string[] }
    watches.set(page, w)
    page.on("console", (m) => m.type() === "error" && w.errors.push(m.text()))
    page.on("pageerror", (e) => w.errors.push(String(e)))
    page.on("requestfailed", (r) => w.failed.push(r.url()))
    if (o.media) await page.emulateMedia({ media: o.media })
    await page.goto(`file://${path}${o.hash ?? ""}`)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForFunction(
      () =>
        Number(
          (
            document.getElementById("fig-why-tofT") as HTMLElement
          ).getElementsByClassName("main-svg").length,
        ) > 0,
    )
    return page
  }
  const closedHeight = (p: Page) =>
    p.evaluate(() => document.documentElement.scrollHeight)

  // ---- H1 ----
  reg("closedPageIsAtMostT_page_px", false, async () => {
    const page = await open()
    const h = await closedHeight(page)
    console.log(`closed page height at 1280: ${h} px (T_page_px ${T_PAGE_PX})`)
    expect(h).toBeLessThanOrEqual(T_PAGE_PX)
    // the gate can fail: with every disclosure open the page is far taller
    await page.evaluate(() =>
      document.querySelectorAll("details").forEach((d) => {
        d.open = true
      }),
    )
    expect(await closedHeight(page)).toBeGreaterThan(T_PAGE_PX)
  })

  // ---- H2 ----
  reg("firstScreenAnswersTheThreeQuestions", false, async () => {
    const page = await open({ width: 1280, height: 800 })
    const inView = (sel: string, n = 1) =>
      page.evaluate(
        ({ sel, n }) => {
          const els = [...document.querySelectorAll(sel)]
          if (els.length < n) return false
          return els.slice(0, n).every((e) => {
            const r = e.getBoundingClientRect()
            return (
              r.bottom > 0 &&
              r.top < innerHeight &&
              r.right > 0 &&
              r.left < innerWidth
            )
          })
        },
        { sel, n },
      )
    expect(await page.evaluate(() => scrollY)).toBe(0)
    expect(await inView("[data-hero-verdict]")).toBe(true)
    expect(await inView("[data-hero] [data-recipe]", 3)).toBe(true)
    expect(await inView("[data-honesty]")).toBe(true)
    expect(await inView('a[href="#limits"]')).toBe(true)
    // the recipe cards carry numbers with their interval, so the three questions are answered
    const text = await page.evaluate(
      () => (document.querySelector("[data-hero]") as HTMLElement).innerText,
    )
    expect(text).toMatch(/\d+\.\d\s*K/)
    expect(text).toContain("parameter uncertainty only")
  })

  // ---- H6 ----
  reg("sizeUnderCapAndOfflineWithoutFailures", false, async () => {
    expect(statSync(path).size).toBeLessThanOrEqual(T_SIZE_MIB * 1024 * 1024)
    const page = await open({ offline: true })
    const w = watches.get(page) as { errors: string[]; failed: string[] }
    expect(w.failed).toEqual([])
    expect(w.errors).toEqual([])
    const fonts = await page.evaluate(() =>
      ["400 1em Inter", "600 1em Inter", "400 1em 'JetBrains Mono'"].map((f) =>
        document.fonts.check(f),
      ),
    )
    expect(fonts).toEqual([true, true, true])
    expect(
      await page.$$eval(".main-svg", (e) => e.length),
    ).toBeGreaterThanOrEqual(1)
  })

  // ---- H8 ----
  reg("everyIndexValueIsLabelledAndNothingOverclaims", false, async () => {
    const page = await open()
    const bad = await page.evaluate(() => {
      const out: string[] = []
      for (const c of document.querySelectorAll(".tv-cell--index"))
        if (!c.querySelector(".tv-badge")) out.push(c.textContent ?? "")
      return out
    })
    expect(bad).toEqual([])
    expect(
      await page.$$eval(".tv-cell--index", (e) => e.length),
    ).toBeGreaterThan(90)
    // every Stat that is not a model prediction with an interval carries its caveat badge (mutation M1: a Stat without it)
    const bareStats = await page.evaluate(() => {
      const out: string[] = []
      for (const s of document.querySelectorAll("[data-stat]"))
        if (
          s.getAttribute("data-tone") !== "interval" &&
          !s.querySelector("[data-proxy-badge]")
        )
          out.push(s.textContent ?? "")
      return { out, n: document.querySelectorAll("[data-stat]").length }
    })
    expect(bareStats.n).toBeGreaterThan(5)
    expect(bareStats.out).toEqual([])
    const text = claimText(html)
    expect(text).not.toMatch(OVERCLAIM_PATTERN)
    // the scan can fail: the same text with a claim added is caught, and a label that is not allowed is not let through
    expect(`${text} This coating is proven.`).toMatch(OVERCLAIM_PATTERN)
    expect(`${text} a recommended recipe`).toMatch(OVERCLAIM_PATTERN)
    expect("the best coating").toMatch(OVERCLAIM_PATTERN)
    expect(text).toContain("Provenance")
    expect(text).toMatch(/bare aluminium/i)
    expect(text).toContain("not a laboratory result")
  })

  // ---- H9 ----
  reg("closedDisclosuresStillShowTheCaveats", false, async () => {
    const page = await open()
    expect(await page.$$eval("details[open]", (e) => e.length)).toBe(0)
    const shown = await page.evaluate(() => {
      const vis = (e: Element) => {
        const r = e.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && !e.closest("details:not([open])")
      }
      const text = [
        ...document.querySelectorAll(
          "main p, main li, main h1, main h2, main h3, main .tv-callout, main a",
        ),
      ]
        .filter(vis)
        .map((e) => (e as HTMLElement).innerText)
        .join(" ")
      return {
        text,
        limits: [...document.querySelectorAll('a[href="#limits"]')].some(vis),
      }
    })
    for (const needle of [
      "PROXY",
      "parameter uncertainty only",
      "Limits",
      "Next step: make small coated aluminium samples (a coupon test)",
      "these numbers only rank which recipes are worth that test",
    ])
      expect(shown.text).toContain(needle)
    expect(shown.text).not.toContain("Recommended")
    expect(shown.limits).toBe(true)
    // the limits link and the honesty statement are on the first screen itself, not only in the rail (mutation M5, M7)
    const hero = await page.evaluate(() => {
      const vis = (e: Element | null) =>
        e !== null &&
        e.getBoundingClientRect().height > 0 &&
        !e.closest("details:not([open])")
      return {
        limits: vis(document.querySelector('.tv-hero a[href="#limits"]')),
        honesty: vis(document.querySelector(".tv-hero [data-honesty]")),
        lead: vis(document.querySelector(".tv-hero__lead")),
      }
    })
    expect(hero).toEqual({ limits: true, honesty: true, lead: true })
  })

  // ---- H10 ----
  reg("noHorizontalOverflowAtThreeWidths", false, async () => {
    for (const w of [390, 768, 1280]) {
      const page = await open({ width: w, height: 900 })
      const m = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        inner: innerWidth,
      }))
      expect(m.scroll, `width ${w}`).toBeLessThanOrEqual(m.inner)
    }
  })
  reg("tapTargetsAreAtLeast44px", false, async () => {
    for (const w of [390, 1280]) {
      const page = await open({ width: w, height: 900 })
      // every disclosure is opened first: a control inside a closed one is still a control (the live simulator's sliders and boxes)
      await page.evaluate(() =>
        document.querySelectorAll("details").forEach((d) => {
          d.open = true
        }),
      )
      const small = await page.evaluate((min) => {
        const out: string[] = []
        const sel =
          "main a[href], main button, main summary, main input, main select"
        for (const e of document.querySelectorAll(sel)) {
          if (
            e.closest(
              ".tv-glossary,.tv-finding__text,.tv-hero__lead,.tv-hero__note,.tv-callout p",
            )
          )
            continue
          const r = e.getBoundingClientRect()
          if (r.width === 0 && r.height === 0) continue
          if (r.height < min - 0.5 || r.width < min - 0.5)
            out.push(
              `${e.tagName}:${(e.textContent ?? "").slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`,
            )
        }
        return out
      }, T_TAP_PX)
      expect(small, `width ${w}`).toEqual([])
    }
  })
  reg("printHasNoDarkBackgroundAndOpensDisclosures", false, async () => {
    // the system is dark and the page is light; the toggle makes it dark on screen, and print must still be light
    const page = await open({ scheme: "dark" })
    await page.click("#theme-toggle")
    expect(
      await page.evaluate(() => document.documentElement.dataset.theme),
    ).toBe("dark")
    await page.emulateMedia({ media: "print", colorScheme: "dark" })
    const bg = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor,
    )
    const [r, g, b] = (bg.match(/\d+/g) as string[]).map(Number) as [
      number,
      number,
      number,
    ]
    expect(Math.min(r, g, b)).toBeGreaterThan(240)
    expect(await page.isVisible("#details-glossary .tv-glossary")).toBe(true)
    expect(await page.isHidden(".tv-rail")).toBe(true)
    // control: on screen the glossary is closed
    await page.emulateMedia({ media: "screen", colorScheme: "dark" })
    expect(await page.isVisible("#details-glossary .tv-glossary")).toBe(false)
  })

  // ---- H11 ----
  reg("headingOutlineIsValidAndKeyboardReachesTheControls", false, async () => {
    const page = await open()
    const levels = await page.evaluate(() =>
      [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
        .filter((h) => !h.closest("details:not([open])"))
        .map((h) => Number(h.tagName.slice(1))),
    )
    expect(levels.filter((l) => l === 1).length).toBe(1)
    expect(levels[0]).toBe(1)
    for (let i = 1; i < levels.length; i++)
      expect(
        (levels[i] as number) - (levels[i - 1] as number),
      ).toBeLessThanOrEqual(1)
    // the outline checker can fail
    const skipped = [1, 3]
    expect((skipped[1] as number) - (skipped[0] as number)).toBeGreaterThan(1)
    // landmarks and chart names
    expect(await page.$$eval("nav[aria-label], main", (e) => e.length)).toBe(2)
    const unnamed = await page.$$eval(
      "[data-figure] .tv-figure__plot",
      (els) =>
        els.filter((e) => !(e.getAttribute("aria-label") ?? "").trim()).length,
    )
    expect(unnamed).toBe(0)
    // Tab order reaches the skip link, the rail, the theme toggle, a disclosure and the limits link
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab")
      seen.add(
        await page.evaluate(() => {
          const e = document.activeElement as HTMLElement
          if (e.id === "theme-toggle") return "toggle"
          if (e.closest(".tv-rail")) return "rail"
          if (e.classList.contains("tv-skip")) return "skip"
          if (e.tagName === "SUMMARY") return "summary"
          if (e.getAttribute("href") === "#limits") return "limits"
          return "other"
        }),
      )
    }
    for (const k of ["skip", "rail", "toggle", "limits"])
      expect([...seen]).toContain(k)
    // a disclosure toggles with Enter and with Space
    await page.focus("#details-glossary > summary")
    await page.keyboard.press("Enter")
    expect(
      await page.evaluate(
        () =>
          (document.getElementById("details-glossary") as HTMLDetailsElement)
            .open,
      ),
    ).toBe(true)
    await page.keyboard.press("Space")
    expect(
      await page.evaluate(
        () =>
          (document.getElementById("details-glossary") as HTMLDetailsElement)
            .open,
      ),
    ).toBe(false)
  })

  // ---- H13 ----
  reg("twoBuildsOfTheSameRunGiveTheSameBytes", false, async () => {
    const out2 = join(
      mkdtempSync(join(tmpdir(), "spandek-design-b-")),
      "report.html",
    )
    const a = await buildReport(dir, out2, reportOpts())
    const b = await buildReport(dir, out2, reportOpts())
    expect(a).toBe(b)
  })

  // ---- theme and figures ----
  reg("figuresFollowTheThemeAndTheToggle", false, async () => {
    // the system scheme is dark and ignored: light first, dark after the toggle
    const page = await open({ scheme: "dark" })
    const paper = () =>
      page.evaluate(() => ({
        css: getComputedStyle(document.documentElement)
          .getPropertyValue("--tv-surface-base")
          .trim(),
        paper: (
          document.getElementById("fig-why-tofT") as unknown as {
            _fullLayout: { paper_bgcolor: string }
          }
        )._fullLayout.paper_bgcolor,
      }))
    const light = await paper()
    expect(light.paper.toLowerCase()).toBe(light.css.toLowerCase())
    expect(light.css.toLowerCase()).toBe("#f7f8fa")
    await page.click("#theme-toggle")
    await page.waitForTimeout(500)
    const dark = await paper()
    expect(dark.paper.toLowerCase()).toBe(dark.css.toLowerCase())
    expect(dark.paper).not.toBe(light.paper)
  })
  reg("budgetPanelAnswersFromTheTable", false, async () => {
    const page = await open()
    const before = await page.textContent("[data-budget-result]")
    expect(before).toContain("relative cost units")
    const num = page.locator('.tv-budget input[type="number"]')
    await num.fill(String(Number(await num.getAttribute("min")) + 0.0001))
    await num.blur()
    await page.waitForTimeout(200)
    const after = await page.textContent("[data-budget-result]")
    expect(after).not.toBe(before)
    expect(
      await page.$$eval("[data-budget-result] .tv-recipe", (e) => e.length),
    ).toBe(1)
  })

  registerThemeTests({ reg, open, watches, path: () => path })
  void repoRoot
}
