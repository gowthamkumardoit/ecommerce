import { algoliasearch } from "algoliasearch";
import type { Algoliasearch } from "algoliasearch";

const APP_ID = process.env.ALGOLIA_APP_ID;
const ADMIN_KEY = process.env.ALGOLIA_ADMIN_KEY;
export const PRODUCTS_INDEX = process.env.ALGOLIA_PRODUCTS_INDEX || "products";

let _client: Algoliasearch | null = null;

export function isAlgoliaConfigured(): boolean {
  return !!(APP_ID && ADMIN_KEY);
}

export function algolia(): Algoliasearch | null {
  if (!isAlgoliaConfigured()) return null;
  if (!_client) _client = algoliasearch(APP_ID!, ADMIN_KEY!);
  return _client;
}

/** Shape we store in Algolia — only fields worth searching/faceting. */
export interface ProductSearchRecord {
  objectID: string;
  name: string;
  slug: string;
  description?: string;
  category?: string;
  subcategory?: string;
  fabric?: string;
  color?: string[];
  sizes?: string[];
  tags?: string[];
  occasion?: string[];
  price: number;
  compareAtPrice?: number;
  stock: number;
  image?: string;
  featured?: boolean;
  bestseller?: boolean;
  views?: number;
  // numeric timestamp for custom ranking
  createdAtMs?: number;
}

export function buildRecord(productId: string, p: Record<string, unknown>): ProductSearchRecord {
  const createdAt = p.createdAt;
  let createdAtMs: number | undefined;
  if (createdAt && typeof createdAt === "object" && "toDate" in createdAt) {
    try { createdAtMs = (createdAt as { toDate: () => Date }).toDate().getTime(); } catch { /* skip */ }
  } else if (typeof createdAt === "string" || typeof createdAt === "number") {
    createdAtMs = new Date(createdAt).getTime();
  }

  const images = Array.isArray(p.images) ? (p.images as string[]) : [];

  const rec: ProductSearchRecord = {
    objectID: productId,
    name: String(p.name || ""),
    slug: String(p.slug || productId),
    description: typeof p.description === "string" ? p.description.slice(0, 800) : undefined,
    category: typeof p.category === "string" ? p.category : undefined,
    subcategory: typeof p.subcategory === "string" ? p.subcategory : undefined,
    fabric: typeof p.fabric === "string" ? p.fabric : undefined,
    color: Array.isArray(p.color) ? (p.color as string[]) : undefined,
    sizes: Array.isArray(p.sizes) ? (p.sizes as string[]) : undefined,
    tags: Array.isArray(p.tags) ? (p.tags as string[]) : undefined,
    occasion: Array.isArray(p.occasion) ? (p.occasion as string[]) : undefined,
    price: Number(p.price || 0),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : undefined,
    stock: Number(p.stock || 0),
    image: images[0],
    featured: !!p.featured,
    bestseller: !!p.bestseller,
    views: typeof p.views === "number" ? p.views : undefined,
    createdAtMs,
  };

  // Strip undefined
  const bag = rec as unknown as Record<string, unknown>;
  Object.keys(bag).forEach((k) => {
    if (bag[k] === undefined) delete bag[k];
  });

  return rec;
}

/** Index settings — applied once on first sync (or manually via `configureIndex`). */
export const INDEX_SETTINGS = {
  searchableAttributes: [
    "unordered(name)",
    "unordered(fabric)",
    "unordered(tags)",
    "unordered(category,subcategory,occasion)",
    "unordered(color)",
    "unordered(description)",
  ],
  attributesForFaceting: [
    "searchable(category)",
    "searchable(fabric)",
    "searchable(color)",
    "searchable(occasion)",
    "searchable(tags)",
    "filterOnly(stock)",
  ],
  customRanking: ["desc(featured)", "desc(bestseller)", "desc(views)", "desc(createdAtMs)"],
  attributesToHighlight: ["name", "fabric", "description"],
  attributesToSnippet: ["description:20"],
  ranking: ["typo", "geo", "words", "filters", "proximity", "attribute", "exact", "custom"],
};
