// Plan 10 Task 6 (H1, H8, H9, F9): the Impact tab on the real report page in Chrome. Moving the live slider marks the table stale,
// the tab shows nine tornado rows, A and B pin and refuse the same variable, and switching the reading level re-shows the same
// ranking from the same table without a new worker task.
import { afterAll, beforeAll, expect, test } from "bun:test"
import { type QaBrowser, startQa } from "../../support/qaPage"

let qa: QaBrowser
beforeAll(async () => {
  qa = await startQa()
}, 120_000)
afterAll(() => qa?.close(), 120_000)

type P = Awaited<ReturnType<QaBrowser["open"]>>
async function openImpact(): Promise<P> {
  const page = await qa.open({ hash: "#test" })
  await page.evaluate(() => {
    ;(document.getElementById("details-screening") as HTMLDetailsElement).open =
      true
    document
      .getElementById("details-screening")
      ?.dispatchEvent(new Event("toggle"))
  })
  await page.click('#watch-tabs [data-tab="impact"]')
  await page.waitForFunction(
    () => window.__anim?.impact()?.state === "ready",
    null,
    {
      timeout: 240_000,
    },
  )
  return page
}
const order = (page: P) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-anim="impact-tornado"] button[data-var]',
      ),
    ].map((b) => (b as HTMLElement).dataset.var as string),
  )

test("tabComputesNineRowsAndNineCurves", async () => {
  const page = await openImpact()
  expect((await order(page)).length).toBe(9)
  expect(
    await page.locator('[data-anim="impact-fan"] path[data-var]').count(),
  ).toBe(9)
  expect(await page.textContent('[data-anim="impact-status"]')).toContain(
    "Ready",
  )
  expect(page.errors).toEqual([])
}, 300_000)

test("pinningAAndBAndRefusingTheSameVariable", async () => {
  const page = await openImpact()
  const rows = await order(page)
  await page.click(`[data-anim="impact-tornado"] button[data-var="${rows[0]}"]`)
  await page.click(`[data-anim="impact-tornado"] button[data-var="${rows[1]}"]`)
  const sel = await page.evaluate(() => window.__anim?.impact()?.selection)
  expect(sel?.a).toBe(rows[0] as string)
  expect(sel?.b).toBe(rows[1] as string)
  await page.selectOption('[data-anim="impact-a"]', rows[1] as string)
  expect(await page.textContent('[data-anim="impact-message"]')).toContain(
    "must be different",
  )
}, 300_000)

test("levelToggleKeepsTheRankingAndStartsNoWorkerTask", async () => {
  const page = await openImpact()
  const before = await order(page)
  const created = await page.evaluate(
    () => window.__anim?.impactStats()?.created,
  )
  const hidden = (sel: string) =>
    page.evaluate(
      (s) =>
        getComputedStyle(document.querySelector(s) as Element).display ===
        "none",
      sel,
    )
  expect(await hidden('[data-anim="impact-words"]')).toBe(false)
  expect(await hidden(".tv-impact__figs")).toBe(true)
  await page.click('[data-level-set="technical"]')
  expect(
    await page.evaluate(() => document.documentElement.dataset.level),
  ).toBe("technical")
  expect(await hidden('[data-anim="impact-words"]')).toBe(true)
  expect(await hidden(".tv-impact__figs")).toBe(false)
  expect(await order(page)).toEqual(before)
  expect(await page.evaluate(() => window.__anim?.impactStats()?.created)).toBe(
    created,
  )
  expect(await page.evaluate(() => window.__anim?.impact()?.state)).toBe(
    "ready",
  )
  await page.click('[data-level-set="high"]')
  expect(
    await page.evaluate(() => document.documentElement.dataset.level),
  ).toBe("high")
}, 300_000)
