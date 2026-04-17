"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  FiGrid, FiPackage, FiShoppingCart, FiUsers, FiTag, FiBarChart2,
  FiLogOut, FiX, FiDatabase, FiImage, FiTruck, FiBell,
  FiMail, FiStar, FiSettings, FiActivity, FiBox, FiSearch, FiFilter,
  FiShoppingBag, FiFileText, FiHelpCircle, FiRotateCcw, FiLink, FiShield,
} from "react-icons/fi";
import { useAuth } from "@/lib/auth-context";
import TopBar from "./TopBar";
import { filterNavForRole } from "@/lib/permissions";
import type { AdminRole } from "@/lib/types";

type Link = { icon: React.ComponentType<{ size?: number }>; label: string; href: string };
type Group = { label: string; links: Link[] };

const GROUPS: Group[] = [
  {
    label: "Overview",
    links: [
      { icon: FiGrid, label: "Dashboard", href: "/" },
      { icon: FiBarChart2, label: "Analytics", href: "/analytics" },
      { icon: FiActivity, label: "Audit Log", href: "/audit" },
    ],
  },
  {
    label: "Catalog",
    links: [
      { icon: FiPackage, label: "Products", href: "/products" },
      { icon: FiTag, label: "Categories", href: "/categories" },
      { icon: FiDatabase, label: "Master Data", href: "/master-data" },
      { icon: FiBox, label: "Inventory", href: "/inventory" },
      { icon: FiStar, label: "Reviews", href: "/reviews" },
      { icon: FiHelpCircle, label: "Questions", href: "/questions" },
      { icon: FiImage, label: "Media", href: "/media" },
    ],
  },
  {
    label: "Sales",
    links: [
      { icon: FiShoppingCart, label: "Orders", href: "/orders" },
      { icon: FiRotateCcw, label: "Returns", href: "/returns" },
      { icon: FiShoppingBag, label: "Abandoned Carts", href: "/abandoned-carts" },
      { icon: FiTag, label: "Coupons", href: "/coupons" },
      { icon: FiTruck, label: "Shipping", href: "/shipping" },
    ],
  },
  {
    label: "Customers",
    links: [
      { icon: FiUsers, label: "Customers", href: "/customers" },
      { icon: FiFilter, label: "Segments", href: "/segments" },
      { icon: FiMail, label: "Newsletter", href: "/newsletter" },
    ],
  },
  {
    label: "Marketing",
    links: [
      { icon: FiImage, label: "Banners", href: "/banners" },
      { icon: FiBell, label: "Announcements", href: "/announcements" },
      { icon: FiFileText, label: "Content Pages", href: "/content-pages" },
      { icon: FiMail, label: "Email Templates", href: "/emails" },
      { icon: FiSearch, label: "Search Terms", href: "/search-terms" },
    ],
  },
  {
    label: "System",
    links: [
      { icon: FiShield, label: "Staff & Permissions", href: "/staff" },
      { icon: FiSettings, label: "Settings", href: "/settings" },
      { icon: FiLink, label: "Integrations", href: "/integrations" },
    ],
  },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, userProfile, loading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user && pathname !== "/login") {
      router.replace("/login");
    }
  }, [loading, user, pathname, router]);

  if (pathname === "/login") return <>{children}</>;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) return null;

  const role = userProfile?.role;
  const adminRoles = ["admin", "editor", "fulfilment", "viewer"];
  if (userProfile && role && !adminRoles.includes(role)) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <p className="text-6xl mb-4">🔒</p>
          <h1 className="text-2xl font-bold mb-2" style={{ fontFamily: "var(--font-playfair)" }}>
            Access Denied
          </h1>
          <p className="text-[var(--color-text-secondary)] mb-6">
            Signed in as <strong>{user.email}</strong>, but this account does not have admin
            privileges. Ask an existing admin to set your role in Firestore.
          </p>
          <button className="btn-outline" onClick={() => signOut().then(() => router.replace("/login"))}>
            <FiLogOut /> Sign out
          </button>
        </div>
      </div>
    );
  }

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href));

  // Filter sidebar based on role
  const filteredGroups = filterNavForRole(GROUPS, role as AdminRole | "customer" | undefined);

  const Nav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="space-y-4">
      {filteredGroups.map((group) => (
        <div key={group.label}>
          <div className="px-4 text-[10px] uppercase tracking-widest text-[var(--color-text-secondary)] mb-1.5">
            {group.label}
          </div>
          <div className="space-y-0.5">
            {group.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={onNavigate}
                className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm transition-colors ${
                  isActive(link.href)
                    ? "bg-[color:var(--color-primary)]/10 text-[var(--color-primary)] font-semibold"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <link.icon size={16} />
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-white border-r border-[var(--color-border)] shrink-0 hidden lg:flex flex-col">
        <div className="p-6 border-b border-[var(--color-border)]">
          <div className="text-2xl font-bold" style={{ fontFamily: "var(--font-playfair)", color: "var(--color-primary)" }}>
            Drape
          </div>
          <div className="text-xs text-[var(--color-text-secondary)] tracking-widest uppercase mt-1">
            Admin Panel
          </div>
        </div>
        <div className="p-3 flex-1 overflow-y-auto">
          <Nav />
        </div>
        <div className="p-4 border-t border-[var(--color-border)]">
          <div className="text-xs text-[var(--color-text-secondary)] mb-1">Signed in as {role || "customer"}</div>
          <div className="text-sm font-medium truncate mb-3">{userProfile?.displayName || user.email}</div>
          <button className="btn-outline w-full" onClick={() => signOut().then(() => router.replace("/login"))}>
            <FiLogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute top-0 left-0 h-full w-72 bg-white flex flex-col">
            <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <div className="font-bold" style={{ fontFamily: "var(--font-playfair)", color: "var(--color-primary)" }}>
                Drape Admin
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1"><FiX size={22} /></button>
            </div>
            <div className="p-3 flex-1 overflow-y-auto">
              <Nav onNavigate={() => setMobileOpen(false)} />
            </div>
            <div className="p-4 border-t border-[var(--color-border)]">
              <button className="btn-outline w-full" onClick={() => signOut().then(() => router.replace("/login"))}>
                <FiLogOut size={16} /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content area with TopBar */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 min-w-0">
          <div className="p-4 lg:p-8 max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
