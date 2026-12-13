"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, X } from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    ) ?? NAV_ITEMS[0];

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
              AAR GROUP
            </p>
          </div>
          <Badge variant="default">v0.1</Badge>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/12 text-primary border border-primary/25"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground border border-transparent",
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.href !== "/" ? (
                  <span className="text-[10px] text-muted-foreground/70">{item.sprintTarget}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border/80 p-4">
          <div className="rounded-md border border-border/80 bg-secondary/40 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Compliance Mode</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              TikTok publishing is gated behind official API eligibility &amp; audit verification.
            </p>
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
            <nav className="mt-4 flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium",
                      isActive
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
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
                Internal Content Automation Platform · Sprint 0 Foundation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge variant="warning">Placeholder Mode</Badge>
            <Badge variant="muted">5–20 Accounts Target</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
