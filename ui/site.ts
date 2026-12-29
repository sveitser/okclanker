// Clicks, chooses, resizes and reloads at random, and checks rules.ts after each step.
import { actions, extract, getFingerprint, registerCustomAction, weighted } from "@antithesishq/bombadil/browser";
export * from "./rules.ts";

// Not the built-in actions: just importing them looks at each of the thousands of links of a page, which takes too long.

const onScreen = extract(({ document: d, window: w }) => [...d.querySelectorAll("button,label,summary,input,a")].flatMap(e => {
  const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  if (r.width === 0 || x < 0 || y < 0 || x >= w.innerWidth || y >= w.innerHeight) return [];
  if (e instanceof HTMLAnchorElement && !(e.origin === w.location.origin && e.pathname.endsWith("/"))) return [];
  const top = d.elementFromPoint(x, y);
  return top && (e.contains(top) || top.contains(e)) ? [{ e, point: { x, y }, link: e.tagName === "A" }] : [];
}).slice(0, 80).map(({ e, point, link }) => ({ fingerprint: getFingerprint(e), point, link })));
const click = (link: boolean) => actions(() => onScreen.current.filter(c => c.link === link).map(({ fingerprint, point }) => ({ Click: { fingerprint, point } })));

const menus = (d: Document) => [...d.querySelectorAll("select")].filter(e => e.checkVisibility({ visibilityProperty: true }));
const lists = extract(({ document: d }) => menus(d).map(e => e.options.length));
const choose = registerCustomAction("choose", async (d, w: any, list: number, option: number) => {
  const e = menus(d)[list];
  if (!e) return;
  w.chosen = w.performance.now(); // to the browser this is not input
  e.selectedIndex = option;
  e.dispatchEvent(new Event("change", { bubbles: true }));
});
const choices = actions(() => lists.current.flatMap((n, i) => Array.from({ length: n }, (_, k) => choose(i, k))));

const typing = extract(({ document: d }) => d.activeElement?.matches("search input") ?? false);
const type = actions(() => typing.current ? ["rtx", "m3 max", "opus", "zzz"].map(text => ({ TypeText: { text: { CharSet: [{ Literal: text }] } } as any })) : []);

const scroll = actions(() => [-600, 600].map(y => ({ Scroll: { origin: { x: 100, y: 400 }, delta: { x: 0, y } } })));
const history = extract(s => s.navigationHistory.back.length);
const back = actions(() => history.current > 1 ? ["Back"] : []);
const sizes = actions(() => [[1280, 900], [768, 1024], [390, 800], [360, 740]].map(([width, height]) => ({ SetViewport: { width, height } })));

export const everything = weighted([[15, type], [40, choices], [40, click(false)], [8, click(true)], [6, "Reload"], [4, sizes], [4, scroll], [2, back]]);
