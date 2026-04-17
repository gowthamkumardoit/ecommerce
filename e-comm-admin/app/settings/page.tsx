"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiSave, FiSettings } from "react-icons/fi";
import { getSettings, saveSettings } from "@/lib/firestore";
import type { StoreSettings } from "@/lib/types";

export default function SettingsPage() {
  const [data, setData] = useState<StoreSettings>({
    storeName: "Drape",
    tagline: "",
    contactEmail: "",
    contactPhone: "",
    address: "",
    currency: "INR",
    taxPercent: 0,
    lowStockThreshold: 5,
    announcementBar: "",
    social: {},
    seo: {},
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSettings()
      .then((s) => setData({ ...data, ...s, social: s.social || {}, seo: s.seo || {} }))
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      await saveSettings(data);
      toast.success("Saved");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiSettings size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Store Settings</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Store-wide configuration</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card space-y-4">
          <h2 className="font-semibold">General</h2>
          <div>
            <label className="label">Store Name</label>
            <input className="input-field" value={data.storeName} onChange={(e) => setData({ ...data, storeName: e.target.value })} />
          </div>
          <div>
            <label className="label">Tagline</label>
            <input className="input-field" value={data.tagline || ""} onChange={(e) => setData({ ...data, tagline: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact Email</label>
            <input type="email" className="input-field" value={data.contactEmail || ""} onChange={(e) => setData({ ...data, contactEmail: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact Phone</label>
            <input className="input-field" value={data.contactPhone || ""} onChange={(e) => setData({ ...data, contactPhone: e.target.value })} />
          </div>
          <div>
            <label className="label">Address</label>
            <textarea className="input-field" rows={2} value={data.address || ""} onChange={(e) => setData({ ...data, address: e.target.value })} />
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold">Commerce</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Currency</label>
              <input className="input-field" value={data.currency} onChange={(e) => setData({ ...data, currency: e.target.value })} />
            </div>
            <div>
              <label className="label">Tax %</label>
              <input type="number" className="input-field" value={data.taxPercent} onChange={(e) => setData({ ...data, taxPercent: Number(e.target.value) || 0 })} />
            </div>
          </div>
          <div>
            <label className="label">Low stock threshold</label>
            <input type="number" className="input-field" value={data.lowStockThreshold} onChange={(e) => setData({ ...data, lowStockThreshold: Number(e.target.value) || 0 })} />
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">Products below this count appear in low-stock alerts.</p>
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold">Social</h2>
          <div>
            <label className="label">Instagram</label>
            <input className="input-field" value={data.social?.instagram || ""} onChange={(e) => setData({ ...data, social: { ...data.social, instagram: e.target.value } })} />
          </div>
          <div>
            <label className="label">Facebook</label>
            <input className="input-field" value={data.social?.facebook || ""} onChange={(e) => setData({ ...data, social: { ...data.social, facebook: e.target.value } })} />
          </div>
          <div>
            <label className="label">Twitter / X</label>
            <input className="input-field" value={data.social?.twitter || ""} onChange={(e) => setData({ ...data, social: { ...data.social, twitter: e.target.value } })} />
          </div>
          <div>
            <label className="label">YouTube</label>
            <input className="input-field" value={data.social?.youtube || ""} onChange={(e) => setData({ ...data, social: { ...data.social, youtube: e.target.value } })} />
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold">SEO</h2>
          <div>
            <label className="label">Default Title</label>
            <input className="input-field" value={data.seo?.defaultTitle || ""} onChange={(e) => setData({ ...data, seo: { ...data.seo, defaultTitle: e.target.value } })} />
          </div>
          <div>
            <label className="label">Default Description</label>
            <textarea className="input-field" rows={3} value={data.seo?.defaultDescription || ""} onChange={(e) => setData({ ...data, seo: { ...data.seo, defaultDescription: e.target.value } })} />
          </div>
        </div>
      </div>

      <div className="mt-6">
        <button className="btn-primary" onClick={save} disabled={busy}><FiSave /> {busy ? "Saving…" : "Save Settings"}</button>
      </div>
    </div>
  );
}
