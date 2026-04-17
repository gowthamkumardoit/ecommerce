"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiDownload, FiUpload, FiZap } from "react-icons/fi";
import { createProduct, deleteProduct, getProducts, updateProduct } from "@/lib/firestore";
import type { Product, ProductVariant } from "@/lib/types";
import { formatINR, slugify } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";
import { confirmDialog } from "@/components/Dialog";

export default function ProductsPage() {
  const [products, setProducts] = useState<(Product & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<"price_percent" | "price_flat" | "stock_set" | "tag_add" | "delete">("price_percent");
  const [bulkValue, setBulkValue] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      setProducts(await getProducts());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const filtered = products.filter((p) => {
    if (category && p.category !== category) return false;
    if (search && !p.name?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 20);

  const toggleSelect = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((p) => p.id)));
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirmDialog({
      title: "Delete product?",
      description: `"${name}" will be permanently removed. This cannot be undone.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteProduct(id);
      toast.success("Product deleted");
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const runBulk = async () => {
    const items = filtered.filter((p) => selected.has(p.id));
    if (items.length === 0) return toast.error("Select some products");
    const v = bulkValue.trim();

    if (bulkAction === "delete") {
      const ok = await confirmDialog({
        title: `Delete ${items.length} products?`,
        description: "All selected products will be permanently removed. This cannot be undone.",
        tone: "danger",
        confirmLabel: `Delete ${items.length}`,
      });
      if (!ok) return;
      try {
        for (const p of items) await deleteProduct(p.id);
        toast.success("Deleted");
        setSelected(new Set());
        load();
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed");
      }
      return;
    }

    if (!v) return toast.error("Enter a value");

    try {
      for (const p of items) {
        if (bulkAction === "price_percent") {
          const pct = Number(v);
          const next = Math.round(p.price * (1 + pct / 100));
          await updateProduct(p.id, { price: next });
        } else if (bulkAction === "price_flat") {
          await updateProduct(p.id, { price: Number(v) });
        } else if (bulkAction === "stock_set") {
          await updateProduct(p.id, { stock: Number(v) });
        } else if (bulkAction === "tag_add") {
          const tags = Array.from(new Set([...(p.tags || []), v]));
          await updateProduct(p.id, { tags });
        }
      }
      toast.success(`Updated ${items.length} products`);
      setSelected(new Set());
      setBulkOpen(false);
      setBulkValue("");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const exportCsv = () => {
    const header = "name,slug,description,category,fabric,price,compareAtPrice,stock,featured,bestseller,colors,sizes,tags,occasion,images,variants";
    const rows = filtered.map((p) =>
      [
        p.name,
        p.slug,
        (p.description || "").replace(/\n/g, " "),
        p.category,
        p.fabric || "",
        p.price,
        p.compareAtPrice || "",
        p.stock ?? 0,
        p.featured ? "true" : "false",
        p.bestseller ? "true" : "false",
        (p.color || []).join("|"),
        (p.sizes || []).join("|"),
        (p.tags || []).join("|"),
        (p.occasion || []).join("|"),
        (p.images || []).join("|"),
        p.variants && p.variants.length ? JSON.stringify(p.variants) : "",
      ]
        .map((cell) => {
          const s = String(cell);
          if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
          return s;
        })
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseCsv = (text: string): Record<string, string>[] => {
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const parseLine = (line: string): string[] => {
      const out: string[] = [];
      let cur = "", inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inQ) {
          if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
          else if (c === '"') inQ = false;
          else cur += c;
        } else {
          if (c === '"') inQ = true;
          else if (c === ",") { out.push(cur); cur = ""; }
          else cur += c;
        }
      }
      out.push(cur);
      return out;
    };
    const header = parseLine(lines[0]);
    return lines.slice(1).map((l) => {
      const cells = parseLine(l);
      const obj: Record<string, string> = {};
      header.forEach((h, i) => (obj[h] = cells[i] || ""));
      return obj;
    });
  };

  const parseVariants = (raw: string): ProductVariant[] | undefined => {
    const s = (raw || "").trim();
    if (!s) return undefined;
    try {
      const parsed: unknown = JSON.parse(s);
      if (!Array.isArray(parsed)) return undefined;
      const out: ProductVariant[] = [];
      for (const v of parsed) {
        if (!v || typeof v !== "object") continue;
        const row = v as Record<string, unknown>;
        const id =
          (typeof row.id === "string" && row.id.trim()) ||
          (typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
        const clean: ProductVariant = { id, stock: Number(row.stock) || 0 };
        if (typeof row.sku === "string" && row.sku.trim()) clean.sku = row.sku.trim();
        if (typeof row.size === "string" && row.size.trim()) clean.size = row.size.trim();
        if (typeof row.color === "string" && row.color.trim()) clean.color = row.color.trim();
        if (row.price != null && !isNaN(Number(row.price))) clean.price = Number(row.price);
        if (row.compareAtPrice != null && !isNaN(Number(row.compareAtPrice))) clean.compareAtPrice = Number(row.compareAtPrice);
        if (typeof row.image === "string" && row.image.trim()) clean.image = row.image.trim();
        out.push(clean);
      }
      return out.length ? out : undefined;
    } catch {
      return undefined;
    }
  };

  const importCsv = async (file: File) => {
    const text = await file.text();
    const rows = parseCsv(text);
    if (rows.length === 0) return toast.error("Empty CSV");
    const ok = await confirmDialog({
      title: `Import ${rows.length} products?`,
      description:
        "Existing products with matching slugs will be updated; new slugs will be created.",
      tone: "warning",
      confirmLabel: "Import",
    });
    if (!ok) return;
    let created = 0, updated = 0, variantErrors = 0;
    try {
      for (const r of rows) {
        const slug = r.slug || slugify(r.name || "");
        if (!slug) continue;
        const existing = products.find((p) => p.slug === slug);

        let variants: ProductVariant[] | undefined;
        if (r.variants?.trim()) {
          variants = parseVariants(r.variants);
          if (!variants) variantErrors++;
        }

        const variantStock = variants?.reduce((s, v) => s + (v.stock || 0), 0);

        const payload: Partial<Product> = {
          name: r.name || "",
          slug,
          description: r.description || "",
          category: r.category || "",
          fabric: r.fabric || undefined,
          price: Number(r.price) || 0,
          compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : undefined,
          stock: variantStock ?? (Number(r.stock) || 0),
          featured: r.featured === "true",
          bestseller: r.bestseller === "true",
          color: (r.colors || "").split("|").filter(Boolean),
          sizes: (r.sizes || "").split("|").filter(Boolean),
          tags: (r.tags || "").split("|").filter(Boolean),
          occasion: (r.occasion || "").split("|").filter(Boolean),
          images: (r.images || "").split("|").filter(Boolean),
          variants,
        };
        Object.keys(payload).forEach((k) => {
          if ((payload as Record<string, unknown>)[k] === undefined) delete (payload as Record<string, unknown>)[k];
        });
        if (existing) {
          await updateProduct(existing.id, payload);
          updated++;
        } else {
          await createProduct(payload as Parameters<typeof createProduct>[0]);
          created++;
        }
      }
      const tail = variantErrors ? ` · ${variantErrors} row(s) had unparseable variants` : "";
      toast.success(`${created} created · ${updated} updated${tail}`);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Products</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">{products.length} total{selected.size ? ` · ${selected.size} selected` : ""}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn-outline" onClick={exportCsv}><FiDownload /> Export CSV</button>
          <label className="btn-outline cursor-pointer">
            <FiUpload /> Import CSV
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
          </label>
          {selected.size > 0 && (
            <button className="btn-outline" onClick={() => setBulkOpen(!bulkOpen)}><FiZap /> Bulk action</button>
          )}
          <Link href="/products/new" className="btn-primary"><FiPlus /> Add Product</Link>
        </div>
      </div>

      {bulkOpen && selected.size > 0 && (
        <div className="card mb-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="label">Action on {selected.size} selected</label>
            <select className="input-field" value={bulkAction} onChange={(e) => setBulkAction(e.target.value as typeof bulkAction)}>
              <option value="price_percent">Adjust price by %</option>
              <option value="price_flat">Set price to (₹)</option>
              <option value="stock_set">Set stock to</option>
              <option value="tag_add">Add tag</option>
              <option value="delete">Delete</option>
            </select>
          </div>
          {bulkAction !== "delete" && (
            <div className="flex-1 min-w-[150px]">
              <label className="label">Value</label>
              <input className="input-field" value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
                placeholder={bulkAction === "price_percent" ? "-10 or 10" : bulkAction === "tag_add" ? "new-tag" : "1000"} />
            </div>
          )}
          <button className="btn-primary" onClick={runBulk}>Run</button>
          <button className="btn-outline" onClick={() => { setBulkOpen(false); setBulkValue(""); }}>Cancel</button>
        </div>
      )}

      <div className="card mb-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <input className="input-field pl-10" placeholder="Search by name…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field sm:max-w-[220px]" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No products found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">
                    <input type="checkbox" checked={selected.size > 0 && selected.size === filtered.length} onChange={toggleAll} />
                  </th>
                  <th className="table-th">Product</th>
                  <th className="table-th">Category</th>
                  <th className="table-th">Price</th>
                  <th className="table-th">Stock</th>
                  <th className="table-th">Flags</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((p) => (
                  <tr key={p.id}>
                    <td className="table-td">
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} />
                    </td>
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        {p.images?.[0] ? (
                          <Image src={p.images[0]} alt={p.name} width={48} height={48} className="rounded object-cover w-12 h-12 shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded bg-[var(--color-surface)] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium truncate">{p.name}</div>
                          <div className="text-xs text-[var(--color-text-secondary)] truncate">{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="table-td capitalize">{p.category || "—"}</td>
                    <td className="table-td font-medium">{formatINR(p.price)}</td>
                    <td className="table-td">
                      <span className={`badge ${(p.stock ?? 0) < 5 ? "badge-warning" : "badge-neutral"}`}>{p.stock ?? 0}</span>
                    </td>
                    <td className="table-td">
                      <div className="flex flex-wrap gap-1">
                        {p.featured && <span className="badge badge-info">Featured</span>}
                        {p.bestseller && <span className="badge badge-success">Bestseller</span>}
                      </div>
                    </td>
                    <td className="table-td">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/products/${p.id}`} className="btn-outline !py-1.5 !px-2.5"><FiEdit2 size={14} /></Link>
                        <button onClick={() => handleDelete(p.id, p.name)} className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]">
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={page} totalPages={totalPages} total={total} pageSize={pageSize}
              onPageChange={setPage} onPageSizeChange={setPageSize}
            />
          </div>
        )}
      </div>
    </div>
  );
}
