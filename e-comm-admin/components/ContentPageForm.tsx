"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FiArrowLeft, FiSave } from "react-icons/fi";
import { createContentPage, updateContentPage } from "@/lib/firestore-content";
import { slugify } from "@/lib/format";
import type { ContentPage } from "@/lib/types";

interface Props {
  mode: "create" | "edit";
  initial?: ContentPage & { id: string };
}

export default function ContentPageForm({ mode, initial }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: initial?.title || "",
    slug: initial?.slug || "",
    body: initial?.body || "",
    metaTitle: initial?.metaTitle || "",
    metaDescription: initial?.metaDescription || "",
    published: initial?.published ?? true,
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("Title required");
    if (!form.body.trim()) return toast.error("Body required");
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: (form.slug || slugify(form.title)).trim(),
        body: form.body,
        metaTitle: form.metaTitle.trim() || undefined,
        metaDescription: form.metaDescription.trim() || undefined,
        published: form.published,
      };
      Object.keys(payload).forEach((k) => {
        if ((payload as Record<string, unknown>)[k] === undefined) delete (payload as Record<string, unknown>)[k];
      });
      if (mode === "create") {
        const id = await createContentPage(payload as Parameters<typeof createContentPage>[0]);
        toast.success("Created");
        router.push(`/content-pages/${id}`);
      } else if (initial) {
        await updateContentPage(initial.id, payload);
        toast.success("Updated");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/content-pages" className="btn-outline !px-2"><FiArrowLeft /></Link>
        <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
          {mode === "create" ? "New Page" : "Edit Page"}
        </h1>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card space-y-4">
            <div>
              <label className="label">Title *</label>
              <input className="input-field" value={form.title}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm((f) => ({ ...f, title: v, slug: mode === "create" ? slugify(v) : f.slug }));
                }} />
            </div>
            <div>
              <label className="label">Slug *</label>
              <input className="input-field" value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                Lives at <code>/pages/{form.slug || "your-slug"}</code>
              </p>
            </div>
            <div>
              <label className="label">Body *</label>
              <textarea className="input-field font-mono text-xs" rows={18}
                value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder={"HTML or plain text.\n\nYou can use <h2>, <p>, <ul>, <a>, <strong>, <img> …"} />
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                HTML is allowed. Line breaks are preserved automatically.
              </p>
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold">SEO</h2>
            <div>
              <label className="label">Meta Title</label>
              <input className="input-field" value={form.metaTitle}
                onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                placeholder="Overrides page title in search results" />
            </div>
            <div>
              <label className="label">Meta Description</label>
              <textarea className="input-field" rows={2} value={form.metaDescription}
                onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                placeholder="150–160 characters for Google snippet" />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-3">
            <h2 className="font-semibold">Visibility</h2>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })} />
              Published (visible on storefront)
            </label>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            <FiSave /> {busy ? "Saving…" : mode === "create" ? "Create page" : "Save changes"}
          </button>
        </div>
      </div>
    </form>
  );
}
