"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FiSave, FiArrowLeft, FiImage, FiX, FiArrowUp, FiArrowDown, FiPlus, FiTrash2, FiLayers } from "react-icons/fi";
import Link from "next/link";
import { createProduct, updateProduct } from "@/lib/firestore";
import type { Product, Category, ProductVariant } from "@/lib/types";
import { slugify } from "@/lib/format";
import MediaPicker from "./MediaPicker";

interface Props {
  mode: "create" | "edit";
  initial?: Product & { id: string };
  categories: (Category & { id: string })[];
  masterData: { fabrics: string[]; tags: string[]; occasions: string[] };
}

export default function ProductForm({ mode, initial, categories, masterData }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: initial?.name || "",
    slug: initial?.slug || "",
    description: initial?.description || "",
    category: initial?.category || "",
    subcategory: initial?.subcategory || "",
    fabric: initial?.fabric || "",
    price: initial?.price?.toString() || "",
    compareAtPrice: initial?.compareAtPrice?.toString() || "",
    stock: initial?.stock?.toString() || "0",
    lowStockThreshold: initial?.lowStockThreshold?.toString() || "",
    colors: initial?.color?.join(", ") || "",
    sizes: initial?.sizes?.join(", ") || "Free Size",
    featured: initial?.featured || false,
    bestseller: initial?.bestseller || false,
  });

  const [images, setImages] = useState<string[]>(initial?.images || []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>(initial?.tags || []);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(initial?.occasion || []);
  const [highlights, setHighlights] = useState<string>(initial?.highlights?.join("\n") || "");
  const [careInstructions, setCareInstructions] = useState<string>(initial?.careInstructions?.join("\n") || "");
  const [variants, setVariants] = useState<ProductVariant[]>(initial?.variants || []);

  const removeImage = (i: number) => setImages((prev) => prev.filter((_, idx) => idx !== i));
  const moveImage = (i: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const addPickedImages = (urls: string[]) => {
    setImages((prev) => Array.from(new Set([...prev, ...urls])));
  };

  const toggleTag = (t: string) =>
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  const toggleOccasion = (o: string) =>
    setSelectedOccasions((prev) =>
      prev.includes(o) ? prev.filter((x) => x !== o) : [...prev, o]
    );

  const addVariant = () => {
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setVariants((prev) => [...prev, { id, stock: 0 }]);
  };
  const updateVariant = (id: string, patch: Partial<ProductVariant>) =>
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  const removeVariant = (id: string) =>
    setVariants((prev) => prev.filter((v) => v.id !== id));

  const generateVariants = () => {
    const colors = splitCsv(form.colors);
    const sizes = splitCsv(form.sizes);
    const combos: { size?: string; color?: string }[] = [];
    if (colors.length && sizes.length) {
      for (const s of sizes) for (const c of colors) combos.push({ size: s, color: c });
    } else if (sizes.length) {
      for (const s of sizes) combos.push({ size: s });
    } else if (colors.length) {
      for (const c of colors) combos.push({ color: c });
    }
    if (combos.length === 0) return;
    const existing = new Set(variants.map((v) => `${v.size || ""}|${v.color || ""}`));
    const toAdd = combos.filter((c) => !existing.has(`${c.size || ""}|${c.color || ""}`));
    if (toAdd.length === 0) return;
    setVariants((prev) => [
      ...prev,
      ...toAdd.map((c) => ({
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        size: c.size,
        color: c.color,
        stock: 0,
      })),
    ]);
  };

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const splitCsv = (s: string) =>
    s.split(",").map((x) => x.trim()).filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Name is required");
    if (!form.price || isNaN(Number(form.price))) return toast.error("Valid price required");

    const cleanVariants = variants
      .filter((v) => (v.size && v.size.trim()) || (v.color && v.color.trim()) || v.sku?.trim())
      .map((v) => {
        const clean: ProductVariant = { id: v.id, stock: Number(v.stock) || 0 };
        if (v.sku?.trim()) clean.sku = v.sku.trim();
        if (v.size?.trim()) clean.size = v.size.trim();
        if (v.color?.trim()) clean.color = v.color.trim();
        if (v.price != null && !isNaN(Number(v.price))) clean.price = Number(v.price);
        if (v.compareAtPrice != null && !isNaN(Number(v.compareAtPrice))) clean.compareAtPrice = Number(v.compareAtPrice);
        if (v.image?.trim()) clean.image = v.image.trim();
        return clean;
      });

    const effectiveStock = cleanVariants.length
      ? cleanVariants.reduce((s, v) => s + (v.stock || 0), 0)
      : Number(form.stock) || 0;

    const payload: Omit<Product, "id" | "createdAt" | "updatedAt"> = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      description: form.description.trim(),
      category: form.category.trim(),
      subcategory: form.subcategory.trim() || undefined,
      fabric: form.fabric.trim() || undefined,
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined,
      stock: effectiveStock,
      lowStockThreshold: form.lowStockThreshold ? Number(form.lowStockThreshold) : undefined,
      color: splitCsv(form.colors),
      sizes: splitCsv(form.sizes),
      images: images,
      tags: selectedTags,
      occasion: selectedOccasions,
      featured: form.featured,
      bestseller: form.bestseller,
      variants: cleanVariants.length ? cleanVariants : undefined,
      highlights: highlights.trim()
        ? highlights.split("\n").map((l) => l.trim()).filter(Boolean)
        : undefined,
      careInstructions: careInstructions.trim()
        ? careInstructions.split("\n").map((l) => l.trim()).filter(Boolean)
        : undefined,
    };

    // Strip undefined so Firestore doesn't complain
    Object.keys(payload).forEach((k) => {
      const key = k as keyof typeof payload;
      if (payload[key] === undefined) delete payload[key];
    });

    setBusy(true);
    try {
      if (mode === "create") {
        const id = await createProduct(payload);
        toast.success("Product created");
        router.push(`/products/${id}`);
      } else if (initial) {
        await updateProduct(initial.id, payload);
        toast.success("Product updated");
        router.push("/products");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <Link href="/products" className="btn-outline !px-2">
          <FiArrowLeft />
        </Link>
        <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
          {mode === "create" ? "Add Product" : "Edit Product"}
        </h1>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card space-y-4">
            <h2 className="font-semibold">Basics</h2>
            <div>
              <label className="label">Name *</label>
              <input
                className="input-field"
                value={form.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  if (mode === "create") set("slug", slugify(e.target.value));
                }}
                required
              />
            </div>
            <div>
              <label className="label">Slug</label>
              <input
                className="input-field"
                value={form.slug}
                onChange={(e) => set("slug", e.target.value)}
                placeholder="auto-generated from name"
              />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea
                className="input-field"
                rows={5}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
            <div>
              <label className="label">Highlights <span className="text-xs text-gray-400 font-normal">(one per line, leave empty for auto-generated)</span></label>
              <textarea
                className="input-field"
                rows={4}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                placeholder={"Handwoven by skilled artisans\nPremium quality fabric\nAuthentic zari work\nComes with blouse piece"}
              />
            </div>
            <div>
              <label className="label">Care Instructions <span className="text-xs text-gray-400 font-normal">(one per line, leave empty for auto-generated)</span></label>
              <textarea
                className="input-field"
                rows={4}
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                placeholder={"Dry clean recommended for first wash\nHand wash in cold water\nDo not bleach or wring\nStore in muslin cloth"}
              />
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold">Pricing & Stock</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Price (₹) *</label>
                <input
                  type="number" min="0" step="1"
                  className="input-field"
                  value={form.price}
                  onChange={(e) => set("price", e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Compare at Price (₹)</label>
                <input
                  type="number" min="0" step="1"
                  className="input-field"
                  value={form.compareAtPrice}
                  onChange={(e) => set("compareAtPrice", e.target.value)}
                  placeholder="Original / strike-through price"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Stock</label>
                <input
                  type="number" min="0" step="1"
                  className="input-field"
                  value={form.stock}
                  onChange={(e) => set("stock", e.target.value)}
                />
              </div>
              <div>
                <label className="label">Low-stock threshold</label>
                <input
                  type="number" min="0" step="1"
                  className="input-field"
                  value={form.lowStockThreshold}
                  onChange={(e) => set("lowStockThreshold", e.target.value)}
                  placeholder="Use store default"
                />
                <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                  Triggers low-stock alert. Leave blank to use the store-wide threshold.
                </p>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold">Variants</h2>
            <div>
              <label className="label">Colors</label>
              <input
                className="input-field"
                value={form.colors}
                onChange={(e) => set("colors", e.target.value)}
                placeholder="Red, Maroon, Gold (comma-separated)"
              />
            </div>
            <div>
              <label className="label">Sizes</label>
              <input
                className="input-field"
                value={form.sizes}
                onChange={(e) => set("sizes", e.target.value)}
                placeholder="Free Size, S, M, L (comma-separated)"
              />
            </div>
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-semibold flex items-center gap-2"><FiLayers size={16} /> Per-variant inventory</h2>
                <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                  Optional. Track stock/SKU/price for each size+color combo. When set, the total stock above is auto-calculated.
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-outline" onClick={generateVariants}>
                  <FiPlus size={14} /> Generate from sizes × colors
                </button>
                <button type="button" className="btn-outline" onClick={addVariant}>
                  <FiPlus size={14} /> Add row
                </button>
              </div>
            </div>

            {variants.length === 0 ? (
              <p className="text-xs text-[var(--color-text-secondary)] italic">
                No variants defined — product sells as a single SKU using the stock value above.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[var(--color-text-secondary)]">
                      <th className="py-2 pr-2">SKU</th>
                      <th className="py-2 pr-2">Size</th>
                      <th className="py-2 pr-2">Color</th>
                      <th className="py-2 pr-2">Stock</th>
                      <th className="py-2 pr-2">Price (₹)</th>
                      <th className="py-2 pr-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((v) => (
                      <tr key={v.id} className="border-t border-[var(--color-border)]">
                        <td className="py-1.5 pr-2">
                          <input
                            className="input-field"
                            value={v.sku || ""}
                            onChange={(e) => updateVariant(v.id, { sku: e.target.value })}
                            placeholder="SKU-001"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            className="input-field"
                            value={v.size || ""}
                            onChange={(e) => updateVariant(v.id, { size: e.target.value })}
                            placeholder="M"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            className="input-field"
                            value={v.color || ""}
                            onChange={(e) => updateVariant(v.id, { color: e.target.value })}
                            placeholder="Red"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number" min="0" step="1"
                            className="input-field"
                            value={v.stock}
                            onChange={(e) => updateVariant(v.id, { stock: Number(e.target.value) || 0 })}
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number" min="0" step="1"
                            className="input-field"
                            value={v.price ?? ""}
                            onChange={(e) =>
                              updateVariant(v.id, {
                                price: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            placeholder="base"
                          />
                        </td>
                        <td className="py-1.5">
                          <button
                            type="button"
                            onClick={() => removeVariant(v.id)}
                            className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]"
                            title="Remove variant"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Media</h2>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="btn-outline"
              >
                <FiImage size={14} /> Pick from library
              </button>
            </div>

            {images.length === 0 ? (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="w-full border-2 border-dashed border-[var(--color-border)] rounded-md p-8 text-center text-sm text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-colors"
              >
                <FiImage size={32} className="mx-auto mb-2" />
                No images yet — click to pick or upload
              </button>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {images.map((url, i) => (
                  <div key={url} className="relative aspect-square rounded-md overflow-hidden border border-[var(--color-border)] group">
                    <Image src={url} alt={`Image ${i + 1}`} fill className="object-cover" sizes="(max-width: 768px) 33vw, 16vw" />
                    {i === 0 && (
                      <span className="absolute top-1 left-1 bg-[var(--color-primary)] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider">
                        Main
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between p-1">
                      <div className="flex gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveImage(i, -1)}
                          disabled={i === 0}
                          className="w-6 h-6 rounded bg-white/20 text-white flex items-center justify-center disabled:opacity-30"
                          title="Move up"
                        ><FiArrowUp size={12} /></button>
                        <button
                          type="button"
                          onClick={() => moveImage(i, 1)}
                          disabled={i === images.length - 1}
                          className="w-6 h-6 rounded bg-white/20 text-white flex items-center justify-center disabled:opacity-30"
                          title="Move down"
                        ><FiArrowDown size={12} /></button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeImage(i)}
                        className="w-6 h-6 rounded bg-white/20 text-white hover:bg-[var(--color-error)] flex items-center justify-center"
                        title="Remove"
                      ><FiX size={12} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-[var(--color-text-secondary)]">
              First image is the main display. Hover over a thumbnail to reorder or remove.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="font-semibold">Categorization</h2>
            <div>
              <label className="label">Category</label>
              <input
                className="input-field"
                list="category-list"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                placeholder="e.g. kanchipuram"
              />
              <datalist id="category-list">
                {categories.map((c) => <option key={c.id} value={c.slug} />)}
              </datalist>
            </div>
            <div>
              <label className="label">Subcategory</label>
              <input
                className="input-field"
                value={form.subcategory}
                onChange={(e) => set("subcategory", e.target.value)}
              />
            </div>
            <div>
              <label className="label">Fabric</label>
              {masterData.fabrics.length > 0 ? (
                <select
                  className="input-field"
                  value={form.fabric}
                  onChange={(e) => set("fabric", e.target.value)}
                >
                  <option value="">— Select fabric —</option>
                  {masterData.fabrics.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                  {form.fabric && !masterData.fabrics.includes(form.fabric) && (
                    <option value={form.fabric}>{form.fabric} (legacy)</option>
                  )}
                </select>
              ) : (
                <input
                  className="input-field"
                  value={form.fabric}
                  onChange={(e) => set("fabric", e.target.value)}
                  placeholder="Add fabrics in Master Data first"
                />
              )}
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                Manage fabrics in <Link href="/master-data" className="text-[var(--color-primary)] hover:underline">Master Data</Link>.
              </p>
            </div>

            <div>
              <label className="label">Tags</label>
              {masterData.tags.length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)] italic">
                  Add tags in <Link href="/master-data" className="text-[var(--color-primary)] hover:underline">Master Data</Link>.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {masterData.tags.map((t) => {
                    const active = selectedTags.includes(t);
                    return (
                      <button
                        type="button"
                        key={t}
                        onClick={() => toggleTag(t)}
                        className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                          active
                            ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                            : "bg-white text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              )}
              {selectedTags.filter((t) => !masterData.tags.includes(t)).length > 0 && (
                <p className="text-xs text-[var(--color-warning)] mt-1">
                  Legacy tags: {selectedTags.filter((t) => !masterData.tags.includes(t)).join(", ")}
                </p>
              )}
            </div>

            <div>
              <label className="label">Occasion</label>
              {masterData.occasions.length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)] italic">
                  Add occasions in <Link href="/master-data" className="text-[var(--color-primary)] hover:underline">Master Data</Link>.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {masterData.occasions.map((o) => {
                    const active = selectedOccasions.includes(o);
                    return (
                      <button
                        type="button"
                        key={o}
                        onClick={() => toggleOccasion(o)}
                        className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                          active
                            ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                            : "bg-white text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-primary)]"
                        }`}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
              )}
              {selectedOccasions.filter((o) => !masterData.occasions.includes(o)).length > 0 && (
                <p className="text-xs text-[var(--color-warning)] mt-1">
                  Legacy: {selectedOccasions.filter((o) => !masterData.occasions.includes(o)).join(", ")}
                </p>
              )}
            </div>
          </div>

          <div className="card space-y-3">
            <h2 className="font-semibold">Visibility</h2>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => set("featured", e.target.checked)}
              />
              Featured on homepage
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.bestseller}
                onChange={(e) => set("bestseller", e.target.checked)}
              />
              Mark as bestseller
            </label>
          </div>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            <FiSave /> {busy ? "Saving…" : mode === "create" ? "Create Product" : "Save Changes"}
          </button>
        </div>
      </div>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={addPickedImages}
        multiple
      />
    </form>
  );
}
