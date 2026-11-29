// Renders pfp.html into pfp.gif (256x256, 2.5s loop) + pfp-still.png.
// Run from this folder: node render.mjs   (needs playwright + ffmpeg)
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = fileURLToPath(new URL(".", import.meta.url));
const FPS = 20;
const SECONDS = 2.5;
const FRAMES = Math.round(FPS * SECONDS);

const dir = mkdtempSync(join(tmpdir(), "pfp-"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
await page.goto("file://" + join(here, "pfp.html"));

for (let i = 0; i < FRAMES; i++) {
  await page.evaluate((t) => window.drawFrame(t), i / FRAMES);
  await page.locator("#pfp").screenshot({ path: join(dir, `f${String(i).padStart(3, "0")}.png`) });
}
await page.evaluate(() => window.drawFrame(0));
await page.locator("#pfp").screenshot({ path: join(here, "pfp-still.png") });
await browser.close();

const out = join(here, "pfp.gif");
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(dir, "f%03d.png"),
  "-filter_complex", "[0:v]split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none",
  "-loop", "0", out,
]);
rmSync(dir, { recursive: true, force: true });
console.log(`pfp.gif ${FRAMES} frames, ${(statSync(out).size / 1024).toFixed(1)} KB`);
