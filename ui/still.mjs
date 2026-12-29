// A page that nobody touches stays as it is: opens random pages in random themes and sizes, does nothing,
// and compares pictures of the screen from the first paint on.
//   node still.mjs chrome|firefox PROGRAM URL [seconds, 30] [seed]
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [kind, program, site, seconds = "30", seed = String(Date.now() % 1e6)] = process.argv.slice(2);
const LATER = [150, 500, 1200, 3000]; // ms after the first picture
const sleep = ms => new Promise(r => setTimeout(r, ms));

let state = Number(seed);
const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = list => list[Math.floor(random() * list.length)];

const profile = mkdtempSync(join(tmpdir(), "still-"));
// scroll bars fade out by themselves in Firefox
writeFileSync(join(profile, "user.js"), ["remote.active-protocols\",1", "network.proxy.type\",0", "widget.gtk.overlay-scrollbars.enabled\",false", "browser.shell.checkDefaultBrowser\",false", "datareporting.policy.dataSubmissionEnabled\",false"].map(p => `user_pref("${p});`).join("\n"));
const args = kind === "firefox" ? ["--headless", "--no-remote", "--profile", profile, "--remote-debugging-port", "0"]
  : ["--headless", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])];
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^https?_proxy$/i.test(k)));
const browser = spawn(program, args, { env, stdio: ["ignore", "ignore", "pipe"] });
const end = async code => { browser.kill(); await sleep(400); rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); };

const address = await new Promise((found, fail) => {
  let said = "";
  browser.stderr.on("data", d => { said += d; const m = said.match(/listening on (ws:\S+)/); if (m) found(kind === "firefox" ? m[1] + "/session" : m[1]); });
  browser.on("exit", () => fail(new Error(`${program} stopped: ${said.slice(-400)}`)));
  setTimeout(() => fail(new Error(`${program} did not start: ${said.slice(-400)}`)), 25000).unref();
});
const socket = new WebSocket(address);
await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
let id = 0;
const open = new Map();
socket.onmessage = m => { const d = JSON.parse(m.data), w = open.get(d.id); if (w) { open.delete(d.id); d.error ? w[1](new Error(JSON.stringify(d.error) + (d.message ?? ""))) : w[0](d.result); } };
const call = (method, params = {}, sessionId) => new Promise((r, j) => { open.set(++id, [r, j]); socket.send(JSON.stringify({ id, method, params, sessionId })); });

/** A new tab: { go, run, shoot, close }. */
async function chromeTab(width, height) {
  const { targetId } = await call("Target.createTarget", { url: "about:blank", newWindow: true });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  return {
    go: url => call("Page.navigate", { url }, sessionId),
    run: async expression => (await call("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result.value,
    shoot: async () => (await call("Page.captureScreenshot", {}, sessionId)).data,
    close: () => call("Target.closeTarget", { targetId }),
  };
}
async function firefoxTab(width, height) {
  const { context } = await call("browsingContext.create", { type: "window" });
  await call("browsingContext.setViewport", { context, viewport: { width, height } });
  return {
    go: url => call("browsingContext.navigate", { context, url, wait: "none" }),
    run: async expression => (await call("script.evaluate", { expression, target: { context }, awaitPromise: false })).result?.value,
    shoot: async () => (await call("browsingContext.captureScreenshot", { context })).data,
    close: () => call("browsingContext.close", { context }),
  };
}
if (kind === "firefox") await call("session.new", { capabilities: {} });

const pages = ["/", "/", "/", ...[...readFileSync(new URL("../out/sitemap.xml", import.meta.url), "utf8").matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map(m => m[1])];
const looks = readFileSync(new URL("../site/page.html", import.meta.url), "utf8").match(/data-look="([^"]+)"/)[1].split(" ");
const until = Date.now() + Number(seconds) * 1000;
let seen = 0, failed = 0;

async function visit() {
  const url = `${site}${pick(pages)}?look=${pick(looks)}&mode=${pick(["light", "dark"])}`, [width, height] = pick([[1280, 900], [768, 1024], [390, 800]]);
  const tab = await (kind === "firefox" ? firefoxTab : chromeTab)(width, height);
  await tab.go(url);
  for (let i = 0; !await tab.run(`location.href!="about:blank"&&performance.getEntriesByName("first-contentful-paint").length>0`).catch(() => false); i++) {
    if (i > 400) throw new Error(`${url} was not painted`);
    await sleep(25);
  }
  const first = await tab.shoot(), start = Date.now();
  for (const at of LATER) {
    await sleep(Math.max(0, start + at - Date.now()));
    const now = await tab.shoot();
    if (now === first) continue;
    failed++;
    const name = `failed/still-${kind}-${createHash("md5").update(url + width).digest("hex").slice(0, 6)}`;
    mkdirSync("failed", { recursive: true });
    writeFileSync(`${name}-first.png`, Buffer.from(first, "base64"));
    writeFileSync(`${name}-later.png`, Buffer.from(now, "base64"));
    console.log(`changed by itself within ${at} ms: ${url} at ${width}x${height}, see ${name}-first.png and -later.png`);
    break;
  }
  seen++;
  await tab.close();
}
try {
  await Promise.all(Array.from({ length: 4 }, async () => { while (Date.now() < until && failed < 3) await visit(); }));
} catch (e) { console.log(`still, ${kind}: ${e.message}`); failed++; }
console.log(`${failed ? "FAILED" : "ok"}: still, ${kind}, ${seen} pages, seed ${seed}`);
await end(failed ? 1 : 0);
