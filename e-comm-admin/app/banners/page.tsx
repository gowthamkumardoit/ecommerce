"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX, FiImage } from "react-icons/fi";
import { createBanner, deleteBanner, getBanners, updateBanner } from "@/lib/firestore";
import type { Banner } from "@/lib/types";
import { formatDate } from "@/lib/format";
import MediaPicker from "@/components/MediaPicker";
import { confirmDialog } from "@/components/Dialog";

type Draft = {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  image: string;
  order: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
};
const empty: Draft = { title: "", subtitle: "", ctaLabel: "", ctaHref: "", image: "", order: "0", active: true, startsAt: "", endsAt: "" };

export default function BannersPage() {
  const [banners, setBanners] = useState<(Banner & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = () => {
    setLoading(true);
    getBanners().then(setBanners).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const save = async () => {
    if (!draft.title.trim() || !draft.image.trim()) return toast.error("Title & image required");
    setBusy(true);
    try {
      const payload = {
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim(),
        ctaLabel: draft.ctaLabel.trim(),
        ctaHref: draft.ctaHref.trim(),
        image: draft.image.trim(),
        order: Number(draft.order) || 0,
        active: draft.active,
        startsAt: draft.startsAt ? new Date(draft.startsAt) : null,
        endsAt: draft.endsAt ? new Date(draft.endsAt) : null,
      };
      if (editingId) await updateBanner(editingId, payload);
      else await createBanner(payload);
      toast.success(editingId ? "Updated" : "Created");
      setDraft(empty); setEditingId(null); setOpen(false);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const edit = (b: Banner & { id: string }) => {
    setEditingId(b.id);
    setDraft({
      title: b.title,
      subtitle: b.subtitle || "",
      ctaLabel: b.ctaLabel || "",
      ctaHref: b.ctaHref || "",
      image: b.image,
      order: String(b.order || 0),
      active: b.active,
      startsAt: "",
      endsAt: "",
    });
    setOpen(true);
  };

  const remove = async (b: Banner & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete banner?",
      description: `"${b.title}" will be permanently removed.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteBanner(b.id);
    toast.success("Deleted");
    setBanners((prev) => prev.filter((x) => x.id !== b.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiImage size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Banners</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">Homepage hero slides / promotional banners</p>
          </div>
        </div>
        {!open && <button className="btn-primary" onClick={() => { setDraft(empty); setEditingId(null); setOpen(true); }}><FiPlus /> New Banner</button>}
      </div>

      {open && (
        <div className="card mb-6 space-y-4">
          <h2 className="font-semibold">{editingId ? "Edit Banner" : "New Banner"}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Title *</label>
              <input className="input-field" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div>
              <label className="label">Subtitle</label>
              <input className="input-field" value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} />
            </div>
            <div>
              <label className="label">CTA Label</label>
              <input className="input-field" value={draft.ctaLabel} onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })} placeholder="Shop Now" />
            </div>
            <div>
              <label className="label">CTA URL</label>
              <input className="input-field" value={draft.ctaHref} onChange={(e) => setDraft({ ...draft, ctaHref: e.target.value })} placeholder="/shop?tag=new" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Image *</label>
              {draft.image ? (
                <div className="flex items-start gap-3">
                  <div className="relative w-40 h-24 rounded overflow-hidden bg-[var(--color-surface)] border border-[var(--color-border)]">
                    <Image src={draft.image} alt="Banner preview" fill className="object-cover" sizes="160px" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <button type="button" className="btn-outline" onClick={() => setPickerOpen(true)}><FiImage size={14} /> Change</button>
                    <button type="button" className="btn-outline hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => setDraft({ ...draft, image: "" })}><FiX size={14} /> Remove</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn-outline" onClick={() => setPickerOpen(true)}><FiImage size={14} /> Pick or upload image</button>
              )}
            </div>
            <div>
              <label className="label">Order</label>
              <input type="number" className="input-field" value={draft.order} onChange={(e) => setDraft({ ...draft, order: e.target.value })} />
            </div>
            <div>
              <label className="label">Starts</label>
              <input type="date" className="input-field" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
            </div>
            <div>
              <label className="label">Ends</label>
              <input type="date" className="input-field" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={busy}><FiSave /> Save</button>
            <button className="btn-outline" onClick={() => { setOpen(false); setEditingId(null); }}><FiX /> Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : banners.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No banners yet.</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {banners.map((b) => (
            <div key={b.id} className="card">
              {b.image && (
                <div className="relative w-full h-40 mb-3 rounded overflow-hidden bg-[var(--color-surface)]">
                  <Image src={b.image} alt={b.title} fill className="object-cover" />
                </div>
              )}
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold">{b.title}</h3>
                <span className={`badge ${b.active ? "badge-success" : "badge-neutral"}`}>
                  {b.active ? "Active" : "Paused"}
                </span>
              </div>
              {b.subtitle && <p className="text-xs text-[var(--color-text-secondary)] mb-1">{b.subtitle}</p>}
              <p className="text-xs text-[var(--color-text-secondary)]">Order: {b.order} · {b.ctaHref || "no link"}</p>
              {(b.startsAt || b.endsAt) && (
                <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                  {formatDate(b.startsAt)} → {formatDate(b.endsAt)}
                </p>
              )}
              <div className="flex gap-2 mt-3">
                <button className="btn-outline flex-1" onClick={() => edit(b)}><FiEdit2 size={14} /> Edit</button>
                <button className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(b)}><FiTrash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(urls) => { if (urls[0]) setDraft((d) => ({ ...d, image: urls[0] })); }}
        multiple={false}
      />
    </div>
  );
}
