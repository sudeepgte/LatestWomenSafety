import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve("artifacts/creator-hub-chat");
fs.mkdirSync(outDir, { recursive: true });
const results = [];
const note = (name, status, detail = "") => {
  results.push({ name, status, detail });
  console.log(`${status} ${name}${detail ? ` — ${detail}` : ""}`);
};

async function login(context, email) {
  const statePath = path.join(outDir, `${email.split("@")[0]}.json`);
  if (fs.existsSync(statePath)) {
    const restored = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ["microphone", "camera"],
      storageState: statePath,
    });
    await restored.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
    const page = await restored.newPage();
    await page.goto("http://localhost:3000/dashboard/creator-hub/messages", { waitUntil: "domcontentloaded" });
    if (!page.url().includes("/login")) return page;
    await restored.close();
  }
  const page = await context.newPage();
  await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await page.locator("#user-login-email").waitFor();
  await page.waitForTimeout(500);
  await page.locator("#user-login-email").click();
  await page.locator("#user-login-email").fill(email);
  await page.locator("#user-login-password").fill("DemoPass123!");
  await page.waitForTimeout(200);
  if ((await page.locator("#user-login-email").inputValue()) !== email) {
    await page.locator("#user-login-email").fill(email);
    await page.locator("#user-login-password").fill("DemoPass123!");
  }
  await page.getByRole("button", { name: "Sign In" }).click();
  try {
    const continueButton = page.getByRole("button", { name: /Continue to Dashboard/i }).or(page.getByRole("link", { name: /Continue to Dashboard/i }));
    await Promise.race([
      page.waitForURL(/dashboard/, { timeout: 30000 }),
      continueButton.waitFor({ timeout: 30000 }).then(() => continueButton.click()),
    ]);
    await page.waitForURL(/dashboard/, { timeout: 20000 });
    await context.storageState({ path: path.join(outDir, `${email.split("@")[0]}.json`) });
  } catch (error) {
    await page.screenshot({ path: path.join(outDir, `login-fail-${email.split("@")[0]}.png`) });
    const text = await page.locator("body").innerText();
    throw new Error(`Login failed for ${email} at ${page.url()}: ${text.slice(0, 400)}`);
  }
  return page;
}

async function openMessages(page) {
  await page.goto("http://localhost:3000/dashboard/creator-hub/messages", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Messages" }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
}

const browser = await chromium.launch({
  headless: false,
  channel: "chrome",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});

const alphaCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera"] });
const bravoCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera"] });
const charlieCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera"] });
await alphaCtx.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
await bravoCtx.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });
await charlieCtx.grantPermissions(["microphone", "camera"], { origin: "http://localhost:3000" });

try {
  const alpha = await login(alphaCtx, "qa.chat.alpha@fightdfear.test");
  const bravo = await login(bravoCtx, "qa.chat.bravo@fightdfear.test");
  const charlie = await login(charlieCtx, "qa.chat.charlie@fightdfear.test");
  note("login three QA members", "pass");

  await openMessages(alpha);
  await alpha.screenshot({ path: path.join(outDir, "desktop-inbox.png"), fullPage: true });
  await openMessages(bravo);
  await openMessages(charlie);

  await alpha.getByRole("button", { name: "New Message" }).click();
  await alpha.getByPlaceholder("Search members").fill("Chat QA Bravo");
  await alpha.locator(".fixed").getByRole("button", { name: /Chat QA Bravo/ }).click();
  await alpha.getByPlaceholder("Write a message...").waitFor({ timeout: 15000 });
  note("start direct conversation", "pass");

  const first = `Hello Bravo ${Date.now()}`;
  await alpha.getByPlaceholder("Write a message...").fill(first);
  await alpha.getByRole("button", { name: "Send message" }).click();
  await alpha.getByText(first).waitFor({ timeout: 10000 });
  note("send message", "pass");

  await bravo.waitForTimeout(1500);
  const bravoHas = await bravo.getByText("Chat QA Alpha").count();
  if (!bravoHas) {
    await bravo.reload();
    await bravo.waitForTimeout(1000);
  }
  await bravo.getByText("Chat QA Alpha").first().click();
  try {
    await bravo.locator("[id^='msg-']").filter({ hasText: first }).waitFor({ timeout: 8000 });
    note("receive message without refresh", "pass");
  } catch (error) {
    note("receive message without refresh", "fail", error instanceof Error ? error.message : "missing");
  }
  await bravo.screenshot({ path: path.join(outDir, "active-direct.png") });

  await alpha.getByPlaceholder("Write a message...").fill("Typing check");
  await bravo.waitForTimeout(700);
  const typing = await bravo.getByText(/typing/i).count();
  note("typing indicator", typing ? "pass" : "fail", typing ? "visible" : "not observed");
  await alpha.getByPlaceholder("Write a message...").fill("");

  await alpha.getByRole("button", { name: "Add emoji" }).click();
  await alpha.screenshot({ path: path.join(outDir, "emoji-picker.png") });
  await alpha.getByRole("button", { name: "😂" }).first().click();
  const emojiValue = await alpha.getByPlaceholder("Write a message...").inputValue();
  note("emoji insertion", emojiValue.includes("😂") ? "pass" : "fail", emojiValue);
  await alpha.getByPlaceholder("Write a message...").fill("");
  await alpha.keyboard.press("Escape");

  const bubble = (text) => alpha.locator("[id^='msg-']").filter({ hasText: text }).last();
  await bubble(first).hover();
  await bubble(first).getByRole("button", { name: "React" }).click({ force: true });
  await bubble(first).getByRole("button", { name: "🔥" }).waitFor({ timeout: 5000 });
  await alpha.screenshot({ path: path.join(outDir, "message-reactions.png") });
  await bubble(first).getByRole("button", { name: "🔥" }).click();
  await alpha.waitForTimeout(800);
  note("message reaction", (await bubble(first).getByText("🔥").count()) ? "pass" : "fail");

  await bubble(first).hover();
  await bubble(first).getByRole("button", { name: "Reply" }).click();
  await alpha.screenshot({ path: path.join(outDir, "message-reply.png") });
  await alpha.getByPlaceholder("Write a message...").fill("Reply from alpha");
  await alpha.getByRole("button", { name: "Send message" }).click();
  await alpha.locator("[id^='msg-']").filter({ hasText: "Reply from alpha" }).last().waitFor({ timeout: 8000 });
  note("reply to message", "pass");

  const latestReply = alpha.locator("[id^='msg-']").filter({ has: alpha.getByText("Reply from alpha", { exact: true }) }).last();
  await latestReply.hover();
  await latestReply.getByRole("button", { name: "More" }).click();
  await alpha.screenshot({ path: path.join(outDir, "message-edit-delete.png") });
  await latestReply.getByRole("button", { name: "Edit message" }).click();
  await alpha.getByPlaceholder("Write a message...").fill("Reply from alpha edited");
  await alpha.getByRole("button", { name: "Send message" }).click();
  await alpha.locator("[id^='msg-']").filter({ has: alpha.getByText("Reply from alpha edited", { exact: true }) }).last().waitFor({ timeout: 8000 });
  await alpha.getByText("Editing message").waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
  note("edit message", (await alpha.getByText("Edited").count()) ? "pass" : "fail");
  if (await alpha.getByRole("button", { name: "Stop" }).count()) {
    await alpha.getByRole("button", { name: "Stop" }).click();
    await alpha.getByRole("button", { name: "Delete" }).click().catch(() => {});
  }

  const forwardText = `Forward me ${Date.now()}`;
  if (await alpha.getByRole("button", { name: "Cancel reply" }).count()) {
    await alpha.getByRole("button", { name: "Cancel reply" }).click();
  }
  await alpha.getByPlaceholder("Write a message...").fill(forwardText);
  await alpha.getByRole("button", { name: "Send message" }).click();
  try {
    await alpha.locator("[id^='msg-']").filter({ hasText: forwardText }).waitFor({ timeout: 8000 });
  } catch (error) {
    await alpha.screenshot({ path: path.join(outDir, "forward-send-failure.png") });
    throw new Error(`Forward source message missing. Composer: ${await alpha.getByPlaceholder("Write a message...").inputValue()} Body: ${(await alpha.locator("body").innerText()).slice(-500)}`);
  }
  await bubble(forwardText).scrollIntoViewIfNeeded();
  await bubble(forwardText).hover();
  await bubble(forwardText).getByRole("button", { name: "More" }).click({ force: true });
  await alpha.getByRole("button", { name: "Forward", exact: true }).click();
  const forwardTarget = alpha.getByRole("button", { name: "Chat QA Alpha" });
  note("forward dialog", (await alpha.getByText("Forward message").count()) ? "pass" : "fail");
  const groupTarget = alpha.locator(".fixed").getByRole("button", { name: "QA Chat Circle" });
  if (await groupTarget.count()) {
    await groupTarget.first().click();
    await alpha.waitForTimeout(700);
    note("forward message", "pass");
  } else {
    await alpha.getByRole("button", { name: "Cancel" }).click();
    note("forward message", "fail", "no group target yet");
  }

  const hideText = `Hide me ${Date.now()}`;
  await alpha.getByPlaceholder("Write a message...").fill(hideText);
  await alpha.getByRole("button", { name: "Send message" }).click();
  await alpha.getByText(hideText).waitFor({ timeout: 8000 });
  await bubble(hideText).hover();
  await bubble(hideText).getByRole("button", { name: "More" }).click();
  await alpha.getByRole("button", { name: "Delete for me" }).click();
  await alpha.waitForTimeout(700);
  note("delete for me", (await alpha.locator("[id^='msg-']").filter({ hasText: hideText }).count()) ? "fail" : "pass");
  await bravo.waitForTimeout(800);
  note("delete for me stays visible to recipient", (await bravo.getByText(hideText).count()) ? "pass" : "fail");

  const unsendText = `Unsend me ${Date.now()}`;
  await alpha.getByPlaceholder("Write a message...").fill(unsendText);
  await alpha.getByRole("button", { name: "Send message" }).click();
  await alpha.getByText(unsendText).waitFor({ timeout: 8000 });
  await bubble(unsendText).hover();
  await bubble(unsendText).getByRole("button", { name: "More" }).click();
  await alpha.getByRole("button", { name: "Unsend", exact: true }).click();
  await alpha.waitForTimeout(800);
  note("unsend message", (await alpha.getByText("This message was unsent.").count()) ? "pass" : "fail");

  await alpha.getByRole("button", { name: "Record voice message" }).click();
  await alpha.waitForTimeout(1500);
  const stop = alpha.getByRole("button", { name: "Stop" });
  if (await stop.count()) {
    await stop.click();
    await alpha.waitForTimeout(500);
    await alpha.screenshot({ path: path.join(outDir, "voice-preview.png") });
    await alpha.getByRole("button", { name: "Send message" }).click();
    await alpha.waitForTimeout(1500);
    await alpha.screenshot({ path: path.join(outDir, "voice-message.png") });
    await alpha.waitForTimeout(1500);
    note("voice message", (await alpha.getByLabel("Play voice message").count()) ? "pass" : "fail", await alpha.locator("body").innerText().then((text) => text.includes("Upload") ? "upload rejected" : ""));
    if (await alpha.getByRole("button", { name: "Delete" }).count()) {
      await alpha.getByRole("button", { name: "Delete" }).click().catch(() => {});
    }
  } else {
    note("voice message", "fail", "recording did not start");
    await alpha.screenshot({ path: path.join(outDir, "voice-failure.png") });
  }

  await alpha.getByRole("button", { name: "Conversation options" }).click();
  await alpha.getByRole("button", { name: "Mute for 1 hour" }).click();
  await alpha.waitForTimeout(500);
  note("mute conversation", "pass");
  await alpha.getByRole("button", { name: "Conversation options" }).click();
  await alpha.getByRole("button", { name: "Unmute" }).click();

  await alpha.getByRole("button", { name: "Conversation details" }).click();
  await alpha.getByPlaceholder("Search in conversation").fill("Hello Bravo");
  await alpha.getByRole("button", { name: "Search", exact: true }).click();
  await alpha.waitForTimeout(600);
  note("conversation search", (await alpha.getByText("Hello Bravo").count()) ? "pass" : "fail");
  await alpha.screenshot({ path: path.join(outDir, "conversation-details.png") });

  await alpha.getByRole("button", { name: "Voice call" }).click();
  await alpha.waitForTimeout(1500);
  await alpha.screenshot({ path: path.join(outDir, "outgoing-voice-call.png") });
  const outgoing = await alpha.getByText(/Calling|Ringing|Voice/i).count();
  note("outgoing voice call UI", outgoing ? "pass" : "fail");
  try {
    await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).waitFor({ timeout: 8000 });
    await bravo.screenshot({ path: path.join(outDir, "incoming-voice-call.png") });
    note("incoming voice call", "pass");
    await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).click();
    await alpha.getByText("Connected").waitFor({ timeout: 10000 }).catch(() => {});
    await alpha.screenshot({ path: path.join(outDir, "active-voice-call.png") });
    const connected = await alpha.getByText("Connected").count();
    note("voice call connection", connected ? "pass" : "fail", connected ? "Connected" : await alpha.locator("body").innerText().then((text) => text.slice(0, 200)));
    const end = alpha.getByRole("button", { name: /End call|End Call/i });
    if (await end.count()) await end.first().click();
    await alpha.waitForTimeout(2500);
    await bravo.getByRole("dialog", { name: "Call" }).waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  } catch (error) {
    note("incoming voice call", "fail", error instanceof Error ? error.message : "no incoming UI");
    const declineOrEnd = alpha.getByRole("button", { name: /End call|Cancel|Decline/i });
    if (await declineOrEnd.count()) await declineOrEnd.first().click().catch(() => {});
  }

  const closeCall = alpha.getByRole("button", { name: "Close" });
  if (await closeCall.count()) await closeCall.first().click().catch(() => {});
  const endCall = alpha.getByRole("button", { name: "End Call" });
  if (await endCall.count()) await endCall.first().click().catch(() => {});
  await alpha.waitForTimeout(500);
  await alpha.getByRole("button", { name: "Video call" }).click();
  await alpha.waitForTimeout(1200);
  try {
    await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).waitFor({ timeout: 8000 });
    await bravo.screenshot({ path: path.join(outDir, "incoming-video-call.png") });
    note("incoming video call", "pass");
    await bravo.getByLabel("Call", { exact: true }).getByRole("button", { name: "Accept" }).click();
    await alpha.getByText("Connected").waitFor({ timeout: 10000 }).catch(() => {});
    await alpha.waitForTimeout(1500);
    await alpha.screenshot({ path: path.join(outDir, "active-video-call.png") });
    const videoConnected = await alpha.getByText("Connected").count();
    const remoteVideo = await alpha.locator("video").count();
    const remoteReady = await alpha.locator("video").first().evaluate((video) => Boolean(video.srcObject)).catch(() => false);
    note("video call connection", videoConnected && remoteVideo && remoteReady ? "pass" : "fail", `connected=${videoConnected} videos=${remoteVideo} remote=${remoteReady}`);
    const endVideo = alpha.getByRole("button", { name: /End call|End Call/i });
    if (await endVideo.count()) await endVideo.first().click();
    await alpha.waitForTimeout(1200);
    const closeVideo = alpha.getByRole("button", { name: "Close" });
    if (await closeVideo.count()) await closeVideo.first().click().catch(() => {});
  } catch (error) {
    note("incoming video call", "fail", error instanceof Error ? error.message : "no incoming video UI");
    await alpha.screenshot({ path: path.join(outDir, "video-call-failure.png") });
  }

  await alpha.getByRole("button", { name: "New Group" }).click();
  await alpha.getByPlaceholder("Group name").fill("QA Chat Circle");
  await alpha.getByPlaceholder("Description").fill("Isolated messaging QA group");
  await alpha.getByPlaceholder("Search members").fill("Chat QA");
  await alpha.locator(".fixed").getByRole("button", { name: /Chat QA Bravo/ }).click();
  await alpha.locator(".fixed").getByRole("button", { name: /Chat QA Charlie/ }).click();
  await alpha.getByRole("button", { name: "Create Group" }).click();
  await alpha.waitForTimeout(1500);
  note("create group", (await alpha.getByText("QA Chat Circle").count()) ? "pass" : "fail");
  await alpha.screenshot({ path: path.join(outDir, "group-chat.png") });
  if (await alpha.getByPlaceholder("Write a message...").count()) {
    await alpha.getByPlaceholder("Write a message...").fill("Group hello from alpha");
    await alpha.getByRole("button", { name: "Send message" }).click();
    await alpha.getByText("Group hello from alpha").waitFor({ timeout: 8000 });
    note("send group message", "pass");
  }
  await alpha.getByRole("button", { name: "Conversation details" }).click();
  await alpha.waitForTimeout(500);
  await alpha.screenshot({ path: path.join(outDir, "group-details.png") });
  note("group details", (await alpha.getByText("Members").count()) ? "pass" : "fail");

  await bravo.goto("http://localhost:3000/dashboard/creator-hub/groups");
  await bravo.waitForTimeout(1200);
  let accepted = 0;
  for (let i = 0; i < 8; i += 1) {
    const acceptInvite = bravo.getByRole("button", { name: "Accept", exact: true }).first();
    if (!(await acceptInvite.count())) break;
    await acceptInvite.click();
    accepted += 1;
    await bravo.waitForTimeout(700);
  }
  note("accept group invitation", accepted ? "pass" : "fail", accepted ? `${accepted} accepted` : "invitation control not found");
  await openMessages(bravo);
  const bravoGroup = await bravo.getByText("QA Chat Circle").count();
  note("group visible to invited member", bravoGroup ? "pass" : "fail", bravoGroup ? "" : (await bravo.locator("body").innerText()).slice(0, 400));
  if (bravoGroup) {
    await bravo.getByText("QA Chat Circle").first().click();
    try {
      await bravo.getByText("Group hello from alpha").waitFor({ timeout: 8000 });
      note("receive group message", "pass");
    } catch (error) {
      note("receive group message", "fail", error instanceof Error ? error.message : "missing");
    }
  }

  await charlie.goto("http://localhost:3000/dashboard/creator-hub/messages");
  await charlie.waitForTimeout(800);
  const charlieSeesGroupBefore = await charlie.getByText("QA Chat Circle").count();
  note("unauthorized member cannot see group before invite", charlieSeesGroupBefore ? "fail" : "pass");

  const mobile = await alphaCtx.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto("http://localhost:3000/dashboard/creator-hub/messages");
  await mobile.waitForTimeout(1200);
  await mobile.screenshot({ path: path.join(outDir, "mobile-inbox.png"), fullPage: true });
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  note("mobile inbox overflow", overflow ? "fail" : "pass");
  if (await mobile.getByText("Chat QA Bravo").count()) {
    await mobile.getByText("Chat QA Bravo").first().click();
    await mobile.waitForTimeout(800);
    await mobile.screenshot({ path: path.join(outDir, "mobile-chat.png") });
    const hoverActions = await mobile.getByRole("button", { name: "Reply" }).count();
    note("mobile chat", hoverActions ? "fail" : "pass", hoverActions ? "desktop hover actions visible" : "");
  }

  for (const width of [320, 360, 375, 390, 425, 768, 1024, 1280, 1440, 1536, 1920]) {
    await mobile.setViewportSize({ width, height: 900 });
    await mobile.goto("http://localhost:3000/dashboard/creator-hub/messages", { waitUntil: "domcontentloaded" });
    await mobile.waitForTimeout(700);
    const wide = await mobile.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    if (wide && width === 320) {
      await mobile.screenshot({ path: path.join(outDir, "overflow-320.png"), fullPage: true });
      const offenders = await mobile.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 2).slice(0, 8).map((el) => `${el.tagName}.${el.className}`.slice(0, 140)));
      note(`overflow ${width}`, "fail", offenders.join(" | "));
    } else {
      note(`overflow ${width}`, wide ? "fail" : "pass");
    }
  }
} catch (error) {
  note("browser run", "fail", error instanceof Error ? error.stack || error.message : String(error));
  const pages = [...alphaCtx.pages(), ...bravoCtx.pages()];
  if (pages[0]) await pages[0].screenshot({ path: path.join(outDir, "failure.png") }).catch(() => {});
} finally {
  fs.writeFileSync(path.join(outDir, "results.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
