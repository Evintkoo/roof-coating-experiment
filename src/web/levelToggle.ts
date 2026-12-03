// Plan 10 FR-9, R44: the reading level of the page, High level or Technical. The choice lives in `data-level` on <html> and in
// localStorage under one namespaced key; storage may throw or hold anything and the page is then simply High level. Content marked
// `data-level-only="high"` or `"technical"` is shown by CSS alone, so the default works without script. Strings only: browser and Node safe.
import { cls, tag } from "./design/html"

export const LEVELS = ["high", "technical"] as const
export type Level = (typeof LEVELS)[number]
export const LEVEL_KEY = "spandek:level"
export const LEVEL_EVENT = "spandek-level"

/** A stored or typed value to a level: anything but the exact word "technical" is the default, high. */
export const normaliseLevel = (raw: unknown): Level =>
  raw === "technical" ? "technical" : "high"

/** Runs in <head> before the first paint. */
export const LEVEL_INIT_SCRIPT = `(function(){var l="high";try{var s=localStorage.getItem("${LEVEL_KEY}");if(s==="technical")l="technical"}catch(e){}document.documentElement.setAttribute("data-level",l)})();`

/** Delegated click handler plus the pressed-state sync; fires `${LEVEL_EVENT}` on `document`. */
export const LEVEL_TOGGLE_SCRIPT = `(function(){var root=document.documentElement;function cur(){return root.getAttribute("data-level")==="technical"?"technical":"high"}function sync(){var g=document.getElementById("level-toggle");if(!g)return;var b=g.querySelectorAll("[data-level-set]");for(var i=0;i<b.length;i++){b[i].setAttribute("aria-pressed",b[i].getAttribute("data-level-set")===cur()?"true":"false")}}document.addEventListener("click",function(e){var t=e.target;var b=t&&t.closest?t.closest("[data-level-set]"):null;if(!b)return;var n=b.getAttribute("data-level-set")==="technical"?"technical":"high";root.setAttribute("data-level",n);try{localStorage.setItem("${LEVEL_KEY}",n)}catch(x){}sync();document.dispatchEvent(new CustomEvent("${LEVEL_EVENT}",{detail:n}))});sync()})();`

const LABEL: Record<Level, string> = {
  high: "High level",
  technical: "Technical",
}

/** The one control: a group of two buttons, High level pressed in the markup so the default holds without script. */
export function levelToggle(): string {
  const btn = (l: Level): string =>
    tag(
      "button",
      {
        type: "button",
        class: cls("tv-button", "tv-button--ghost", "tv-level__btn"),
        "data-level-set": l,
        "aria-pressed": l === "high",
      },
      LABEL[l],
    )
  return tag(
    "div",
    {
      class: "tv-level",
      id: "level-toggle",
      role: "group",
      "aria-label": "Reading level",
    },
    LEVELS.map(btn).join(""),
  )
}
