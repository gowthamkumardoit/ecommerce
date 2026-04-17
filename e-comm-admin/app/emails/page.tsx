"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiSave, FiMail } from "react-icons/fi";
import { getAllEmailTemplates, saveEmailTemplate } from "@/lib/firestore";
import type { EmailTemplate } from "@/lib/types";

const TYPES: { key: EmailTemplate["type"]; label: string; tokens: string[] }[] = [
  { key: "order_placed", label: "Order Placed", tokens: ["{{customer_name}}", "{{order_id}}", "{{total}}", "{{items}}"] },
  { key: "order_shipped", label: "Order Shipped", tokens: ["{{customer_name}}", "{{order_id}}", "{{tracking_url}}", "{{courier}}"] },
  { key: "order_delivered", label: "Order Delivered", tokens: ["{{customer_name}}", "{{order_id}}"] },
  { key: "welcome", label: "Welcome Email", tokens: ["{{customer_name}}"] },
  { key: "abandoned_cart", label: "Abandoned Cart", tokens: ["{{customer_name}}", "{{items}}", "{{cart_url}}"] },
];

const DEFAULTS: Record<string, { subject: string; body: string }> = {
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
};

export default function EmailsPage() {
  const [templates, setTemplates] = useState<Record<string, { subject: string; body: string }>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    getAllEmailTemplates()
      .then((all) => {
        const map: Record<string, { subject: string; body: string }> = {};
        for (const t of TYPES) {
          const found = all.find((x) => x.id === t.key || x.type === t.key);
          map[t.key] = found
            ? { subject: found.subject, body: found.body }
            : DEFAULTS[t.key];
        }
        setTemplates(map);
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const save = async (type: string) => {
    const t = templates[type];
    if (!t.subject.trim() || !t.body.trim()) return toast.error("Subject & body required");
    setSavingKey(type);
    try {
      await saveEmailTemplate(type, t.subject, t.body);
      toast.success("Saved");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiMail size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Email Templates</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Subject & body for transactional emails. Use {`{{tokens}}`} for dynamic values.</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : (
        <div className="space-y-6">
          {TYPES.map((t) => {
            const value = templates[t.key] || { subject: "", body: "" };
            return (
              <div key={t.key} className="card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{t.label}</h2>
                  <button className="btn-primary" disabled={savingKey === t.key} onClick={() => save(t.key)}>
                    <FiSave /> {savingKey === t.key ? "Saving…" : "Save"}
                  </button>
                </div>
                <div>
                  <label className="label">Subject</label>
                  <input
                    className="input-field"
                    value={value.subject}
                    onChange={(e) => setTemplates({ ...templates, [t.key]: { ...value, subject: e.target.value } })}
                  />
                </div>
                <div>
                  <label className="label">Body</label>
                  <textarea
                    className="input-field font-mono text-xs"
                    rows={8}
                    value={value.body}
                    onChange={(e) => setTemplates({ ...templates, [t.key]: { ...value, body: e.target.value } })}
                  />
                </div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  Available tokens: {t.tokens.map((tok) => <code key={tok} className="mx-1 bg-[var(--color-surface)] px-1 rounded">{tok}</code>)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
