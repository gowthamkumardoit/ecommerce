import { onCall, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import PDFDocument from "pdfkit";

type OrderItem = {
  name: string;
  quantity: number;
  price: number;
  color?: string;
  size?: string;
};

/**
 * Callable: generates a PDF invoice for an order.
 * Customers can only pull their own orders; admins can pull any.
 * Returns { pdfBase64, filename }.
 */
export const generateInvoice = onCall(
  { region: "asia-south1", memory: "512MiB", timeoutSeconds: 60 },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Sign in required");

    const orderId = String(req.data?.orderId || "");
    if (!orderId) throw new HttpsError("invalid-argument", "orderId required");

    const db = getFirestore();
    const orderSnap = await db.doc(`orders/${orderId}`).get();
    if (!orderSnap.exists) throw new HttpsError("not-found", "Order not found");
    const order = orderSnap.data() || {};

    // Authorization: owner or admin
    const userSnap = await db.doc(`users/${uid}`).get();
    const role = userSnap.data()?.role;
    const isAdminClaim = req.auth?.token.admin === true;
    const isOwner = order.userId === uid;
    if (!isOwner && !isAdminClaim && role !== "admin") {
      throw new HttpsError("permission-denied", "Not allowed");
    }

    // Store meta
    let storeName = "Drape";
    let storeAddress = "";
    let contactEmail = "";
    let contactPhone = "";
    let taxPercent = 0;
    try {
      const s = (await db.doc("settings/general").get()).data() || {};
      storeName = s.storeName || storeName;
      storeAddress = s.address || "";
      contactEmail = s.contactEmail || "";
      contactPhone = s.contactPhone || "";
      taxPercent = Number(s.taxPercent || 0);
    } catch {
      /* ignore */
    }

    const chunks: Buffer[] = [];
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    doc.on("data", (c: Buffer) => chunks.push(c));

    const PRIMARY = "#8B1A2B";
    const GOLD = "#D4A843";
    const TEXT = "#2D1B14";
    const MUTED = "#6B5E57";

    const inr = (n: number) => `Rs. ${(n || 0).toLocaleString("en-IN")}`;
    const toDate = (v: unknown): Date => {
      if (v instanceof Date) return v;
      if (v && typeof v === "object" && "toDate" in v) {
        return (v as { toDate: () => Date }).toDate();
      }
      return new Date();
    };

    // Header
    doc.fillColor(PRIMARY).fontSize(28).text(storeName.toUpperCase(), { align: "left" });
    doc.fillColor(GOLD).fontSize(9).text("SAREES FOR EVERY STORY", { align: "left" });
    doc.moveDown(0.5);
    doc.fillColor(TEXT).fontSize(22).text("Invoice", { align: "right" });
    doc.fillColor(MUTED).fontSize(9).text(`#${orderId.slice(0, 8).toUpperCase()}`, { align: "right" });

    // Meta row
    doc.moveDown(1.5);
    const metaY = doc.y;
    doc.fillColor(MUTED).fontSize(9);
    if (storeAddress) doc.text(`From: ${storeAddress.split(/\n/).join(", ")}`);
    if (contactEmail) doc.text(contactEmail);
    if (contactPhone) doc.text(contactPhone);

    doc.fillColor(MUTED).fontSize(9).text(
      `Date: ${toDate(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`,
      400, metaY
    );
    doc.text(`Payment: ${order.paymentStatus || "—"}`, 400);
    if (order.paymentId) doc.text(`Ref: ${String(order.paymentId).slice(0, 24)}`, 400);

    // Bill-to
    const addr = order.shippingAddress || {};
    doc.moveDown(1.5);
    doc.fillColor(TEXT).fontSize(11).text("Bill to:", { continued: false });
    doc.fillColor(TEXT).fontSize(11).text(addr.name || "", { indent: 0 });
    doc.fillColor(MUTED).fontSize(9);
    if (addr.phone) doc.text(addr.phone);
    if (addr.line1) doc.text([addr.line1, addr.line2].filter(Boolean).join(", "));
    if (addr.city) doc.text(`${addr.city}, ${addr.state || ""} - ${addr.pincode || ""}`);

    // Items table
    doc.moveDown(1.5);
    const tableTop = doc.y;
    const col = { name: 50, variant: 240, qty: 340, rate: 400, amt: 480 };
    doc.rect(40, tableTop - 4, 520, 22).fill(PRIMARY);
    doc.fillColor("#fff").fontSize(10);
    doc.text("Item", col.name, tableTop);
    doc.text("Variant", col.variant, tableTop);
    doc.text("Qty", col.qty, tableTop);
    doc.text("Rate", col.rate, tableTop);
    doc.text("Amount", col.amt, tableTop, { width: 80, align: "right" });
    doc.y = tableTop + 24;

    doc.fillColor(TEXT).fontSize(10);
    const items: OrderItem[] = order.items || [];
    for (const it of items) {
      const y = doc.y;
      doc.text(it.name, col.name, y, { width: 180 });
      doc.text([it.color, it.size].filter(Boolean).join(" / ") || "—", col.variant, y, { width: 90 });
      doc.text(String(it.quantity), col.qty, y);
      doc.text(inr(it.price), col.rate, y);
      doc.text(inr(it.price * it.quantity), col.amt, y, { width: 80, align: "right" });
      doc.moveDown(0.8);
    }

    // Totals
    doc.moveDown(1);
    const totalsX = 360;
    doc.fillColor(MUTED).fontSize(10);
    const row = (label: string, val: string, bold = false) => {
      if (bold) doc.fillColor(TEXT).font("Helvetica-Bold").fontSize(12);
      else doc.fillColor(MUTED).font("Helvetica").fontSize(10);
      doc.text(label, totalsX, doc.y, { continued: true, width: 100 });
      doc.text(val, { align: "right", width: 120 });
    };
    row("Subtotal", inr(order.subtotal || 0));
    if ((order.discount || 0) > 0) {
      row(`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`, `- ${inr(order.discount || 0)}`);
    }
    row("Shipping", (order.shipping || 0) === 0 ? "FREE" : inr(order.shipping));
    if (taxPercent > 0) {
      const taxAmount = Math.round(((order.subtotal - (order.discount || 0) + (order.shipping || 0)) * taxPercent) / 100);
      row(`Tax (${taxPercent}%)`, inr(taxAmount));
    }
    doc.moveDown(0.3);
    row("Total", inr(order.total || 0), true);
    if (order.refundAmount) {
      doc.fillColor("#D63031").font("Helvetica").fontSize(10);
      row("Refunded", `- ${inr(order.refundAmount)}`);
    }

    // Footer
    doc.moveDown(3);
    doc.fillColor(MUTED).font("Helvetica").fontSize(9).text("Thank you for shopping with us.", 50, doc.y, { align: "center", width: 500 });

    doc.end();

    const pdfBuffer: Buffer = await new Promise((resolve) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });

    return {
      pdfBase64: pdfBuffer.toString("base64"),
      filename: `invoice-${orderId.slice(0, 8)}.pdf`,
    };
  }
);
