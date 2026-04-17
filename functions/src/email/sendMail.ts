import { Resend } from "resend";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";

const API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM || "orders@example.com";
const FROM_NAME = process.env.EMAIL_FROM_NAME || "Drape";
const STOREFRONT_URL = process.env.STOREFRONT_URL || "http://localhost:3000";

let _resend: Resend | null = null;
function resend(): Resend | null {
  if (!API_KEY) return null;
  if (!_resend) _resend = new Resend(API_KEY);
  return _resend;
}

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  type?: string;
  meta?: Record<string, unknown>;
}

/** Simple handlebars-style token replacement: {{key}} */
export function renderTemplate(tpl: string, data: Record<string, string | number | undefined>): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => {
    const v = data[key];
    return v === undefined || v === null ? "" : String(v);
  });
}

/** Load an email template from Firestore (/email_templates/{type}) with sensible defaults. */
export async function loadTemplate(type: string): Promise<{ subject: string; body: string }> {
  const defaults: Record<string, { subject: string; body: string }> = {
    order_placed: {
      subject: "Order confirmed — #{{order_id}}",
      body: "Hi {{customer_name}},\n\nThank you for your order of {{total}}. We'll be in touch when it ships.\n\n— Drape",
    },
    order_shipped: {
      subject: "Your order is on the way — #{{order_id}}",
      body: "Hi {{customer_name}},\n\nYour order has shipped via {{courier}}. Track here: {{tracking_url}}\n\n— Drape",
    },
    order_delivered: {
      subject: "Delivered! — #{{order_id}}",
      body: "Hi {{customer_name}},\n\nWe hope you love your new saree. A review would mean the world!\n\n— Drape",
    },
    welcome: {
      subject: "Welcome to Drape",
      body: "Hi {{customer_name}},\n\nWelcome — use code DRAPE10 for 10% off your first order.\n\n— Drape",
    },
    abandoned_cart: {
      subject: "You left something behind…",
      body: "Hi {{customer_name}},\n\nYour cart is waiting: {{cart_url}}\n\n— Drape",
    },
    back_in_stock: {
      subject: "{{product_name}} is back in stock!",
      body: "Hi there,\n\n{{product_name}} is available again. Grab it before it sells out: {{product_url}}\n\n— Drape",
    },
  };

  try {
    const snap = await getFirestore().doc(`email_templates/${type}`).get();
    if (snap.exists) {
      const d = snap.data() || {};
      return {
        subject: d.subject || defaults[type]?.subject || "",
        body: d.body || defaults[type]?.body || "",
      };
    }
  } catch {
    /* fall through */
  }
  return defaults[type] || { subject: "", body: "" };
}

export function bodyToHtml(body: string): string {
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;padding:24px;background:#FDF8F0;font-family:Arial,Helvetica,sans-serif;color:#2D1B14;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E8DDD0;border-radius:8px;padding:32px;">
    <div style="text-align:center;margin-bottom:24px;">
      <div style="font-size:28px;font-weight:700;color:#8B1A2B;letter-spacing:.1em;">DRAPE</div>
      <div style="font-size:10px;color:#D4A843;letter-spacing:.3em;text-transform:uppercase;margin-top:4px;">Sarees for every story</div>
    </div>
    <div style="white-space:pre-line;line-height:1.6;font-size:14px;">${escaped}</div>
    <div style="margin-top:32px;padding-top:16px;border-top:1px solid #E8DDD0;font-size:11px;color:#6B5E57;text-align:center;">
      Sent by Drape · <a href="${STOREFRONT_URL}" style="color:#8B1A2B;text-decoration:none;">${STOREFRONT_URL.replace(/^https?:\/\//, "")}</a>
    </div>
  </div>
</body>
</html>`;
}

/** Send a mail via Resend (if configured) and always write an email_logs entry. */
export async function sendMail(input: MailInput): Promise<{ sent: boolean; error?: string }> {
  const db = getFirestore();
  const { to, subject, html, text, type, meta } = input;

  let sent = false;
  let error: string | undefined;

  const r = resend();
  if (!r) {
    error = "RESEND_API_KEY not configured";
    logger.warn("[email]", error, { type, to });
  } else {
    try {
      const result = await r.emails.send({
        from: `${FROM_NAME} <${FROM}>`,
        to,
        subject,
        html,
        text: text || subject,
      });
      if (result.error) {
        error = String(result.error?.message || result.error);
      } else {
        sent = true;
      }
    } catch (err: unknown) {
      error = err instanceof Error ? err.message : "Unknown error";
    }
  }

  // Always log
  try {
    await db.collection("email_logs").add({
      to,
      subject,
      type: type || "manual",
      sent,
      error: error || null,
      meta: meta || null,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    logger.error("[email-log] failed to write log", err);
  }

  if (error) logger.error("[email]", error, { to, subject });
  return { sent, error };
}

export function storefrontUrl(path = ""): string {
  return `${STOREFRONT_URL.replace(/\/$/, "")}${path}`;
}

export function formatINR(n: number): string {
  return `₹${(n || 0).toLocaleString("en-IN")}`;
}
