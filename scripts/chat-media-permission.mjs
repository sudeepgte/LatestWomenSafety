import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  headless: false,
  channel: "chrome",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ permissions: ["microphone", "camera"] });
await context.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
const page = await context.newPage();
await page.goto("http://localhost:3000/login");
const result = await page.evaluate(async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    const info = stream.getTracks().map((track) => ({ kind: track.kind, label: track.label, state: track.readyState }));
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true, info };
  } catch (error) {
    return { ok: false, name: error.name, message: error.message };
  }
});
console.log(JSON.stringify(result, null, 2));
await browser.close();
