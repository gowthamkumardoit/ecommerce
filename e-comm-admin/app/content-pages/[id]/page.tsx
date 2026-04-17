"use client";

import { use, useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import ContentPageForm from "@/components/ContentPageForm";
import type { ContentPage } from "@/lib/types";

export default function EditContentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [page, setPage] = useState<(ContentPage & { id: string }) | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDoc(doc(db, "content_pages", id))
      .then((s) => setPage(s.exists() ? ({ id: s.id, ...s.data() } as ContentPage & { id: string }) : null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  if (!page) return <div className="p-8 text-center text-sm">Page not found.</div>;
  return <ContentPageForm mode="edit" initial={page} />;
}
