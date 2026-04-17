"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiLink, FiSave, FiRefreshCw } from "react-icons/fi";
import { getIntegrations, saveIntegrations } from "@/lib/firestore-content";
import { callReindexProducts } from "@/lib/functions";
import type { Integrations } from "@/lib/types";

const empty: Integrations = {
  razorpay: { enabled: false },
  shiprocket: { enabled: false },
  meta: { enabled: false },
  googleMerchant: { enabled: false },
  resend: { enabled: false },
};

export default function IntegrationsPage() {
  const [data, setData] = useState<Integrations>(empty);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getIntegrations()
      .then((d) => setData({ ...empty, ...(d || {}) }))
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await saveIntegrations(data);
      toast.success("Saved");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const [reindexing, setReindexing] = useState(false);
  const reindex = async () => {
    setReindexing(true);
    try {
      const res = await callReindexProducts();
      toast.success(`Reindexed ${res.indexed} products to Algolia`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Reindex failed");
    } finally {
      setReindexing(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiLink size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Integrations</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            API keys for third-party services. Stored in <code>settings/integrations</code>.
          </p>
        </div>
      </div>

      <div className="card mb-4 text-xs" style={{ borderColor: "var(--color-warning)" }}>
        ⚠️ Keys stored here are visible to all admin users. For production, prefer Cloud Functions
        env vars for secrets; keep only the <em>enabled</em> flag here.
      </div>

      <div className="space-y-6">
        <IntegrationCard
          title="Razorpay" desc="Payment gateway for live order payments."
          enabled={data.razorpay?.enabled || false}
          onToggle={(v) => setData({ ...data, razorpay: { ...data.razorpay, enabled: v } })}
        >
          <Field label="Key ID" value={data.razorpay?.keyId || ""}
            onChange={(v) => setData({ ...data, razorpay: { ...(data.razorpay || { enabled: false }), keyId: v } })} />
          <Field label="Key Secret" secret value={data.razorpay?.keySecret || ""}
            onChange={(v) => setData({ ...data, razorpay: { ...(data.razorpay || { enabled: false }), keySecret: v } })} />
          <Field label="Webhook Secret" secret value={data.razorpay?.webhookSecret || ""}
            onChange={(v) => setData({ ...data, razorpay: { ...(data.razorpay || { enabled: false }), webhookSecret: v } })} />
        </IntegrationCard>

        <IntegrationCard
          title="Shiprocket" desc="Shipping labels, courier rates, pickup automation."
          enabled={data.shiprocket?.enabled || false}
          onToggle={(v) => setData({ ...data, shiprocket: { ...data.shiprocket, enabled: v } })}
        >
          <Field label="Email" value={data.shiprocket?.email || ""}
            onChange={(v) => setData({ ...data, shiprocket: { ...(data.shiprocket || { enabled: false }), email: v } })} />
          <Field label="Password" secret value={data.shiprocket?.password || ""}
            onChange={(v) => setData({ ...data, shiprocket: { ...(data.shiprocket || { enabled: false }), password: v } })} />
          <Field label="Pickup Postcode" value={data.shiprocket?.pickupPostcode || ""}
            onChange={(v) => setData({ ...data, shiprocket: { ...(data.shiprocket || { enabled: false }), pickupPostcode: v } })} />
        </IntegrationCard>

        <IntegrationCard
          title="Meta Pixel" desc="Facebook / Instagram conversion tracking + CAPI."
          enabled={data.meta?.enabled || false}
          onToggle={(v) => setData({ ...data, meta: { ...data.meta, enabled: v } })}
        >
          <Field label="Pixel ID" value={data.meta?.pixelId || ""}
            onChange={(v) => setData({ ...data, meta: { ...(data.meta || { enabled: false }), pixelId: v } })} />
          <Field label="Access Token (CAPI)" secret value={data.meta?.accessToken || ""}
            onChange={(v) => setData({ ...data, meta: { ...(data.meta || { enabled: false }), accessToken: v } })} />
        </IntegrationCard>

        <IntegrationCard
          title="Google Merchant Center" desc="Product feed for Google Shopping."
          enabled={data.googleMerchant?.enabled || false}
          onToggle={(v) => setData({ ...data, googleMerchant: { ...data.googleMerchant, enabled: v } })}
        >
          <Field label="Merchant ID" value={data.googleMerchant?.merchantId || ""}
            onChange={(v) => setData({ ...data, googleMerchant: { ...(data.googleMerchant || { enabled: false }), merchantId: v } })} />
          <Field label="Feed URL" value={data.googleMerchant?.feedUrl || ""}
            onChange={(v) => setData({ ...data, googleMerchant: { ...(data.googleMerchant || { enabled: false }), feedUrl: v } })} />
        </IntegrationCard>

        <IntegrationCard
          title="Resend (Email)" desc="Transactional email provider. Preferred location: functions/.env."
          enabled={data.resend?.enabled || false}
          onToggle={(v) => setData({ ...data, resend: { ...data.resend, enabled: v } })}
        >
          <Field label="API Key" secret value={data.resend?.apiKey || ""}
            onChange={(v) => setData({ ...data, resend: { ...(data.resend || { enabled: false }), apiKey: v } })} />
          <Field label="From Email" value={data.resend?.fromEmail || ""}
            onChange={(v) => setData({ ...data, resend: { ...(data.resend || { enabled: false }), fromEmail: v } })} />
        </IntegrationCard>

        {/* Algolia — no toggles here (keys live in functions/.env); this card just exposes the reindex action */}
        <div className="card">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-semibold">Algolia Search</h2>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                Fast, typo-tolerant product search. Credentials live in <code>functions/.env</code>:{" "}
                <code>ALGOLIA_APP_ID</code>, <code>ALGOLIA_ADMIN_KEY</code>,{" "}
                <code>ALGOLIA_PRODUCTS_INDEX</code>. Storefront also needs{" "}
                <code>NEXT_PUBLIC_ALGOLIA_APP_ID</code> and <code>NEXT_PUBLIC_ALGOLIA_SEARCH_KEY</code>.
              </p>
            </div>
          </div>
          <div className="text-sm text-[var(--color-text-secondary)] space-y-3">
            <p>
              Products sync automatically on every create/update/delete once the Cloud Functions are deployed.
              Use <strong>Reindex</strong> below if you need to rebuild the index from scratch (e.g., after changing fields).
            </p>
            <button onClick={reindex} disabled={reindexing} className="btn-outline">
              <FiRefreshCw size={14} className={reindexing ? "animate-spin" : ""} />
              {reindexing ? "Reindexing…" : "Reindex all products"}
            </button>
          </div>
        </div>

        <button className="btn-primary" onClick={save} disabled={busy}>
          <FiSave /> {busy ? "Saving…" : "Save all"}
        </button>
      </div>
    </div>
  );
}

function IntegrationCard({ title, desc, enabled, onToggle, children }: {
  title: string; desc: string; enabled: boolean; onToggle: (v: boolean) => void; children: React.ReactNode;
}) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">{desc}</p>
        </div>
        <label className="flex items-center gap-2 text-sm shrink-0 cursor-pointer">
          <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
          Enabled
        </label>
      </div>
      <div className={`grid sm:grid-cols-2 gap-3 ${enabled ? "" : "opacity-50 pointer-events-none"}`}>
        {children}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, secret }: { label: string; value: string; onChange: (v: string) => void; secret?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div>
      <label className="label flex items-center justify-between">
        <span>{label}</span>
        {secret && value && (
          <button type="button" className="text-xs font-normal text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            onClick={() => setRevealed((r) => !r)}>
            {revealed ? "Hide" : "Show"}
          </button>
        )}
      </label>
      <input className="input-field" type={secret && !revealed ? "password" : "text"}
        value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
