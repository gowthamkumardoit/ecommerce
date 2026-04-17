"use client";

import { useEffect, useState } from "react";
import ProductForm from "@/components/ProductForm";
import { getAllMetadata, getCategories } from "@/lib/firestore";
import type { Category } from "@/lib/types";

export default function NewProductPage() {
  const [categories, setCategories] = useState<(Category & { id: string })[]>([]);
  const [masterData, setMasterData] = useState({ fabrics: [] as string[], tags: [] as string[], occasions: [] as string[] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getCategories(), getAllMetadata()])
      .then(([c, m]) => {
        setCategories(c);
        setMasterData(m);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  return <ProductForm mode="create" categories={categories} masterData={masterData} />;
}
