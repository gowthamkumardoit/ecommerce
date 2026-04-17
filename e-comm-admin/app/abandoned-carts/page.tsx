"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiShoppingCart, FiMail } from "react-icons/fi";
import { getAbandonedCarts, type AbandonedCart } from "@/lib/firestore";
import { callSendAbandonedCartEmail } from "@/lib/functions";
import { formatINR, formatDateTime } from "@/lib/format";

export default function AbandonedCartsPage() {
  const [carts, setCarts] = useState<(AbandonedCart & { id: string })[]>([]);
  const [hours, setHours] = useState(2);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<string | null>(null);

  const sendRecovery = async (cartUserId: string) => {
    setSending(cartUserId);
    try {
      const res = await callSendAbandonedCartEmail(cartUserId);
      if (res.sent) toast.success("Recovery email sent");
      else toast.error(res.error || "Not sent (email provider not configured?)");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSending(null);
    }
  };

  const load = async (h: number) => {
    setLoading(true);
    try {
      setCarts(await getAbandonedCarts(h));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(hours); }, [hours]);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FiShoppingCart size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Abandoned Carts</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{carts.length} carts idle for more than {hours}h</p>
          </div>
        </div>
        <select className="input-field sm:max-w-[180px]" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
          <option value={1}>&gt; 1 hour</option>
          <option value={2}>&gt; 2 hours</option>
          <option value={6}>&gt; 6 hours</option>
          <option value={24}>&gt; 24 hours</option>
          <option value={168}>&gt; 1 week</option>
        </select>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : carts.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">
          No abandoned carts. (Requires carts to be persisted to Firestore&apos;s <code>carts</code> collection by the storefront.)
        </div>
      ) : (
        <div className="space-y-3">
          {carts.map((c) => (
            <div key={c.id} className="card">
              <div className="flex justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{c.displayName || c.email || c.userId}</p>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {c.email || "—"} · updated {formatDateTime(c.updatedAt)}
                  </p>
                  <ul className="mt-2 text-sm space-y-1">
                    {c.items.map((it, i) => (
                      <li key={i} className="flex justify-between">
                        <span className="truncate">{it.name} × {it.quantity}</span>
                        <span className="shrink-0 ml-2 text-[var(--color-text-secondary)]">{formatINR(it.price * it.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="text-right shrink-0 flex flex-col items-end gap-2">
                  <div>
                    <div className="text-xs text-[var(--color-text-secondary)]">Cart total</div>
                    <div className="text-lg font-bold">{formatINR(c.total || c.items.reduce((s, i) => s + i.price * i.quantity, 0))}</div>
                  </div>
                  {c.email && (
                    <button
                      onClick={() => sendRecovery(c.userId)}
                      disabled={sending === c.userId}
                      className="btn-outline !py-1.5 !px-3 text-xs"
                      title={`Email ${c.email}`}
                    >
                      <FiMail size={14} /> {sending === c.userId ? "Sending…" : "Send recovery"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
