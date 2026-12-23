import { spawn } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "out");
const FRAMES = path.join(OUT, "frames");
const FPS = 30;
const DURATION = 58;
const TOTAL = FPS * DURATION;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit" });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${code}`))));
  });
}

async function main() {
  await rm(FRAMES, { recursive: true, force: true });
  await mkdir(FRAMES, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: "/usr/local/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--font-render-hinting=none"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    window.__RENDER__ = true;
  });
  await page.goto(`file://${path.join(ROOT, "index.html")}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);

  for (let i = 0; i < TOTAL; i += 1) {
    const t = i / FPS;
    await page.evaluate((time) => window.renderAt(time), t);
    const file = path.join(FRAMES, `frame_${String(i).padStart(5, "0")}.jpg`);
    await page.screenshot({ path: file, type: "jpeg", quality: 92 });
    if (i % 60 === 0) console.log(`frame ${i}/${TOTAL}`);
  }

  await browser.close();

  await run("ffmpeg", [
    "-y",
    "-framerate",
    String(FPS),
    "-i",
    path.join(FRAMES, "frame_%05d.jpg"),
    "-i",
    path.join(OUT, "mix.wav"),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "18",
    "-preset",
    "medium",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    path.join(OUT, "kvant-promo.mp4"),
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
