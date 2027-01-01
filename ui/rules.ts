// What must hold on every page after every step.
import { always, type Formula } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";
export { noConsoleErrors, noHttpErrorCodes, noUncaughtExceptions, noUnhandledPromiseRejections } from "@antithesishq/bombadil/browser/defaults/properties";

/** `find` lists what is wrong on the page as it is now. */
function never(find: (d: HTMLDocument, w: any) => string[]): Formula {
  const wrong = extract(({ document: d, window: w }) => d.querySelector("main") ? find(d, w).slice(0, 8) : []);
  return always(() => wrong.current.length === 0);
}
const seen = (e: Element) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
const text = (e: Element) => (e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
const look = (d: Document) => [d.documentElement.dataset.look, ...[...d.querySelectorAll<HTMLInputElement>("#looks input:checked")].map(e => e.value)].join();
const all = (d: ParentNode, q: string) => [...d.querySelectorAll<HTMLElement>(q)].filter(seen);

/** Choosing something must not move the switches or the chart. A hidden switch keeps its place, so it counts too. */
export const nothingJumps = never((d, w) => {
  const now: Record<string, string> = {};
  const add = (e: Element, name: string) => {
    const r = e.getBoundingClientRect();
    now[name] = [r.x + w.scrollX, r.y + w.scrollY, r.width].map(Math.round).join(" ");
  };
  [...d.querySelectorAll(".ctl>*")].filter(e => e.checkVisibility()).forEach((e, i) => add(e, `${i} ${text(e.querySelector("span,legend") ?? e)}`));
  all(d, ".plot").slice(0, 1).forEach(e => add(e, "chart"));
  // another size or theme does move things, and so do unfolding something and a longer legend
  const kind = d.fonts.status === "loaded" ? `${w.innerWidth} ${w.innerHeight} ${look(d)} ${d.querySelectorAll("details[open]").length} ${[...d.querySelectorAll("#families input:checked")].map(e => e.id)}` : "";
  const before = w.places;
  w.places = { kind, now };
  if (!kind || before?.kind !== kind) return [];
  return [...new Set([...Object.keys(before.now), ...Object.keys(now)])].filter(k => before.now[k] !== now[k]).map(k => `${k}: ${before.now[k]} → ${now[k]}`);
});

/** A page is painted once: nothing shifts by itself afterwards. */
export const noShiftOnLoad = never((d, w) => {
  if (!w.shifts) {
    w.shifts = [];
    w.shiftLook = `${look(d)} ${w.innerWidth}`;
    new w.PerformanceObserver((l: any) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput && !(e.startTime - w.chosen < 600)) w.shifts.push(`${e.value.toFixed(4)} ${e.sources.map((s: any) => s.node ? `${s.node.nodeName}.${s.node.className ?? ""} ${text(s.node)} ${s.previousRect.y}→${s.currentRect.y}` : "?").join(", ")}`);
    }).observe({ type: "layout-shift", buffered: true });
  }
  // another theme or size does move things
  w.changedLook ||= `${look(d)} ${w.innerWidth}` !== w.shiftLook;
  return w.changedLook ? [] : w.shifts;
});

/** It is painted complete: its styles, fonts and pictures came before that, and so did the page itself. */
export const nothingLate = never((d, w) => {
  const paint = w.performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
  w.firstLook ??= look(d);
  w.changed ||= look(d) !== w.firstLook; // another theme brings its own
  if (!paint || w.changed) return [];
  return w.performance.getEntriesByType("resource").filter((e: any) => /\.(css|woff2|svg)/.test(e.name) && !e.name.endsWith("/icon.svg") && e.responseEnd > paint)
    .map((e: any) => `${e.name} ${Math.round(e.responseEnd)} ms, painted at ${Math.round(paint)} ms`);
});
export const paintedWhole = never(d => {
  const mark = d.querySelector("body > #shown"), after = mark?.nextElementSibling;
  // the theme buttons too: until the kept one is pressed the page is in Arcade
  return mark && (!after || after.matches(".found,script")) && d.querySelector("link[rel=expect][blocking=render][href='#shown']") ? [] : ["it can be painted before it is complete"];
});

/** What is open lies on top of everything else. */
export const openIsOnTop = never((d, w) => all(d, ".found,:popover-open").flatMap(e => {
  const r = e.getBoundingClientRect(), over = new Set<string>();
  // not at its corners, which are round in some themes
  for (let y = Math.max(r.y, 0) + 8; y < Math.min(r.bottom, w.innerHeight) - 8; y += 12)
    for (let x = Math.max(r.x, 0) + 8; x < Math.min(r.right, w.innerWidth) - 8; x += 20) {
      const top = d.elementFromPoint(x, y);
      // the row of links stays on top when the page is scrolled, and so does what was opened later
      // while one page fades into the next, all there is to hit is the root
      if (top && top !== d.documentElement && !e.contains(top) && !top.closest("nav,[popover]")) over.add(`${top.nodeName}.${top.getAttribute("class") ?? ""}`);
    }
  return over.size ? [`${e.id} is covered by ${[...over].slice(0, 4).join(", ")}`] : [];
}));

/** The page itself clips what is too wide, so that would be cut off without a way to reach it. */
export const fitsTheScreen = never((d, w) => {
  const width = d.documentElement.clientWidth;
  return all(d, d.documentElement.scrollWidth > width ? "body *" : "nav *,h1,h2,.ctl *,.legend *,.plot,p").filter(e => e.getBoundingClientRect().right + w.scrollX > width + 1 && !e.closest(".scroll,[popover],search")).slice(0, 5).map(e => `${e.nodeName}.${e.className} ${text(e)} reaches ${Math.round(e.getBoundingClientRect().right)} of ${width}`);
});
export const noClippedLabels = never(d => all(d, "button,.seg span,nav a").filter(e => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map(text));
/** Links people asked for at the top of every page. */
export const topLinks = never(d => ["/devices/", "/tasks/", "/models/", "/compare/", "/confidential/", "/#measure"].filter(to => !all(d, `nav a[href="${to}"]`).length).map(to => `${to} is not linked at the top`));
export const switchesApart = never(d => {
  const list = all(d, ".ctl>*").map(e => ({ e, r: e.getBoundingClientRect() }));
  return list.flatMap((a, i) => list.slice(i + 1).filter(b => a.r.x < b.r.right - 1 && b.r.x < a.r.right - 1 && a.r.y < b.r.bottom - 1 && b.r.y < a.r.bottom - 1).map(b => `${text(a.e)} over ${text(b.e)}`));
});

export const oneChart = never(d => {
  const n = all(d, ".plot").length;
  return d.querySelector(".chartbox,.rigbox") && n !== 1 ? [`${n} charts`] : [];
});
/** Without a line, a dot or a message a chart says nothing. Whoever takes away all families may get that. */
export const chartNotEmpty = never(d => !d.querySelector("#families input:checked") ? [] : all(d, ".plot").filter(c => !all(c, "a,.q,.pt,p").length).map(() => "empty chart"));
export const noEmptyList = never(d => all(d, ".listbox,.rigbox").filter(l => l.querySelector("tr.r") && !all(l, "tr.r,.w").some(e => e.getBoundingClientRect().height > 4)).filter(l => !/matches/.test(getComputedStyle(l.querySelector("tr.r")!.closest("table")!, "::after").content)).map(text));

/** The theme that was picked is still there after loading the page again. */
export const themeStays = never((d, w) => {
  const kept = w.localStorage.getItem("okclanker_look"), look = d.documentElement.dataset.look;
  const off = kept && kept !== look && !w.location.search;
  w.offSince = off ? w.offSince ?? w.performance.now() : undefined;
  // one picked on this page may take a moment to arrive
  const picked = d.querySelectorAll("link[href*='/looks/']:not(noscript *)").length > 1;
  return off && (!picked || w.performance.now() - w.offSince > 1500) ? [`${kept} was picked, ${look} is shown`] : [];
});

/** Adding something outside the chart must not make the browser style the chart again, as a rule that asks for a pressed button from the top of the page does. */
export const noRestyle = never((d, w) => {
  if (w.asked) return [];
  w.asked = true;
  const css = [...d.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } });
  return css.map(r => (r as CSSStyleRule).selectorText ?? "").filter(s => /(:root|html|body)[^ >]*:has\(/.test(s)).slice(0, 3);
});
