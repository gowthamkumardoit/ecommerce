"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  FiBell, FiShoppingCart, FiAlertTriangle, FiStar, FiHelpCircle,
  FiUserPlus, FiRotateCcw, FiAlertCircle, FiSettings, FiCheck,
  FiCheckCircle, FiTrash2, FiX,
} from "react-icons/fi";
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from "@/lib/firestore";
import { onUnreadNotificationsSnapshot } from "@/lib/realtime";
import type { AdminNotification, NotificationType } from "@/lib/types";

const ICON_MAP: Record<NotificationType, React.ComponentType<{ size?: number; className?: string }>> = {
  new_order: FiShoppingCart,
  order_cancelled: FiAlertCircle,
  low_stock: FiAlertTriangle,
  new_review: FiStar,
  new_question: FiHelpCircle,
  return_request: FiRotateCcw,
  new_customer: FiUserPlus,
  payment_failed: FiAlertCircle,
  system: FiSettings,
};

const COLOR_MAP: Record<NotificationType, string> = {
  new_order: "text-[var(--color-success)] bg-[var(--color-success)]/10",
  order_cancelled: "text-[var(--color-error)] bg-[var(--color-error)]/10",
  low_stock: "text-[var(--color-warning)] bg-[var(--color-warning)]/10",
  new_review: "text-[var(--color-secondary)] bg-[var(--color-secondary)]/10",
  new_question: "text-[var(--color-accent)] bg-[var(--color-accent)]/10",
  return_request: "text-[var(--color-warning)] bg-[var(--color-warning)]/10",
  new_customer: "text-[var(--color-primary)] bg-[var(--color-primary)]/10",
  payment_failed: "text-[var(--color-error)] bg-[var(--color-error)]/10",
  system: "text-[var(--color-text-secondary)] bg-[var(--color-surface)]",
};

function timeAgo(date: Date | unknown): string {
  const d = date instanceof Date
    ? date
    : (date as { toDate?: () => Date })?.toDate?.() || new Date();
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

export default function NotificationPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<(AdminNotification & { id: string })[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Real-time unread count via Firestore onSnapshot (no polling needed)
  useEffect(() => {
    const unsub = onUnreadNotificationsSnapshot((count) => {
      setUnreadCount(count);
    });
    return () => unsub();
  }, []);

  const loadNotifications = async () => {
    setLoading(true);
    const data = await getNotifications(30);
    setNotifications(data);
    setLoading(false);
  };

  const handleOpen = () => {
    setIsOpen(true);
    loadNotifications();
  };

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const handleDelete = async (id: string) => {
    const n = notifications.find((x) => x.id === id);
    await deleteNotification(id);
    setNotifications((prev) => prev.filter((x) => x.id !== id));
    if (n && !n.read) setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => (isOpen ? setIsOpen(false) : handleOpen())}
        className="relative p-2 rounded-lg hover:bg-[var(--color-surface)] transition-colors"
        title="Notifications"
      >
        <FiBell size={20} className="text-[var(--color-text-secondary)]" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-[var(--color-error)] text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 animate-pulse">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-96 max-h-[70vh] bg-white rounded-xl shadow-2xl border border-[var(--color-border)] flex flex-col z-50">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
            <h3 className="font-semibold text-sm" style={{ fontFamily: "var(--font-playfair)" }}>
              Notifications
            </h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs text-[var(--color-primary)] hover:underline flex items-center gap-1"
                >
                  <FiCheckCircle size={12} />
                  Mark all read
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-[var(--color-surface)] rounded"
              >
                <FiX size={16} className="text-[var(--color-text-secondary)]" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-6 h-6 border-3 border-[var(--color-primary)] border-t-transparent rounded-full" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-12 px-4">
                <FiBell size={32} className="mx-auto text-[var(--color-border)] mb-3" />
                <p className="text-sm text-[var(--color-text-secondary)]">No notifications yet</p>
                <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                  You&apos;ll see new orders, reviews, and alerts here
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const Icon = ICON_MAP[n.type] || FiBell;
                const colorClass = COLOR_MAP[n.type] || COLOR_MAP.system;

                const content = (
                  <div
                    className={`flex gap-3 px-4 py-3 hover:bg-[var(--color-surface)] transition-colors group relative ${
                      !n.read ? "bg-[var(--color-primary)]/[0.03]" : ""
                    }`}
                  >
                    {/* Icon */}
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                      <Icon size={16} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm leading-tight ${!n.read ? "font-semibold text-[var(--color-text-primary)]" : "text-[var(--color-text-primary)]"}`}>
                          {n.title}
                        </p>
                        {!n.read && (
                          <span className="w-2 h-2 bg-[var(--color-primary)] rounded-full shrink-0 mt-1.5" />
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-secondary)] mt-1">
                        {timeAgo(n.createdAt)}
                      </p>
                    </div>

                    {/* Actions (visible on hover) */}
                    <div className="absolute right-2 top-2 hidden group-hover:flex gap-1">
                      {!n.read && (
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMarkRead(n.id); }}
                          className="p-1 bg-white rounded shadow-sm border border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                          title="Mark as read"
                        >
                          <FiCheck size={12} className="text-[var(--color-success)]" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(n.id); }}
                        className="p-1 bg-white rounded shadow-sm border border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                        title="Delete"
                      >
                        <FiTrash2 size={12} className="text-[var(--color-error)]" />
                      </button>
                    </div>
                  </div>
                );

                return n.href ? (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => { if (!n.read) handleMarkRead(n.id); setIsOpen(false); }}
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={n.id} onClick={() => { if (!n.read) handleMarkRead(n.id); }}>
                    {content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
