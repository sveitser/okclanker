// Plays the bugs that were found before, in found.json, and checks rules.ts after each step.
// "#id" picks a switch or an option, "/path/" opens a page, and any other selector is clicked.
import { eventually } from "@antithesishq/bombadil";
import { actions, extract, registerCustomAction } from "@antithesishq/bombadil/browser";
import found from "./found.json";
export * from "./rules.ts";

type Bug = { bug: string; at: string; size?: number[]; do: string[] };
const steps = (found as Bug[]).flatMap(b => [`size ${(b.size ?? [1280, 900]).join(" ")}`, b.at, ...b.do]);

// the page forgets, the tab does not
const step = extract(({ window: w }) => +(w.sessionStorage.getItem("step") ?? 0));
const play = registerCustomAction("play", async (d, w: any, n: number, what: string) => {
  w.sessionStorage.setItem("step", `${n + 1}`);
  if (what.startsWith("size")) return;
  if (what === "reload") return w.location.reload();
  if (what === "back") return w.history.back();
  if (what.startsWith("/")) { w.location.href = what; return; }
  const e = d.querySelector<any>(what);
  if (!e) throw new Error(`${what} is not on ${w.location.pathname}`);
  w.chosen = w.performance.now();
  if (e.tagName === "OPTION") { e.selected = true; e.parentNode.dispatchEvent(new Event("change", { bubbles: true })); } else { e.focus(); e.click(); }
});
const size = extract(({ window: w }) => [w.innerWidth, w.innerHeight]);

export const everything = actions(() => {
  const n = step.current, what = steps[n];
  if (!what) return ["Wait"];
  const [, width, height] = what.split(" ").map(Number);
  return what.startsWith("size") && (size.current[0] !== width || size.current[1] !== height) ? [{ SetViewport: { width, height } }] : [play(n, what)];
});
export const allPlayed = eventually(() => step.current >= steps.length).within(40, "seconds");
