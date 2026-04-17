"use client";

import { use, useEffect, useState } from "react";
import ProductForm from "@/components/ProductForm";
import { getAllMetadata, getCategories, getProductById } from "@/lib/firestore";
import type { Category, Product } from "@/lib/types";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [product, setProduct] = useState<(Product & { id: string }) | null>(null);
  const [categories, setCategories] = useState<(Category & { id: string })[]>([]);
  const [masterData, setMasterData] = useState({ fabrics: [] as string[], tags: [] as string[], occasions: [] as string[] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [p, c, m] = await Promise.all([getProductById(id), getCategories(), getAllMetadata()]);
        if (!p) setError("Product not found");
        else setProduct(p);
        setCategories(c);
        setMasterData(m);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  if (error || !product) return <div className="p-8 text-center text-sm text-[var(--color-error)]">{error || "Not found"}</div>;
  return <ProductForm mode="edit" initial={product} categories={categories} masterData={masterData} />;
}
