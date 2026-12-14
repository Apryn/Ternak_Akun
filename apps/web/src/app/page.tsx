"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { SystemHealthPanel } from "@/components/dashboard/system-health-panel";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface DashboardSummary {
  kpis: {
    totalAccounts: number;
    activeAccounts: number;
    accountsNeedingAttention: number;
    processingContents: number;
    scheduledContents: number;
    publishedCount: number;
    failedPublishCount: number;
  };
  performanceSummary: {
    snapshotCount: number;
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    note: string;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    resourceType: string;
    resourceId: string | null;
    actorName: string;
    createdAt: string;
  }>;
}

export default function OverviewPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<DashboardSummary>("/dashboard/summary");
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard summary");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const kpiCards = summary
    ? [
        { label: "Total Accounts", value: summary.kpis.totalAccounts, href: "/accounts" },
        { label: "Active Connected", value: summary.kpis.activeAccounts, href: "/accounts" },
        { label: "Need Attention", value: summary.kpis.accountsNeedingAttention, href: "/account-health" },
        { label: "In Processing / Review", value: summary.kpis.processingContents, href: "/content-library" },
        { label: "Scheduled Posts", value: summary.kpis.scheduledContents, href: "/scheduler" },
        { label: "Published Jobs", value: summary.kpis.publishedCount, href: "/publishing-queue" },
        { label: "Failed Jobs", value: summary.kpis.failedPublishCount, href: "/publishing-queue" },
      ]
    : [];

  return (
    <PageContainer
      title="Operations Overview"
      description="Live multi-account KPIs, infrastructure health, and recent audit activity from PostgreSQL."
      actions={
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      }
    >
      {error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-red-300">
          {error}
        </div>
      ) : null}

      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Alur Kerja Cepat (4 Langkah)</CardTitle>
          <CardDescription>Ikuti urutan ini setiap kali membuat konten baru — klik langsung langkahnya:</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/accounts" className="rounded-md border border-border/80 bg-background/80 p-3 hover:border-primary/60 transition-colors">
            <p className="text-xs font-semibold text-primary">1. Akun TikTok</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Daftarkan akun TikTok yang dikelola</p>
          </Link>
          <Link href="/ai-engine" className="rounded-md border border-border/80 bg-background/80 p-3 hover:border-primary/60 transition-colors">
            <p className="text-xs font-semibold text-primary">2. Buat Konten AI</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Generate ide, script, dan caption dengan Gemini</p>
          </Link>
          <Link href="/content-library" className="rounded-md border border-border/80 bg-background/80 p-3 hover:border-primary/60 transition-colors">
            <p className="text-xs font-semibold text-primary">3. Review &amp; Approve</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Edit draft lalu setujui konten siap tayang</p>
          </Link>
          <Link href="/scheduler" className="rounded-md border border-border/80 bg-background/80 p-3 hover:border-primary/60 transition-colors">
            <p className="text-xs font-semibold text-primary">4. Jadwalkan &amp; Posting</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Atur tanggal WIB &amp; salin paket posting</p>
          </Link>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        {loading
          ? Array.from({ length: 7 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="pb-2">
                  <CardDescription>Loading...</CardDescription>
                  <CardTitle className="text-2xl">—</CardTitle>
                </CardHeader>
              </Card>
            ))
          : kpiCards.map((item) => (
              <Link key={item.label} href={item.href}>
                <Card className="hover:border-primary/50 transition-colors h-full">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs">{item.label}</CardDescription>
                    <CardTitle className="text-2xl font-bold">{item.value}</CardTitle>
                  </CardHeader>
                </Card>
              </Link>
            ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Performance Summary</CardTitle>
            <CardDescription>{summary?.performanceSummary.note ?? "Loading metrics..."}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-border/70 p-3">
              <p className="text-[11px] text-muted-foreground">Views</p>
              <p className="text-lg font-semibold">
                {(summary?.performanceSummary.totalViews ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-md border border-border/70 p-3">
              <p className="text-[11px] text-muted-foreground">Likes</p>
              <p className="text-lg font-semibold">
                {(summary?.performanceSummary.totalLikes ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-md border border-border/70 p-3">
              <p className="text-[11px] text-muted-foreground">Comments</p>
              <p className="text-lg font-semibold">
                {(summary?.performanceSummary.totalComments ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-md border border-border/70 p-3">
              <p className="text-[11px] text-muted-foreground">Shares</p>
              <p className="text-lg font-semibold">
                {(summary?.performanceSummary.totalShares ?? 0).toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Activity</CardTitle>
            <CardDescription>Immutable audit events recorded across the platform</CardDescription>
          </CardHeader>
          <CardContent>
            {!summary || summary.recentActivities.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No activity recorded yet. Create an account or content post to begin.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {summary.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">{act.action}</span>
                      <span className="text-muted-foreground"> · {act.actorName}</span>
                    </div>
                    <Badge variant="muted">{act.resourceType}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <SystemHealthPanel />
    </PageContainer>
  );
}
