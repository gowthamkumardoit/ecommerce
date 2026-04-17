"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiArrowLeft, FiTruck, FiMessageSquare, FiRotateCcw, FiXCircle, FiDownload } from "react-icons/fi";
import { callGenerateInvoice } from "@/lib/functions";
import {
  addOrderNote,
  cancelOrder,
  getOrderById,
  refundOrder,
  setOrderTracking,
  updateOrderPaymentStatus,
  updateOrderStatus,
} from "@/lib/firestore";
import type { Order } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

const STATUSES: Order["status"][] = ["placed", "confirmed", "shipped", "delivered", "cancelled", "refunded"];
const PAY_STATUSES: Order["paymentStatus"][] = ["pending", "paid", "failed", "refunded", "partially_refunded"];

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<(Order & { id: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [courier, setCourier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [note, setNote] = useState("");
  const [refundAmt, setRefundAmt] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const reload = async () => {
    const o = await getOrderById(id);
    setOrder(o);
    if (o) {
      setCourier(o.courier || "");
      setTrackingNumber(o.trackingNumber || "");
      setTrackingUrl(o.trackingUrl || "");
    }
  };

  useEffect(() => {
    reload().catch((err) => toast.error(err instanceof Error ? err.message : "Failed")).finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  if (!order) return <div className="p-8 text-center text-sm">Order not found.</div>;

  const run = async (fn: () => Promise<void>, success = "Saved") => {
    setSaving(true);
    try {
      await fn();
      await reload();
      toast.success(success);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  const saveTracking = () =>
    run(async () => {
      await setOrderTracking(order.id, { courier, trackingNumber, trackingUrl });
    }, "Tracking saved & order marked shipped");

  const saveNote = () => {
    if (!note.trim()) return;
    run(async () => {
      await addOrderNote(order.id, note.trim());
      setNote("");
    }, "Note added");
  };

  const doRefund = (full: boolean) => {
    const amt = full ? order.total : Number(refundAmt);
    if (!amt || amt <= 0) return toast.error("Enter refund amount");
    if (!refundReason.trim()) return toast.error("Reason required");
    run(async () => {
      await refundOrder(order.id, amt, refundReason.trim(), full);
    }, "Refund recorded");
  };

  const doCancel = async () => {
    if (!cancelReason.trim()) return toast.error("Cancel reason required");
    const ok = await confirmDialog({
      title: "Cancel this order?",
      description: `Reason: ${cancelReason.trim()}`,
      tone: "danger",
      confirmLabel: "Cancel order",
      cancelLabel: "Keep order",
    });
    if (!ok) return;
    run(async () => {
      await cancelOrder(order.id, cancelReason.trim());
    }, "Order cancelled");
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link href="/orders" className="btn-outline !px-2"><FiArrowLeft /></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Order #{order.id.slice(0, 8)}</h1>
          <p className="text-xs text-[var(--color-text-secondary)]">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <button
          className="btn-outline"
          onClick={async () => {
            try {
              const { pdfBase64, filename } = await callGenerateInvoice(order.id);
              const a = document.createElement("a");
              a.href = `data:application/pdf;base64,${pdfBase64}`;
              a.download = filename;
              a.click();
              toast.success("Invoice downloaded");
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : "Failed");
            }
          }}
        >
          <FiDownload /> Invoice PDF
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <h2 className="font-semibold mb-4">Items ({order.items?.length || 0})</h2>
            <div className="divide-y divide-[var(--color-border)]">
              {order.items?.map((it, i) => (
                <div key={i} className="py-3 flex gap-4 first:pt-0 last:pb-0">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{it.name}</div>
                    <div className="text-xs text-[var(--color-text-secondary)]">{it.color} · {it.size} · Qty {it.quantity}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-medium">{formatINR(it.price * it.quantity)}</div>
                    <div className="text-xs text-[var(--color-text-secondary)]">{formatINR(it.price)} each</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-[var(--color-border)] space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-[var(--color-text-secondary)]">Subtotal</span><span>{formatINR(order.subtotal || 0)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--color-text-secondary)]">Shipping</span><span>{formatINR(order.shipping || 0)}</span></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[var(--color-success)]"><span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span><span>− {formatINR(order.discount)}</span></div>
              )}
              <div className="flex justify-between text-base font-bold pt-2 border-t border-[var(--color-border)]">
                <span>Total</span><span>{formatINR(order.total || 0)}</span>
              </div>
              {order.refundAmount ? (
                <div className="flex justify-between text-[var(--color-error)] pt-2">
                  <span>Refunded</span><span>− {formatINR(order.refundAmount)}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-2 mb-3"><FiTruck /> <h2 className="font-semibold">Fulfilment</h2></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Courier</label>
                <input className="input-field" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="BlueDart / DTDC…" />
              </div>
              <div>
                <label className="label">Tracking #</label>
                <input className="input-field" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Tracking URL</label>
                <input className="input-field" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} placeholder="https://…" />
              </div>
            </div>
            <button className="btn-primary mt-3" onClick={saveTracking} disabled={saving}>
              <FiTruck /> Save & mark shipped
            </button>
            {order.shippedAt && <p className="text-xs text-[var(--color-text-secondary)] mt-2">Shipped at {formatDateTime(order.shippedAt)}</p>}
          </div>

          <div className="card">
            <h2 className="font-semibold mb-3">Shipping Address</h2>
            {order.shippingAddress ? (
              <div className="text-sm space-y-0.5">
                <div className="font-medium">{order.shippingAddress.name}</div>
                <div className="text-[var(--color-text-secondary)]">{order.shippingAddress.phone}</div>
                <div>{order.shippingAddress.line1}</div>
                {order.shippingAddress.line2 && <div>{order.shippingAddress.line2}</div>}
                <div>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}</div>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-text-secondary)]">No address on file.</p>
            )}
          </div>

          <div className="card">
            <div className="flex items-center gap-2 mb-3"><FiMessageSquare /> <h2 className="font-semibold">Internal Notes</h2></div>
            {order.notes && order.notes.length > 0 ? (
              <ul className="space-y-2 mb-3">
                {order.notes.map((n, i) => (
                  <li key={i} className="text-sm border-l-2 border-[var(--color-border)] pl-3">
                    <p>{n.text}</p>
                    <p className="text-xs text-[var(--color-text-secondary)]">{n.actorEmail || "—"} · {formatDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-secondary)] mb-2">No notes yet.</p>
            )}
            <div className="flex gap-2">
              <input className="input-field flex-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add note…" />
              <button className="btn-primary" onClick={saveNote} disabled={saving}>Add</button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card">
              <div className="flex items-center gap-2 mb-3"><FiRotateCcw /> <h2 className="font-semibold">Refund</h2></div>
              <div className="space-y-2">
                <input type="number" className="input-field" value={refundAmt} onChange={(e) => setRefundAmt(e.target.value)} placeholder="Amount (₹)" />
                <input className="input-field" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Reason" />
                <div className="flex gap-2">
                  <button className="btn-outline flex-1" onClick={() => doRefund(false)} disabled={saving}>Partial</button>
                  <button className="btn-primary flex-1" onClick={() => doRefund(true)} disabled={saving}>Full refund</button>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="flex items-center gap-2 mb-3"><FiXCircle /> <h2 className="font-semibold">Cancel</h2></div>
              <input className="input-field mb-2" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Reason" />
              <button className="btn-danger w-full" onClick={doCancel} disabled={saving || order.status === "cancelled"}>
                Cancel order
              </button>
              {order.cancelledAt && (
                <p className="text-xs text-[var(--color-text-secondary)] mt-2">
                  Cancelled {formatDateTime(order.cancelledAt)} · {order.cancelReason}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="font-semibold mb-3">Order Status</h2>
            <select className="input-field" value={order.status}
              onChange={(e) => run(async () => { await updateOrderStatus(order.id, e.target.value as Order["status"]); }, "Status updated")}
              disabled={saving}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="card">
            <h2 className="font-semibold mb-3">Payment</h2>
            <select className="input-field" value={order.paymentStatus}
              onChange={(e) => run(async () => { await updateOrderPaymentStatus(order.id, e.target.value as Order["paymentStatus"]); }, "Payment updated")}
              disabled={saving}>
              {PAY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {order.paymentId && <p className="text-xs text-[var(--color-text-secondary)] mt-2">Ref: <code className="break-all">{order.paymentId}</code></p>}
          </div>
          <div className="card text-xs text-[var(--color-text-secondary)] space-y-1">
            <div><strong>Order ID:</strong> <code className="break-all">{order.id}</code></div>
            <div><strong>User:</strong> <Link className="text-[var(--color-primary)] hover:underline break-all" href={`/customers/${order.userId}`}>{order.userId}</Link></div>
            <div><strong>Updated:</strong> {formatDateTime(order.updatedAt)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
