import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { assertWorkspaceAccess } from "./db.js";
import { buildPaymentFailedTemplate, sendTransactionalEmail } from "./email.js";
import { HttpError, readJsonBody, readRawBody, safeLog, sendJson } from "./http-utils.js";

export function verifyStripeSignature(
  rawBody: Buffer,
  sigHeader: string | undefined,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!sigHeader || !secret) return false;
  let timestamp = "";
  const v1Sigs: string[] = [];
  for (const part of sigHeader.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k?.trim() === "t" && v) timestamp = v.trim();
    if (k?.trim() === "v1" && v) v1Sigs.push(v.trim());
  }
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || v1Sigs.length === 0) return false;
  if (Math.abs(nowSec - tsNum) > 300) return false;

  const signedPayload = `${timestamp}.${rawBody.toString("utf8")}`;
  const expected = crypto.createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");

  for (const sig of v1Sigs) {
    if (!/^[0-9a-fA-F]+$/.test(sig)) continue;
    const sigBuf = Buffer.from(sig, "hex");
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

const checkoutSchema = z.object({
  workspaceId: z.string().min(1),
  plan: z.enum(["pro", "team"]),
});

const workspaceIdSchema = z.object({
  workspaceId: z.string().min(1),
});

const stripeWebhookEventSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  data: z.object({
    object: z.record(z.string(), z.unknown()),
  }),
});

export async function handleStripeRoute(
  method: string,
  pathname: string,
  req: IncomingMessage,
  res: ServerResponse,
  db: DatabaseSync,
): Promise<boolean> {
  const baseUrl = process.env.APP_BASE_URL?.trim() || "http://localhost:5173";

  if (method === "POST" && pathname === "/api/billing/checkout") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, checkoutSchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");

    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    const priceId =
      body.plan === "team" ? process.env.STRIPE_TEAM_PRICE_ID?.trim() : process.env.STRIPE_PRO_PRICE_ID?.trim();
    if (!secretKey || !priceId) {
      throw new HttpError(
        503,
        "Stripe test checkout is not configured; set STRIPE_SECRET_KEY (sk_test_...) and STRIPE_PRO_PRICE_ID in .env.local",
        "STRIPE_NOT_CONFIGURED",
      );
    }

    const form = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: `${baseUrl}/settings?checkout=success`,
      cancel_url: `${baseUrl}/settings?checkout=cancel`,
      customer_email: auth.user.email,
      "metadata[workspaceId]": body.workspaceId,
      "metadata[plan]": body.plan,
    });

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    if (!stripeRes.ok) {
      throw new HttpError(502, `Stripe Checkout API failed (${stripeRes.status})`, "STRIPE_API_ERROR");
    }
    const session = (await stripeRes.json()) as { id: string; url: string };
    sendJson(res, 200, { sessionId: session.id, url: session.url });
    return true;
  }

  if (method === "POST" && pathname === "/api/billing/portal") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, workspaceIdSchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");

    const ws = db.prepare("SELECT stripe_customer_id FROM workspaces WHERE id = ?").get(body.workspaceId) as
      | { stripe_customer_id: string | null }
      | undefined;
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secretKey || !ws?.stripe_customer_id) {
      throw new HttpError(
        400,
        "No Stripe customer record yet; complete a Stripe test checkout first",
        "NO_STRIPE_CUSTOMER",
      );
    }

    const portalRes = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        customer: ws.stripe_customer_id,
        return_url: `${baseUrl}/settings`,
      }),
    });
    if (!portalRes.ok) {
      throw new HttpError(502, `Stripe Customer Portal failed (${portalRes.status})`, "STRIPE_API_ERROR");
    }
    const portal = (await portalRes.json()) as { url: string };
    sendJson(res, 200, { url: portal.url });
    return true;
  }

  if (method === "POST" && pathname === "/api/billing/cancel") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, workspaceIdSchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "owner");

    const ws = db
      .prepare("SELECT stripe_subscription_id FROM workspaces WHERE id = ?")
      .get(body.workspaceId) as { stripe_subscription_id: string | null } | undefined;
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

    if (secretKey && ws?.stripe_subscription_id) {
      const delRes = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(ws.stripe_subscription_id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${secretKey}` },
      });
      if (!delRes.ok) {
        throw new HttpError(502, `Stripe cancel API failed (${delRes.status})`, "STRIPE_API_ERROR");
      }
    }

    db.prepare(
      "UPDATE workspaces SET plan = 'free', subscription_status = 'canceled', updated_at = ? WHERE id = ?",
    ).run(new Date().toISOString(), body.workspaceId);

    sendJson(res, 200, { ok: true, plan: "free", subscriptionStatus: "canceled" });
    return true;
  }

  if (method === "POST" && pathname === "/api/webhooks/stripe") {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      throw new HttpError(503, "STRIPE_WEBHOOK_SECRET is not configured", "STRIPE_NOT_CONFIGURED");
    }
    const raw = await readRawBody(req, 512_000);
    const sig = req.headers["stripe-signature"];
    const sigStr = Array.isArray(sig) ? sig[0] : sig;
    if (!verifyStripeSignature(raw, sigStr, webhookSecret)) {
      throw new HttpError(400, "Invalid Stripe webhook signature", "INVALID_SIGNATURE");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw.toString("utf8"));
    } catch {
      throw new HttpError(400, "Malformed webhook JSON", "INVALID_JSON");
    }
    const parsed = stripeWebhookEventSchema.safeParse(parsedJson);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid Stripe event payload", "VALIDATION_ERROR");
    }
    const ev = parsed.data;
    const now = new Date().toISOString();

    const insertRes = db
      .prepare("INSERT OR IGNORE INTO stripe_webhook_events (stripe_event_id, event_type, processed_at) VALUES (?, ?, ?)")
      .run(ev.id, ev.type, now);
    if (insertRes.changes === 0) {
      sendJson(res, 200, { ok: true, deduplicated: true });
      return true;
    }

    const obj = ev.data.object;
    const meta = (obj.metadata as Record<string, unknown> | undefined) ?? {};
    const customerId = typeof obj.customer === "string" ? obj.customer : null;
    const subscriptionId = typeof obj.subscription === "string" ? obj.subscription : typeof obj.id === "string" ? obj.id : null;

    if (ev.type === "checkout.session.completed") {
      const workspaceId = typeof meta.workspaceId === "string" ? meta.workspaceId : null;
      const plan = meta.plan === "team" ? "team" : "pro";
      if (workspaceId) {
        db.prepare(
          "UPDATE workspaces SET plan = ?, subscription_status = 'active', stripe_customer_id = COALESCE(?, stripe_customer_id), stripe_subscription_id = COALESCE(?, stripe_subscription_id), updated_at = ? WHERE id = ?",
        ).run(plan, customerId, subscriptionId, now, workspaceId);
      }
    } else if (ev.type === "customer.subscription.updated") {
      const statusRaw = typeof obj.status === "string" ? obj.status : "active";
      const mappedStatus = ["inactive", "trialing", "active", "past_due", "canceled"].includes(statusRaw)
        ? statusRaw
        : "active";
      if (customerId) {
        db.prepare("UPDATE workspaces SET subscription_status = ?, updated_at = ? WHERE stripe_customer_id = ?").run(
          mappedStatus,
          now,
          customerId,
        );
      }
    } else if (ev.type === "customer.subscription.deleted") {
      if (customerId) {
        db.prepare(
          "UPDATE workspaces SET plan = 'free', subscription_status = 'canceled', updated_at = ? WHERE stripe_customer_id = ?",
        ).run(now, customerId);
      }
    } else if (ev.type === "invoice.payment_failed") {
      if (customerId) {
        db.prepare("UPDATE workspaces SET subscription_status = 'past_due', updated_at = ? WHERE stripe_customer_id = ?").run(
          now,
          customerId,
        );
        const ws = db
          .prepare(
            "SELECT w.name, u.email FROM workspaces w JOIN users u ON u.id = w.owner_id WHERE w.stripe_customer_id = ?",
          )
          .get(customerId) as { name: string; email: string } | undefined;
        if (ws) {
          const tpl = buildPaymentFailedTemplate(ws.name);
          await sendTransactionalEmail({ to: ws.email, tag: "payment_failed", ...tpl });
        }
      }
    }

    safeLog("info", "Processed Stripe webhook event", { eventType: ev.type });
    sendJson(res, 200, { ok: true, deduplicated: false });
    return true;
  }

  return false;
}
