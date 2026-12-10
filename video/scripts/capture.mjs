// Plays the real flow with two isolated participants and saves screenshots for the video.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const OUT = new URL("../captures/", import.meta.url);
// Hide the dev badge; extra padding lets short feeds scroll to the top.
const HIDE_DEV = "nextjs-portal { display: none !important; } body { padding-bottom: 100vh; }";

const browser = await chromium.launch();
const desk = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
const phone = await (
  await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
).newPage();
const meta = {};
const logs = [];
for (const [who, pg] of [["desk", desk], ["phone", phone]]) {
  pg.on("console", (m) => m.type() !== "log" && logs.push(`${who} ${m.type()}: ${m.text()}`));
  pg.on("websocket", (ws) => ws.on("close", () => logs.push(`${who} websocket closed`)));
}

async function shot(page, name, target) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: new URL(`${name}.png`, OUT).pathname });
  if (target) {
    const b = await target.boundingBox();
    meta[name] = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
}

async function enter(page, name) {
  await page.goto(APP);
  await page.addStyleTag({ content: HIDE_DEV });
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Enter the room" }).click();
  await page.getByRole("heading", { name: "Live feed" }).waitFor();
  await page.waitForFunction(() => document.querySelector("[role=status]")?.textContent === "Live", null, { timeout: 20000 });
  await page.addStyleTag({ content: HIDE_DEV });
}

const toFeed = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('[aria-label="Live feed"]');
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: "instant" });
  });

await mkdir(OUT, { recursive: true });
await Promise.all([enter(desk, "Minji"), enter(phone, "Jun")]);
const TITLE = "Realtime events not reaching my Next.js client";

await shot(desk, "desk-home");
await toFeed(phone);
await shot(phone, "phone-feed-before");

await desk.getByRole("button", { name: "I need help" }).first().click();
await desk.getByLabel("Title").fill(TITLE);
await desk.getByLabel(/Details/).fill("Postgres Changes subscribe fine, but no events arrive. Probably RLS or grants?");
await desk.getByLabel(/Where to find you/).fill("Table 12, by the coffee bar");
const publish = desk.getByRole("button", { name: "Publish" });
await shot(desk, "desk-form", publish);
await publish.click();

// Target the new post by id; older runs may have left posts with the same title.
const mine = desk.locator('[id^="post-"]', { has: desk.getByText("(you)") });
await mine.waitFor();
const postId = await mine.getAttribute("id");
const card = phone.locator(`#${postId} article`);
await card.waitFor({ timeout: 15000 });
await card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
await toFeed(desk);
await shot(desk, "desk-posted");
const help = card.getByRole("button", { name: "I can help" });
await shot(phone, "phone-feed-new", help);

await help.click();
await card.getByText("Request sent").waitFor();
await shot(phone, "phone-requested");

const accept = desk.getByRole("button", { name: "Accept" });
try {
  await accept.waitFor({ timeout: 15000 });
} catch (err) {
  await desk.screenshot({ path: new URL("debug-desk.png", OUT).pathname });
  console.error("status:", await desk.locator("[role=status]").textContent(), "\n" + logs.join("\n"));
  throw err;
}
await shot(desk, "desk-incoming", accept);
await accept.click();

await desk.getByText("Go find Jun").waitFor();
await phone.getByText("Go find Minji").waitFor({ timeout: 15000 });
await phone.waitForTimeout(5500); // let the toast clear
await shot(desk, "desk-connected");
await shot(phone, "phone-connected");

// Close the post so later runs start from a clean feed.
await desk.keyboard.press("Escape");
const own = desk.locator(`#${postId}`);
await own.getByRole("button", { name: "Close", exact: true }).click();
await own.getByRole("button", { name: "Close post" }).click();
await own.waitFor({ state: "detached" });

await writeFile(new URL("meta.json", OUT), JSON.stringify(meta, null, 2));
await browser.close();
console.log("captured:", Object.keys(meta).length, "tap targets");
