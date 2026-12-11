import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  headless: false,
  channel: "chrome",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera"] });
await context.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
const page = await context.newPage();
page.on("console", (msg) => console.log("console", msg.type(), msg.text()));
page.on("pageerror", (err) => console.log("pageerror", err.message));
await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
await page.locator("#user-login-email").fill("qa.chat.alpha@fightdfear.test");
await page.locator("#user-login-password").fill("DemoPass123!");
await page.getByRole("button", { name: "Sign In" }).click();
const cont = page.getByRole("button", { name: /Continue to Dashboard/i }).or(page.getByRole("link", { name: /Continue to Dashboard/i }));
await Promise.race([page.waitForURL(/dashboard/, { timeout: 30000 }), cont.waitFor({ timeout: 30000 }).then(() => cont.click())]);
await page.waitForURL(/dashboard/, { timeout: 20000 });
await page.goto("http://localhost:3000/dashboard/creator-hub/messages", { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "New Message" }).waitFor();
await page.waitForTimeout(1000);
const media = await page.evaluate(async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const info = stream.getTracks().map((track) => track.kind);
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true, info };
  } catch (error) {
    return { ok: false, name: error.name, message: error.message };
  }
});
console.log("media", media);
await page.getByText("Chat QA Bravo").first().click();
await page.getByRole("button", { name: "Voice call" }).click();
await page.waitForTimeout(2500);
console.log(await page.getByLabel("Call").innerText());
await browser.close();
