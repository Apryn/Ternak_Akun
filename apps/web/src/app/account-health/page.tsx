"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface AccountHealthResponse {
  disclaimer: string;
  summary: { total: number; healthy: number; warning: number; attentionRequired: number };
  items: Array<{
    accountId: string;
    handle: string;
    displayName: string;
    niche: string | null;
    status: string;
    publishingEligibility: string;
    healthState: string;
    upcomingScheduledCount: number;
    recentFailureCount: number;
    warnings: string[];
  }>;
}

export default function AccountHealthPage() {
  const [data, setData] = useState<AccountHealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<AccountHealthResponse>("/analytics/account-health");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load account health");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PageContainer
      title="Account Health Overview"
      description="Observable integration status, OAuth expiration, publishing failures, and schedule coverage."
      actions={
        <Button variant="outline" size="sm" onClick={() => void load()}>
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

      {data ? (
        <div className="rounded-md border border-border/80 bg-secondary/30 p-3 text-xs text-muted-foreground">
          {data.disclaimer}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardDescription>Total Monitored</CardDescription><CardTitle>{data?.summary.total ?? 0}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Healthy</CardDescription><CardTitle className="text-emerald-400">{data?.summary.healthy ?? 0}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Warnings</CardDescription><CardTitle className="text-amber-400">{data?.summary.warning ?? 0}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Attention Required</CardDescription><CardTitle className="text-red-400">{data?.summary.attentionRequired ?? 0}</CardTitle></CardHeader></Card>
      </div>

      <div className="space-y-3">
        {!data || data.items.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-xs text-muted-foreground">
              No active accounts to monitor yet.
            </CardContent>
          </Card>
        ) : (
          data.items.map((item) => (
            <Card key={item.accountId}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-sm">
                    {item.handle} ({item.displayName})
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    Niche: {item.niche ?? "Unassigned"} · Upcoming scheduled: {item.upcomingScheduledCount} · Recent failures: {item.recentFailureCount}
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    item.healthState === "HEALTHY"
                      ? "success"
                      : item.healthState === "WARNING"
                        ? "warning"
                        : "danger"
                  }
                >
                  {item.healthState}
                </Badge>
              </CardHeader>
              {item.warnings.length > 0 ? (
                <CardContent className="space-y-1">
                  {item.warnings.map((w, idx) => (
                    <p key={idx} className="text-xs text-amber-300">
                      • {w}
                    </p>
                  ))}
                </CardContent>
              ) : null}
            </Card>
          ))
        )}
      </div>
    </PageContainer>
  );
}
