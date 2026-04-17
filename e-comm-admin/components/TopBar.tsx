"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  FiSearch, FiUser, FiLogOut, FiSettings, FiChevronDown,
  FiExternalLink, FiMenu,
} from "react-icons/fi";
import { useAuth } from "@/lib/auth-context";
import NotificationPanel from "./NotificationPanel";

// Page titles mapped from pathname
const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/analytics": "Analytics",
  "/audit": "Audit Log",
  "/products": "Products",
  "/products/new": "New Product",
  "/categories": "Categories",
  "/master-data": "Master Data",
  "/inventory": "Inventory",
  "/reviews": "Reviews",
  "/questions": "Questions",
  "/media": "Media Library",
  "/orders": "Orders",
  "/returns": "Returns",
  "/abandoned-carts": "Abandoned Carts",
  "/coupons": "Coupons",
  "/shipping": "Shipping Zones",
  "/customers": "Customers",
  "/segments": "Segments",
  "/newsletter": "Newsletter",
  "/banners": "Banners",
  "/announcements": "Announcements",
  "/content-pages": "Content Pages",
  "/emails": "Email Templates",
  "/search-terms": "Search Terms",
  "/settings": "Settings",
  "/integrations": "Integrations",
};

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  // Handle dynamic routes
  if (pathname.startsWith("/orders/")) return "Order Details";
  if (pathname.startsWith("/products/") && pathname !== "/products/new") return "Edit Product";
  if (pathname.startsWith("/customers/")) return "Customer Details";
  if (pathname.startsWith("/coupons/")) return "Coupon Details";
  return "Admin";
}

interface TopBarProps {
  onMenuClick?: () => void;
}

export default function TopBar({ onMenuClick }: TopBarProps) {
  const { user, userProfile, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const pageTitle = getPageTitle(pathname);
  const role = userProfile?.role || "admin";
  const displayName = userProfile?.displayName || user?.email?.split("@")[0] || "Admin";
  const initials = displayName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [profileOpen]);

  // Search navigation
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    // Quick navigation by keyword
    const routes: [string[], string][] = [
      [["order", "orders"], "/orders"],
      [["product", "products", "catalog"], "/products"],
      [["customer", "customers", "user", "users"], "/customers"],
      [["coupon", "coupons", "discount"], "/coupons"],
      [["review", "reviews"], "/reviews"],
      [["inventory", "stock"], "/inventory"],
      [["banner", "banners"], "/banners"],
      [["analytics", "stats", "revenue"], "/analytics"],
      [["settings", "config"], "/settings"],
      [["category", "categories"], "/categories"],
      [["shipping", "delivery"], "/shipping"],
      [["newsletter", "email", "mail"], "/newsletter"],
      [["question", "questions", "qa"], "/questions"],
      [["return", "returns", "refund"], "/returns"],
      [["media", "images", "files"], "/media"],
      [["announcement", "announcements"], "/announcements"],
      [["content", "pages", "blog"], "/content-pages"],
      [["audit", "log", "activity"], "/audit"],
      [["abandoned", "cart", "carts"], "/abandoned-carts"],
      [["segment", "segments"], "/segments"],
    ];

    for (const [keywords, route] of routes) {
      if (keywords.some((k) => q.includes(k))) {
        router.push(route);
        setSearchQuery("");
        setSearchOpen(false);
        return;
      }
    }

    // Default: go to orders (most common search)
    setSearchQuery("");
    setSearchOpen(false);
  };

  return (
    <header className="h-16 bg-white border-b border-[var(--color-border)] flex items-center justify-between px-4 lg:px-6 sticky top-0 z-20">
      {/* Left: Menu button (mobile) + Page title */}
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-[var(--color-surface)]"
          >
            <FiMenu size={20} />
          </button>
        )}
        <div>
          <h1
            className="text-lg font-bold text-[var(--color-text-primary)]"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Right: Search + Notifications + Profile */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Search */}
        <div className="relative">
          {searchOpen ? (
            <form onSubmit={handleSearch} className="flex items-center">
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages..."
                className="w-40 sm:w-56 h-9 px-3 pr-8 text-sm rounded-lg border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-primary)] bg-[var(--color-surface)]"
                onBlur={() => {
                  if (!searchQuery) setSearchOpen(false);
                }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              >
                <FiSearch size={14} />
              </button>
            </form>
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              className="p-2 rounded-lg hover:bg-[var(--color-surface)] transition-colors"
              title="Search (Ctrl+K)"
            >
              <FiSearch size={20} className="text-[var(--color-text-secondary)]" />
            </button>
          )}
        </div>

        {/* Store link */}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:flex p-2 rounded-lg hover:bg-[var(--color-surface)] transition-colors"
          title="View storefront"
        >
          <FiExternalLink size={18} className="text-[var(--color-text-secondary)]" />
        </a>

        {/* Notifications */}
        <NotificationPanel />

        {/* Divider */}
        <div className="w-px h-8 bg-[var(--color-border)] mx-1 hidden sm:block" />

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[var(--color-surface)] transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] flex items-center justify-center">
              <span className="text-white text-xs font-bold">{initials}</span>
            </div>
            <div className="hidden md:block text-left">
              <p className="text-sm font-medium text-[var(--color-text-primary)] leading-tight">
                {displayName}
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)] capitalize leading-tight">
                {role}
              </p>
            </div>
            <FiChevronDown
              size={14}
              className={`hidden md:block text-[var(--color-text-secondary)] transition-transform ${profileOpen ? "rotate-180" : ""}`}
            />
          </button>

          {/* Profile dropdown */}
          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-[var(--color-border)] py-1 z-50">
              <div className="px-4 py-3 border-b border-[var(--color-border)]">
                <p className="text-sm font-medium text-[var(--color-text-primary)]">{displayName}</p>
                <p className="text-xs text-[var(--color-text-secondary)] truncate">{user?.email}</p>
                <span className="inline-block mt-1 text-[10px] uppercase tracking-wider bg-[var(--color-primary)]/10 text-[var(--color-primary)] px-2 py-0.5 rounded font-semibold">
                  {role}
                </span>
              </div>

              <div className="py-1">
                <Link
                  href="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)] transition-colors"
                >
                  <FiSettings size={16} />
                  Settings
                </Link>
                <Link
                  href="/customers"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)] transition-colors"
                >
                  <FiUser size={16} />
                  My Account
                </Link>
              </div>

              <div className="border-t border-[var(--color-border)] py-1">
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    signOut().then(() => router.replace("/login"));
                  }}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-[var(--color-error)] hover:bg-[var(--color-error)]/5 w-full transition-colors"
                >
                  <FiLogOut size={16} />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
