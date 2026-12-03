// The inline behaviour of the components, in one string for the page and the gallery: header sort, tabs, slider fields and the
// disclosure that opens for an anchor inside it. No dependency; each piece is delegated from `document`, so markup added later
// (the budget result) needs no wiring.

import { LEVEL_TOGGLE_SCRIPT } from "../levelToggle"
import { DISCLOSURE_SCRIPT } from "./molecules/disclosure"
import { SLIDER_SCRIPT } from "./molecules/sliderField"
import { TABS_SCRIPT } from "./molecules/tabs"
import { TABLE_SORT_SCRIPT } from "./organisms/dataTable"
import { NAV_SPY_SCRIPT } from "./organisms/navRail"
import { THEME_TOGGLE_SCRIPT } from "./theme"

export const COMPONENT_SCRIPT = [
  TABLE_SORT_SCRIPT,
  TABS_SCRIPT,
  SLIDER_SCRIPT,
  DISCLOSURE_SCRIPT,
  THEME_TOGGLE_SCRIPT,
  LEVEL_TOGGLE_SCRIPT,
  NAV_SPY_SCRIPT,
].join("\n")
