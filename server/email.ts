import fs from "node:fs";
import path from "node:path";
import { getStorageRoot } from "./db.js";
import { safeLog } from "./http-utils.js";

export type TransactionalEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  tag: "verify_email" | "password_reset" | "magic_link" | "payment_failed" | "render_done";
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildVerifyEmailTemplate(verifyUrl: string): { subject: string; html: string; text: string } {
  const safeUrl = escapeHtml(verifyUrl);
  return {
    subject: "ยืนยันอีเมลสำหรับบัญชี ClipJung Studio",
    text: `คลิกลิงก์นี้เพื่อยืนยันอีเมลของคุณ (หมดอายุใน 24 ชั่วโมง): ${verifyUrl}`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>ยืนยันอีเมล ClipJung Studio</h2><p>กดปุ่มหรือเปิดลิงก์ด้านล่างเพื่อยืนยันอีเมล (หมดอายุภายใน 24 ชั่วโมง):</p><p><a href="${safeUrl}">ยืนยันอีเมลตอนนี้</a></p></div>`,
  };
}

export function buildResetPasswordTemplate(resetUrl: string): { subject: string; html: string; text: string } {
  const safeUrl = escapeHtml(resetUrl);
  return {
    subject: "คำขอตั้งรหัสผ่านใหม่ ClipJung Studio",
    text: `ใช้ลิงก์นี้เพื่อตั้งรหัสผ่านใหม่ (หมดอายุใน 30 นาที): ${resetUrl}`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>ตั้งรหัสผ่านใหม่</h2><p>หากคุณเป็นผู้ส่งคำขอ กรุณาเปิดลิงก์นี้ภายใน 30 นาที:</p><p><a href="${safeUrl}">ตั้งรหัสผ่านใหม่</a></p></div>`,
  };
}

export function buildMagicLinkTemplate(magicUrl: string): { subject: string; html: string; text: string } {
  const safeUrl = escapeHtml(magicUrl);
  return {
    subject: "ลิงก์เข้าสู่ระบบด่วน ClipJung Studio",
    text: `เปิดลิงก์นี้เพื่อเข้าสู่ระบบทันที (ใช้ได้ครั้งเดียวภายใน 15 นาที): ${magicUrl}`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>เข้าสู่ระบบ ClipJung Studio</h2><p>ลิงก์ใช้ได้ครั้งเดียวภายใน 15 นาที:</p><p><a href="${safeUrl}">เข้าสู่ระบบตอนนี้</a></p></div>`,
  };
}

export function buildPaymentFailedTemplate(workspaceName: string): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(workspaceName);
  return {
    subject: "การชำระเงินแพ็กเกจ ClipJung ไม่สำเร็จ",
    text: `การต่ออายุแพ็กเกจของ ${workspaceName} ไม่สำเร็จ กรุณาอัปเดตวิธีชำระเงินในหน้าตั้งค่าบิล`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>แจ้งเตือนการชำระเงิน</h2><p>การต่ออายุแพ็กเกจสำหรับพื้นที่ทำงาน <strong>${safeName}</strong> ไม่สำเร็จ กรุณาตรวจสอบบัตรในหน้า Billing Portal</p></div>`,
  };
}

export async function sendTransactionalEmail(input: TransactionalEmailInput): Promise<{ delivered: "resend" | "outbox"; id: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "ClipJung Studio <noreply@clipjung.example>";

  if (apiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      safeLog("error", "Resend email request failed", { status: res.status, tag: input.tag, detail });
      throw new Error(`Resend API error (${res.status})`);
    }
    const payload = (await res.json()) as { id?: string };
    return { delivered: "resend", id: payload.id ?? `resend-${Date.now()}` };
  }

  // Local test/dev fallback outbox (zero secrets persisted; helps tests inspect verify/reset flows)
  const outboxPath = path.join(getStorageRoot(), "email-outbox.jsonl");
  const entry = {
    id: `local-mail-${Date.now()}`,
    tag: input.tag,
    to: input.to,
    subject: input.subject,
    text: input.text,
    at: new Date().toISOString(),
  };
  fs.appendFileSync(outboxPath, JSON.stringify(entry) + "\n", "utf8");
  safeLog("info", "Transactional email written to local dev outbox", { tag: input.tag });
  return { delivered: "outbox", id: entry.id };
}
