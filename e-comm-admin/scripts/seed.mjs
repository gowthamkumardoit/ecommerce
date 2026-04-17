import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const sa = JSON.parse(readFileSync(new URL("../serviceAccountKey.json", import.meta.url), "utf8"));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const categories = [
  { name: "Silk Sarees", slug: "silk-sarees", description: "Luxurious pure silk sarees handwoven by master artisans", image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=600&fit=crop" },
  { name: "Banarasi Sarees", slug: "banarasi-sarees", description: "Exquisite Banarasi silk sarees with intricate zari work", image: "https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=800&h=600&fit=crop" },
  { name: "Kanchipuram Sarees", slug: "kanchipuram-sarees", description: "Authentic Kanchipuram silk sarees from Tamil Nadu", image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=600&fit=crop" },
  { name: "Cotton Sarees", slug: "cotton-sarees", description: "Comfortable and elegant cotton sarees for daily wear", image: "https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=800&h=600&fit=crop" },
  { name: "Designer Sarees", slug: "designer-sarees", description: "Contemporary designer sarees for the modern woman", image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=600&fit=crop" },
  { name: "Accessories", slug: "accessories", description: "Complete your look with matching blouses, jewelry & more", image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&h=600&fit=crop" },
];

const products = [
  {
    name: "Royal Kanchipuram Silk Saree",
    slug: "royal-kanchipuram-silk-saree",
    description: "A stunning pure Kanchipuram silk saree in deep maroon with intricate gold zari border. Handwoven by skilled artisans of Kanchipuram, featuring traditional temple motifs and a rich pallu. Perfect for weddings and festive occasions.",
    price: 15999, compareAtPrice: 19999,
    category: "kanchipuram-sarees", fabric: "Pure Silk",
    color: ["Maroon", "Gold"], sizes: ["Free Size"],
    images: [
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=1000&fit=crop",
      "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=1000&fit=crop",
    ],
    stock: 15, featured: true, bestseller: true,
    tags: ["premium", "wedding", "bestseller", "new"],
    occasion: ["Wedding", "Festival", "Reception"],
  },
  {
    name: "Banarasi Silk Saree - Emerald Green",
    slug: "banarasi-silk-saree-emerald-green",
    description: "Elegant Banarasi silk saree in emerald green with gold and silver brocade work. The intricate floral jaal pattern across the body and the ornate border make this a masterpiece of Banarasi weaving tradition.",
    price: 12999, compareAtPrice: 16999,
    category: "banarasi-sarees", fabric: "Banarasi Silk",
    color: ["Green", "Gold"], sizes: ["Free Size"],
    images: [
      "https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=800&h=1000&fit=crop",
      "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=1000&fit=crop",
    ],
    stock: 20, featured: true, bestseller: true,
    tags: ["premium", "wedding", "bestseller"],
    occasion: ["Wedding", "Festival", "Party"],
  },
  {
    name: "Pure Mysore Silk Saree",
    slug: "pure-mysore-silk-saree",
    description: "Classic Mysore silk saree in royal blue with a traditional gold kasuti border. Known for its sheer texture and lightweight drape, ideal for both formal events and special celebrations.",
    price: 8999, compareAtPrice: 11999,
    category: "silk-sarees", fabric: "Mysore Silk",
    color: ["Blue", "Gold"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=1000&fit=crop"],
    stock: 25, featured: true, bestseller: false,
    tags: ["premium", "new"], occasion: ["Festival", "Party", "Formal"],
  },
  {
    name: "Chanderi Cotton Silk Saree",
    slug: "chanderi-cotton-silk-saree",
    description: "Lightweight Chanderi cotton silk saree in soft pink with delicate zari motifs. The sheer fabric and subtle shimmer make it ideal for day events, office wear, and casual celebrations.",
    price: 4999, compareAtPrice: 6499,
    category: "cotton-sarees", fabric: "Cotton Silk",
    color: ["Pink", "Gold"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=800&h=1000&fit=crop"],
    stock: 30, featured: false, bestseller: true,
    tags: ["bestseller", "office-wear"], occasion: ["Office", "Casual", "Day Event"],
  },
  {
    name: "Designer Embroidered Saree",
    slug: "designer-embroidered-saree",
    description: "Contemporary designer saree featuring exquisite thread embroidery on premium georgette fabric. The modern floral design with sequin highlights creates a perfect fusion of tradition and trend.",
    price: 7499, compareAtPrice: 9999,
    category: "designer-sarees", fabric: "Georgette",
    color: ["Red", "Silver"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=1000&fit=crop"],
    stock: 18, featured: true, bestseller: false,
    tags: ["new", "party-wear"], occasion: ["Party", "Reception", "Cocktail"],
  },
  {
    name: "Temple Border Silk Saree",
    slug: "temple-border-silk-saree",
    description: "Traditional silk saree with iconic temple border design in deep purple and gold. The classic checks pattern on the body and rich pallu with peacock motifs showcase the heritage of South Indian weaving.",
    price: 11999, compareAtPrice: 14999,
    category: "silk-sarees", fabric: "Pure Silk",
    color: ["Purple", "Gold"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=1000&fit=crop"],
    stock: 12, featured: false, bestseller: true,
    tags: ["premium", "bestseller", "traditional"],
    occasion: ["Wedding", "Temple", "Festival"],
  },
  {
    name: "Tussar Silk Saree - Natural",
    slug: "tussar-silk-saree-natural",
    description: "Handcrafted Tussar silk saree in natural beige with Madhubani hand-painted motifs. Each piece is unique, featuring traditional folk art depicting nature and mythology.",
    price: 6999, compareAtPrice: 8999,
    category: "silk-sarees", fabric: "Tussar Silk",
    color: ["Beige", "Multi"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=800&h=1000&fit=crop"],
    stock: 10, featured: false, bestseller: false,
    tags: ["handcrafted", "new", "artisan"],
    occasion: ["Casual", "Art Event", "Festival"],
  },
  {
    name: "Bridal Red Banarasi Saree",
    slug: "bridal-red-banarasi-saree",
    description: "The quintessential bridal Banarasi saree in auspicious red with heavy gold zari work. Features traditional kalga and bel patterns across the body and an elaborate pallu with ornate mughal motifs.",
    price: 24999, compareAtPrice: 32999,
    category: "banarasi-sarees", fabric: "Pure Banarasi Silk",
    color: ["Red", "Gold"], sizes: ["Free Size"],
    images: [
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=1000&fit=crop",
      "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=1000&fit=crop",
    ],
    stock: 8, featured: true, bestseller: true,
    tags: ["premium", "bridal", "bestseller", "wedding"],
    occasion: ["Wedding", "Bridal"],
  },
  {
    name: "Gold Plated Temple Jewelry Set",
    slug: "gold-plated-temple-jewelry-set",
    description: "Exquisite gold plated temple jewelry set including necklace, earrings, and maang tikka. Inspired by traditional South Indian temple architecture with intricate detailing.",
    price: 3499, compareAtPrice: 4999,
    category: "accessories",
    color: ["Gold"], sizes: ["Free Size"],
    images: ["https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&h=1000&fit=crop"],
    stock: 35, featured: false, bestseller: true,
    tags: ["bestseller", "accessories"],
    occasion: ["Wedding", "Festival"],
  },
  {
    name: "Silk Saree Blouse - Embroidered",
    slug: "silk-saree-blouse-embroidered",
    description: "Ready-made silk blouse with intricate aari embroidery work. Classic round neck design with elbow-length sleeves. Available in multiple sizes for a perfect fit.",
    price: 1999, compareAtPrice: 2999,
    category: "accessories",
    color: ["Maroon", "Gold"], sizes: ["S", "M", "L", "XL", "XXL"],
    images: ["https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&h=1000&fit=crop"],
    stock: 50, featured: false, bestseller: false,
    tags: ["accessories", "new"],
    occasion: ["Wedding", "Festival", "Party"],
  },
];

async function upsertBySlug(collectionName, docs, extra = {}) {
  const col = db.collection(collectionName);
  let created = 0, updated = 0;
  for (const d of docs) {
    const existing = await col.where("slug", "==", d.slug).limit(1).get();
    const payload = { ...d, ...extra };
    if (existing.empty) {
      await col.add({ ...payload, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      created++;
      console.log(`  + ${collectionName}: ${d.slug}`);
    } else {
      await existing.docs[0].ref.update({ ...payload, updatedAt: FieldValue.serverTimestamp() });
      updated++;
      console.log(`  ~ ${collectionName}: ${d.slug}`);
    }
  }
  console.log(`  → ${collectionName}: ${created} created, ${updated} updated`);
}

console.log("Seeding categories…");
await upsertBySlug("categories", categories);

console.log("\nSeeding products…");
await upsertBySlug("products", products);

console.log("\n✅ Seed complete.");
process.exit(0);
