import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dir = new URL("extension/icons/", import.meta.url);
await mkdir(dir, {recursive: true});
const svg = await readFile(new URL("mark.svg", import.meta.url), "utf8");
const browser = await chromium.launch({ channel: "chromium", executablePath: process.env.BROWSER_PATH });
try {
  const page = await browser.newPage();
  await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:auto}</style>' + svg);
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({width: size, height: size});
    await page.screenshot({path: fileURLToPath(new URL(size + ".png", dir)), omitBackground: true});
  }
} finally {
  await browser.close();
}
