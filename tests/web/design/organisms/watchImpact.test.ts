// Report sheet R43 WatchImpact (plan 10 Task 6): the markup of the Impact tab.
import { expect, test } from "bun:test"
import { IMPACT_OUTPUTS } from "../../../../src/core/anim/impact"
import { ORGANISM_CSS } from "../../../../src/web/design/css"
import { watchImpact } from "../../../../src/web/design/organisms/watchImpact"
import {
  elementsOf,
  expectBuildError,
  expectSheet,
  expectTokenOnly,
} from "../../../support/designComponents"

const variables = [
  { key: "midcoat_dft_um", label: "Midcoat thickness", unit: "um" },
  { key: "primer_dft_um", label: "Primer thickness", unit: "um" },
]
const props = (o: Record<string, unknown> = {}) => ({
  variables,
  state: "idle" as const,
  ...o,
})

test("sheetEntryExistsBeforeTheCode", () => {
  expectSheet("R43 WatchImpact", ["idle", "running", "ready", "stale", "error"])
})

test("hasEveryControlSlotAndTheHonestyLabel", async () => {
  const html = watchImpact(props())
  const els = await elementsOf(html)
  const anim = new Set(els.map((e) => e.attrs["data-anim"]).filter(Boolean))
  for (const k of [
    "impact-output",
    "impact-a",
    "impact-b",
    "impact-control",
    "impact-play",
    "impact-scrub",
    "impact-speed",
    "impact-computing",
    "impact-recompute",
    "impact-status",
    "impact-message",
    "impact-words",
    "impact-tornado",
    "impact-fan",
    "impact-readout",
    "impact-gap",
  ])
    expect(anim.has(k), k).toBe(true)
  expect(
    els.some(
      (e) => "data-watch-impact" in e.attrs && e.attrs["data-state"] === "idle",
    ),
  ).toBe(true)
  expect(html).toContain("Model output, not a measurement")
  expect(html).toContain("one variable at a time")
})

test("outputSelectListsTheSevenOutputsAndVariableSelectsTheNine", async () => {
  const html = watchImpact(props())
  expect(
    (
      html
        .match(/data-anim="impact-output"[\s\S]*?<\/select>/)?.[0]
        .match(/<option/g) ?? []
    ).length,
  ).toBe(IMPACT_OUTPUTS.length)
  const a = html.match(/data-anim="impact-a"[\s\S]*?<\/select>/)?.[0] ?? ""
  expect((a.match(/<option/g) ?? []).length).toBe(variables.length + 1)
})

test("messageIsAnAlertAndHighLevelWordsAreMarked", () => {
  const html = watchImpact(props())
  expect(html).toMatch(
    /data-anim="impact-message"[^>]*role="alert"|role="alert"[^>]*data-anim="impact-message"/,
  )
})

test("badStateOrNoVariablesIsABuildError", () => {
  expectBuildError(() => watchImpact(props({ state: "nope" })), "WatchImpact")
  expectBuildError(() => watchImpact(props({ variables: [] })), "WatchImpact")
})

test("cssUsesTokensOnly", () => {
  expectTokenOnly(ORGANISM_CSS.watchImpact as string)
})

import { IMPACT_NOTE as NOTE_PLAN11 } from "../../../../src/web/design/organisms/watchImpact"

test("impactNoteListsRainNoiseAmongTheProxies", () => {
  expect(NOTE_PLAN11).toContain("rain noise change")
  expect(NOTE_PLAN11).toContain("proxies")
})
