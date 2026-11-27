import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createClipJungServer } from "../app.js";
import { clampSilenceDb } from "../ffmpeg.js";
import { enqueueJob, processDueJobs } from "../jobs.js";
import { startLoopbackMcpBridge } from "../mcp-bridge.js";
import { seedDemoDataset } from "../seed-data.js";

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie");
  if (!raw) return "";
  return raw.split(";")[0] ?? "";
}

function signStripePayload(payloadStr: string, secret: string, tsSec = Math.floor(Date.now() / 1000)): string {
  const sig = crypto.createHmac("sha256", secret).update(`${tsSec}.${payloadStr}`, "utf8").digest("hex");
  return `t=${tsSec},v1=${sig}`;
}

test("ClipJung backend full integration, security isolation, Stripe, FFmpeg & MCP verification", async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "clipjung-backend-test-"));
  const dbPath = path.join(tempRoot, "test.db");
  const storageDir = path.join(tempRoot, "storage");
  const webhookSecret = "whsec_test_clipjung_secret_12345";

  const prevStorage = process.env.CLIPJUNG_STORAGE_DIR;
  const prevWebhook = process.env.STRIPE_WEBHOOK_SECRET;
  const prevEnv = process.env.NODE_ENV;
  process.env.CLIPJUNG_STORAGE_DIR = storageDir;
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;
  process.env.NODE_ENV = "test";

  const srv = await createClipJungServer({ dbPath, port: 0 });
  const baseUrl = `http://127.0.0.1:${srv.port}`;

  try {
    // 1. Health & Seed check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const seedInfo = seedDemoDataset(srv.db);
    assert.equal(seedInfo.email, "creator@clipjung.test");

    // 2. Signup User A + Email Outbox verification + Auth flows
    const signupA = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alice@clipjung.test",
        password: "StrongPassword!123",
        name: "Alice Creator",
        workspaceName: "Alice Studio",
      }),
    });
    assert.equal(signupA.status, 201);
    const setCookieHeader = signupA.headers.get("set-cookie") || "";
    assert.ok(setCookieHeader.includes("HttpOnly"), "Session cookie must be HttpOnly");
    const cookieA = extractCookie(signupA);
    const dataA = (await signupA.json()) as { user: { id: string }; workspaces: Array<{ id: string }> };
    const wsA = dataA.workspaces[0].id;

    // Extract verification token from dev email outbox and verify email
    const outboxPath = path.join(storageDir, "email-outbox.jsonl");
    const outboxLines = fs.readFileSync(outboxPath, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const verifyMail = outboxLines.find((m) => m.tag === "verify_email" && m.to === "alice@clipjung.test");
    assert.ok(verifyMail, "Verification email written to outbox");
    const verifyToken = new URL(verifyMail.text.split(": ").pop()!).searchParams.get("token") ||
      new URL(verifyMail.text.match(/https?:\/\/\S+/)![0]).searchParams.get("verifyToken")!;
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: verifyToken }),
    });
    assert.equal(verifyRes.status, 200);

    // Wrong password returns 401
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@clipjung.test", password: "wrong-password" }),
    });
    assert.equal(badLogin.status, 401);

    // Forgot & reset password revokes previous cookieA
    await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@clipjung.test" }),
    });
    const outboxAfterReset = fs.readFileSync(outboxPath, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const resetMail = outboxAfterReset.find((m) => m.tag === "password_reset" && m.to === "alice@clipjung.test");
    const resetToken = new URL(resetMail.text.match(/https?:\/\/\S+/)![0]).searchParams.get("resetToken")!;
    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword: "NewStrongPassword!456" }),
    });
    assert.equal(resetRes.status, 200);

    const oldCookieMe = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookieA } });
    const oldMeJson = (await oldCookieMe.json()) as { authenticated: boolean };
    assert.equal(oldMeJson.authenticated, false, "Password reset must revoke old sessions");

    // Re-login with new password
    const loginA2 = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@clipjung.test", password: "NewStrongPassword!456" }),
    });
    assert.equal(loginA2.status, 200);
    const cookieA2 = extractCookie(loginA2);

    // 3. Create Space + Real FFmpeg Render Clip + 206 Range streaming
    const createSpaceRes = await fetch(`${baseUrl}/api/spaces`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({
        workspaceId: wsA,
        name: "Alice Channel",
        groupName: "Home",
        template: "home",
        platforms: ["tiktok", "youtube"],
        clipsPerDay: 3,
      }),
    });
    assert.equal(createSpaceRes.status, 201);
    const { space: spaceA } = (await createSpaceRes.json()) as { space: { id: string } };

    const createClipRes = await fetch(`${baseUrl}/api/clips`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({
        workspaceId: wsA,
        spaceId: spaceA.id,
        title: "ทดสอบเรนเดอร์จริง ClipJung",
        headline: "จัดระเบียบโต๊ะใน **10 วิ**",
        fomoText: "ดูสินค้าในตะกร้า",
        subtitlePreview: "ทดสอบซับไทย Kanit ExtraBold",
        subtitleFont: "Kanit ExtraBold",
        stylePreset: "home",
        editMode: "remix",
        platforms: ["tiktok"],
        grading: { bright: 3, contrast: 4, sat: 4 },
      }),
    });
    assert.equal(createClipRes.status, 201);
    const { clip: clipA, renderBytes } = (await createClipRes.json()) as {
      clip: { id: string; videoUrl: string };
      renderBytes: number;
    };
    assert.ok(renderBytes > 5000, "FFmpeg must produce non-empty MP4");

    const rangeRes = await fetch(`${baseUrl}${clipA.videoUrl}`, {
      headers: { Cookie: cookieA2, Range: "bytes=0-1023" },
    });
    assert.equal(rangeRes.status, 206);
    const rangeBuf = Buffer.from(await rangeRes.arrayBuffer());
    assert.equal(rangeBuf.length, 1024);

    // 4. Multi-Tenant Isolation: User B cannot read or mutate ANY resource in Workspace A
    const signupB = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "bob@clipjung.test",
        password: "BobPassword!789",
        name: "Bob User",
      }),
    });
    assert.equal(signupB.status, 201);
    const cookieB = extractCookie(signupB);

    const bBootA = await fetch(`${baseUrl}/api/workspace/bootstrap?workspaceId=${wsA}`, { headers: { Cookie: cookieB } });
    assert.equal(bBootA.status, 403);
    const bPatchSpace = await fetch(`${baseUrl}/api/spaces/${spaceA.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ status: "paused" }),
    });
    assert.equal(bPatchSpace.status, 403);
    const bGetMedia = await fetch(`${baseUrl}${clipA.videoUrl}`, { headers: { Cookie: cookieB } });
    assert.equal(bGetMedia.status, 403);

    // 5. Zod Validation (400), Unique Slot Lock (409), Duplicate Footage Path (409)
    const badPatch = await fetch(`${baseUrl}/api/spaces/${spaceA.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ windowFrom: "invalid-time" }),
    });
    assert.equal(badPatch.status, 400);

    const slotTime = "2026-12-01T11:00:00.000Z";
    const sched1 = await fetch(`${baseUrl}/api/clips/${clipA.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ stage: "scheduled", scheduledAt: slotTime }),
    });
    assert.equal(sched1.status, 200);

    const clipA2Res = await fetch(`${baseUrl}/api/clips`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({
        workspaceId: wsA,
        spaceId: spaceA.id,
        title: "คลิปที่ 2 ทดสอบชนสล็อต",
        headline: "ทดสอบ slot lock",
      }),
    });
    const { clip: clipA2 } = (await clipA2Res.json()) as { clip: { id: string } };
    const schedConflict = await fetch(`${baseUrl}/api/clips/${clipA2.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ stage: "scheduled", scheduledAt: slotTime }),
    });
    assert.equal(schedConflict.status, 409, "Exact same slot timestamp in same space must return 409");

    const ft1 = await fetch(`${baseUrl}/api/footage`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ workspaceId: wsA, spaceId: spaceA.id, name: "dup.mp4", sourcePath: "D:\\Unique\\dup.mp4" }),
    });
    assert.equal(ft1.status, 201);
    const ftDup = await fetch(`${baseUrl}/api/footage`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ workspaceId: wsA, spaceId: spaceA.id, name: "dup.mp4", sourcePath: "D:\\Unique\\dup.mp4" }),
    });
    assert.equal(ftDup.status, 409);

    // 6. Magic-Byte Upload Validation + Valid MP4 Upload with real ffprobe
    const badUpload = await fetch(
      `${baseUrl}/api/footage/upload?workspaceId=${wsA}&spaceId=${spaceA.id}&filename=fake.mp4`,
      {
        method: "POST",
        headers: { Cookie: cookieA2 },
        body: Buffer.from("NOT_A_REAL_MP4_PAYLOAD"),
      },
    );
    assert.equal(badUpload.status, 400);

    const fullMp4Res = await fetch(`${baseUrl}${clipA.videoUrl}`, { headers: { Cookie: cookieA2 } });
    const fullMp4Buf = Buffer.from(await fullMp4Res.arrayBuffer());
    const validUpload = await fetch(
      `${baseUrl}/api/footage/upload?workspaceId=${wsA}&spaceId=${spaceA.id}&filename=real_vertical.mp4`,
      {
        method: "POST",
        headers: { Cookie: cookieA2 },
        body: fullMp4Buf,
      },
    );
    assert.equal(validUpload.status, 201);
    const uploadedJson = (await validUpload.json()) as { footage: { width: number; height: number; duration_sec: number } };
    assert.equal(uploadedJson.footage.width, 1080);
    assert.equal(uploadedJson.footage.height, 1920);
    assert.ok(uploadedJson.footage.duration_sec >= 1);
    assert.equal(clampSilenceDb(-Infinity), -90);

    // 7. Stripe Webhook Signature, Idempotency & Lifecycle
    const badHook = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "stripe-signature": "t=123,v1=deadbeef" },
      body: "{}",
    });
    assert.equal(badHook.status, 400);

    const checkoutEvent = JSON.stringify({
      id: "evt_checkout_001",
      type: "checkout.session.completed",
      data: { object: { customer: "cus_test_1", subscription: "sub_test_1", metadata: { workspaceId: wsA, plan: "pro" } } },
    });
    const hook1 = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "stripe-signature": signStripePayload(checkoutEvent, webhookSecret) },
      body: checkoutEvent,
    });
    assert.equal(hook1.status, 200);
    const h1Json = (await hook1.json()) as { deduplicated: boolean };
    assert.equal(h1Json.deduplicated, false);

    // Duplicate event replay returns deduplicated: true
    const hookReplay = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "stripe-signature": signStripePayload(checkoutEvent, webhookSecret) },
      body: checkoutEvent,
    });
    assert.equal(hookReplay.status, 200);
    assert.equal(((await hookReplay.json()) as { deduplicated: boolean }).deduplicated, true);

    const bootAfterUpgrade = await (
      await fetch(`${baseUrl}/api/workspace/bootstrap?workspaceId=${wsA}`, { headers: { Cookie: cookieA2 } })
    ).json() as { workspace: { plan: string; subscriptionStatus: string } };
    assert.equal(bootAfterUpgrade.workspace.plan, "pro");
    assert.equal(bootAfterUpgrade.workspace.subscriptionStatus, "active");

    // Failed invoice alert + subscription deleted downgrade
    const failEvent = JSON.stringify({
      id: "evt_fail_001",
      type: "invoice.payment_failed",
      data: { object: { customer: "cus_test_1" } },
    });
    await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "stripe-signature": signStripePayload(failEvent, webhookSecret) },
      body: failEvent,
    });
    const delEvent = JSON.stringify({
      id: "evt_del_001",
      type: "customer.subscription.deleted",
      data: { object: { customer: "cus_test_1" } },
    });
    await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "stripe-signature": signStripePayload(delEvent, webhookSecret) },
      body: delEvent,
    });
    const bootAfterDel = await (
      await fetch(`${baseUrl}/api/workspace/bootstrap?workspaceId=${wsA}`, { headers: { Cookie: cookieA2 } })
    ).json() as { workspace: { plan: string; subscriptionStatus: string } };
    assert.equal(bootAfterDel.workspace.plan, "free");
    assert.equal(bootAfterDel.workspace.subscriptionStatus, "canceled");

    // 8. Encrypted BYOK key never returns plaintext
    const keyRes = await fetch(`${baseUrl}/api/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA2 },
      body: JSON.stringify({ workspaceId: wsA, provider: "Google Gemini", label: "My Gemini", apiKey: "AIzaSecretSample1234" }),
    });
    assert.equal(keyRes.status, 200);
    const bootText = await (
      await fetch(`${baseUrl}/api/workspace/bootstrap?workspaceId=${wsA}`, { headers: { Cookie: cookieA2 } })
    ).text();
    assert.equal(bootText.includes("AIzaSecretSample"), false, "Raw API key must never be leaked in bootstrap response");

    // 9. Background jobs retry + dead-letter queue
    enqueueJob(srv.db, wsA, "always-fail-test", {}, 2);
    await processDueJobs(srv.db, 5);
    const dlqTick2 = await processDueJobs(srv.db, 5);
    assert.equal(dlqTick2.deadLettered, 1);

    // 10. Loopback MCP HTTP bridge auth (403) + 14 tools + confirmation gate
    const bridge = await startLoopbackMcpBridge(srv.db, wsA);
    try {
      const noToken = await fetch(`http://127.0.0.1:${bridge.port}/tools`);
      assert.equal(noToken.status, 403);
      const toolsOk = await fetch(`http://127.0.0.1:${bridge.port}/tools`, {
        headers: { "x-pdclip-token": bridge.token },
      });
      const toolsPayload = (await toolsOk.json()) as { tools: Array<{ name: string }> };
      assert.equal(toolsPayload.tools.length, 14);
      const riskyCall = await fetch(`http://127.0.0.1:${bridge.port}/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-pdclip-token": bridge.token },
        body: JSON.stringify({ name: "start_cut", arguments: {} }),
      });
      const riskyJson = (await riskyCall.json()) as { requiresConfirmation: boolean };
      assert.equal(riskyJson.requiresConfirmation, true);
    } finally {
      await bridge.close();
    }

    // 11. Rate limit check (429 after burst)
    let hit429 = false;
    for (let i = 0; i < 20; i++) {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@clipjung.test", password: "bad" }),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, "Auth endpoint must enforce rate limit 429");

    // 12. Account Deletion cascades DB & deletes render MP4 file
    const renderFilePath = path.join(storageDir, "renders", `${clipA.id}.mp4`);
    assert.equal(fs.existsSync(renderFilePath), true);
    const delAcc = await fetch(`${baseUrl}/api/auth/account`, {
      method: "DELETE",
      headers: { Cookie: cookieA2 },
    });
    assert.equal(delAcc.status, 200);
    assert.equal(fs.existsSync(renderFilePath), false, "Account deletion must purge user render artifacts");
    const wsCheck = srv.db.prepare("SELECT id FROM workspaces WHERE id = ?").get(wsA);
    assert.equal(wsCheck, undefined);
  } finally {
    await srv.close();
    fs.rmSync(tempRoot, { recursive: true, force: true });
    process.env.CLIPJUNG_STORAGE_DIR = prevStorage;
    process.env.STRIPE_WEBHOOK_SECRET = prevWebhook;
    process.env.NODE_ENV = prevEnv;
  }
});
