// Plan 10 Task 5a, FR-9, F9: the reading-level switch. Pure strings and markup here; the behaviour in a real page (storage, click,
// no recompute) is pinned by tests/qa/regression/impact-tab.test.ts in Chrome.
import { expect, test } from "bun:test"
import {
  LEVEL_EVENT,
  LEVEL_INIT_SCRIPT,
  LEVEL_KEY,
  LEVEL_TOGGLE_SCRIPT,
  LEVELS,
  levelToggle,
  normaliseLevel,
} from "../../src/web/levelToggle"
import { elementsOf, expectSheet } from "../support/designComponents"

test("sheetEntryExistsBeforeTheCode", () => {
  expectSheet("R44 LevelToggle", ["high", "technical"])
})

test("garbageStoredValueFallsBackToHigh", () => {
  expect(normaliseLevel("technical")).toBe("technical")
  expect(normaliseLevel("high")).toBe("high")
  for (const bad of [
    null,
    undefined,
    "",
    "expert",
    "TECHNICAL",
    "<script>",
    3,
    {},
  ])
    expect(normaliseLevel(bad)).toBe("high")
  expect([...LEVELS]).toEqual(["high", "technical"])
})

test("defaultHighWithoutScript", async () => {
  const els = await elementsOf(levelToggle())
  const group = els.find((e) => e.attrs.id === "level-toggle")
  expect(group?.attrs.role).toBe("group")
  expect(group?.attrs["aria-label"]).toBe("Reading level")
  const btns = els.filter((e) => e.tag === "button")
  expect(btns.map((b) => b.attrs["data-level-set"])).toEqual([
    "high",
    "technical",
  ])
  expect(btns.map((b) => b.attrs["aria-pressed"])).toEqual(["true", "false"])
  expect(btns.every((b) => b.attrs.type === "button")).toBe(true)
})

test("scriptsAreValidAndHaveNoNetworkNoEval", () => {
  for (const s of [LEVEL_INIT_SCRIPT, LEVEL_TOGGLE_SCRIPT]) {
    expect(() => new Function(s)).not.toThrow()
    for (const bad of [
      "fetch(",
      "XMLHttpRequest",
      "eval(",
      "http:",
      "https:",
      "import(",
    ])
      expect(s).not.toContain(bad)
  }
  expect(LEVEL_INIT_SCRIPT).toContain(LEVEL_KEY)
  expect(LEVEL_TOGGLE_SCRIPT).toContain(LEVEL_EVENT)
  expect(LEVEL_KEY).toBe("spandek:level")
})
