import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve("artifacts/creator-hub-chat");
const browser = await chromium.launch({
  headless: false,
  channel: "chrome",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});

async function pageFromState(file) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["microphone", "camera"],
    storageState: path.join(outDir, file),
  });
  await context.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") console.log(file, msg.type(), msg.text());
  });
  page.on("pageerror", (err) => console.log(file, "pageerror", err.message));
  await page.goto("http://localhost:3000/dashboard/creator-hub/messages", { waitUntil: "domcontentloaded" });
  await page.getByText("Chat QA").first().waitFor({ timeout: 15000 });
  return page;
}

const alpha = await pageFromState("qa.chat.alpha.json");
const bravo = await pageFromState("qa.chat.bravo.json");
await alpha.getByText("Chat QA Bravo").first().click();
await bravo.getByText("Chat QA Alpha").first().click();
await alpha.getByRole("button", { name: "Video call", exact: true }).click();
await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).waitFor({ timeout: 10000 });
await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).click();
await bravo.waitForTimeout(1500);
console.log("after accept", await bravo.getByRole("dialog", { name: "Call" }).innerText().catch(() => "no dialog"));
console.log("accept buttons", await bravo.getByRole("button", { name: "Accept" }).count());
for (let i = 0; i < 8; i += 1) {
  await alpha.waitForTimeout(1000);
  const alphaDialog = await alpha.getByRole("dialog", { name: "Call" }).innerText().catch(() => "no dialog");
  const bravoDialog = await bravo.getByRole("dialog", { name: "Call" }).innerText().catch(() => "no dialog");
  const media = await alpha.evaluate(() => [...document.querySelectorAll("video")].map((video) => ({
    paused: video.paused,
    width: video.videoWidth,
    height: video.videoHeight,
    tracks: video.srcObject instanceof MediaStream ? video.srcObject.getTracks().map((track) => `${track.kind}:${track.readyState}`) : [],
  })));
  console.log(JSON.stringify({ i, alphaDialog, bravoDialog, media }));
}
await alpha.screenshot({ path: path.join(outDir, "video-diagnose.png") });
await browser.close();
