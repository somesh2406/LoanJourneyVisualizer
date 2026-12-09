// Measures pan performance of the showcase (dev tool, not shipped).
// Usage: npm run build && npx vite preview --port 5176, then: npm run perf -- "http://127.0.0.1:5176/?scenario=completed"
import { chromium } from '@playwright/test';
const url = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
await page.addInitScript(() => {
  window.__lt = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(e.duration))).observe({ type: 'longtask', buffered: true });
});
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.locator('.ljv-node').first().waitFor();
const loadMs = Date.now() - t0;
const nodes = await page.locator('.ljv-node').count();
const paths = await page.locator('.ljv-link').count();
await page.waitForTimeout(800);
const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
await page.evaluate(() => (window.__lt = []));
const f = await page.locator('.ljv-frame').boundingBox();
await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2);
// frame pacing during 2 s of continuous panning
await page.evaluate(() => { window.__frames = []; let last = performance.now(); const tick = (t) => { window.__frames.push(t - last); last = t; if (window.__frames.length < 2000) window.__raf = requestAnimationFrame(tick); }; window.__raf = requestAnimationFrame(tick); });
const tp = Date.now();
while (Date.now() - tp < 2000) { await page.mouse.wheel(14, 6); }
await page.keyboard.down('Control');
for (let i = 0; i < 20; i++) await page.mouse.wheel(0, i < 10 ? -60 : 60);
await page.keyboard.up('Control');
await page.waitForTimeout(400);
const frames = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__frames.slice(1); });
const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const lt = await page.evaluate(() => window.__lt);
frames.sort((a, b) => a - b);
const pct = (p) => frames[Math.floor(frames.length * p)]?.toFixed(1);
console.log(JSON.stringify({ loadMs, nodes, paths, frames: frames.length, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), over50ms: frames.filter((x) => x > 50).length, longTasksDuringPan: lt.length, scriptMsDuringPan: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000), layoutMsDuringPan: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000), recalcStyleMsDuringPan: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000), domNodes: m1.Nodes, jsHeapMB: +(m1.JSHeapUsedSize / 1e6).toFixed(1) }, null, 1));
await browser.close();
