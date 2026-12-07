// Plan 12: the underside damping coat is a live control. At 0 µm the rain-noise tile is the coating stack alone; at 1000 µm it drops by
// more than 10 dB and nothing else on the page moves (reflectance and peak temperature tiles are untouched).
import { afterAll, beforeAll, expect, test } from "bun:test"
import {
  openLive,
  type QaBrowser,
  settled,
  startQa,
} from "../../support/qaPage"

let qa: QaBrowser
beforeAll(async () => {
  qa = await startQa()
}, 120_000)
afterAll(() => qa?.close(), 120_000)

test("dampCoatSliderMovesOnlyTheRainNoiseTile", async () => {
  const page = await qa.open()
  await openLive(page)
  const tile = (id: string) =>
    page.evaluate(
      (i) =>
        Number(
          (document.getElementById(`tile-${i}`) as HTMLElement).dataset.nominal,
        ),
      id,
    )
  const box = page.locator("#live-num-damp_um")
  expect(Number(await box.inputValue())).toBe(0)
  const rain0 = await tile("rain_noise")
  const refl0 = await tile("r_solar")
  const tmax0 = await tile("t_max")
  expect(rain0).toBeLessThan(0)
  expect(rain0).toBeGreaterThan(-3) // the coating stack alone (plan 11 H3)
  await box.fill("1000")
  await settled(page)
  const rain1 = await tile("rain_noise")
  expect(rain1).toBeLessThan(rain0 - 10)
  expect(rain1).toBeGreaterThan(-20)
  expect(await tile("r_solar")).toBe(refl0)
  expect(await tile("t_max")).toBe(tmax0)
  // the label says what it is
  const label = await page.locator("#tile-rain_noise .tile-label").innerText()
  expect(label).toContain("PROXY")
  expect(page.errors).toEqual([])
}, 120_000)
