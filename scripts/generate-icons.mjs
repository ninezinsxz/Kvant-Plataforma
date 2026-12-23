import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const svg = fs.readFileSync(path.resolve("public/logo.svg"));
const outDirs = ["public/icons", "build", "resources"];
for (const dir of outDirs) fs.mkdirSync(dir, { recursive: true });

const sizes = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/icons/icon-1024.png", 1024],
  ["build/icon.png", 1024],
  ["resources/icon.png", 1024],
  ["resources/splash.png", 2732],
];

for (const [file, size] of sizes) {
  if (file.endsWith("splash.png")) {
    const icon = await sharp(svg).resize(720, 720).png().toBuffer();
    await sharp({
      create: { width: size, height: size, channels: 4, background: "#07090c" },
    })
      .composite([{ input: icon, gravity: "center" }])
      .png()
      .toFile(file);
  } else {
    await sharp(svg).resize(size, size).png().toFile(file);
  }
}

console.log("Ícones da Kvant gerados.");
