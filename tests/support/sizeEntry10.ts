// Everything the page would bundle for plans 07 to 10: the plan 09 entry plus the Impact panel and the reading level toggle.
import "./sizeEntry09"
import { mountImpactPanel } from "../../src/web/anim/impactPanel"
import { LEVEL_TOGGLE_SCRIPT } from "../../src/web/levelToggle"

Object.assign(window, { mountImpactPanel, LEVEL_TOGGLE_SCRIPT })
