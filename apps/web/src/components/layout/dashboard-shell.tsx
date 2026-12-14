"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS, SECONDARY_NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSecondaryActive = SECONDARY_NAV_ITEMS.some((i) => pathname.startsWith(i.href));
  const [showMoreMenu, setShowMoreMenu] = useState(isSecondaryActive);
  const { user, loading, logout } = useAuth();

  if (pathname === "/login") {
    return <div className="min-h-screen bg-background text-foreground">{children}</div>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading Ternak Akun workspace...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const allNav = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS];
  const activeItem =
    allNav.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    ) ?? NAV_ITEMS[0];

  const renderLinks = (items: typeof NAV_ITEMS, onClick?: () => void) =>
    items.map((item) => {
      const Icon = item.icon;
      const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onClick}
          className={cn(
            "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
            isActive
              ? "bg-primary/15 text-primary border border-primary/25"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground border border-transparent",
          )}
        >
          <span className="flex items-center gap-3">
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </span>
        </Link>
      );
    });

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border/80 bg-[#090d16]">
        <div className="flex h-16 items-center justify-between px-5 border-b border-border/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_10px_hsl(var(--primary))]" />
              <span className="text-sm font-bold tracking-wider text-foreground">
                TERNAK AKUN
              </span>
            </div>
            <p className="mt-0.5 text-[10px] font-medium tracking-[0.2em] text-muted-foreground">
              {user.organizationName.toUpperCase()}
            </p>
          </div>
          <Badge variant="default">RC 1.0</Badge>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary Navigation">
          {renderLinks(NAV_ITEMS)}
          <button
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            className="w-full flex items-center justify-between pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 hover:text-foreground"
          >
            <span>Menu Lanjutan</span>
            {showMoreMenu ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
          {showMoreMenu ? renderLinks(SECONDARY_NAV_ITEMS) : null}
        </nav>

        <div className="border-t border-border/80 p-4 space-y-3">
          <div className="rounded-md border border-border/80 bg-secondary/40 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>TikTok Compliance Gate</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Official API publishing requires OAuth &amp; audit approval. Manual workflow active.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">{user.fullName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{user.roles.join(", ")}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              title="Logout"
              aria-label="Logout"
              onClick={() => void logout()}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r border-border bg-[#090d16] p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-border/80">
              <div>
                <p className="text-sm font-bold tracking-wider">TERNAK AKUN</p>
                <p className="text-[10px] tracking-[0.2em] text-muted-foreground">AAR GROUP</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {renderLinks(NAV_ITEMS, () => setMobileOpen(false))}
              <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                Workspace Modules
              </div>
              {renderLinks(SECONDARY_NAV_ITEMS, () => setMobileOpen(false))}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/80 bg-background/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-foreground">
                {activeItem?.label ?? "Overview"}
              </h1>
              <p className="text-[11px] text-muted-foreground">
                Internal Multi-Account TikTok Platform · Release Candidate 1.0
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge variant="success">Live API</Badge>
            <Badge variant="muted">Asia/Jakarta (WIB)</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
