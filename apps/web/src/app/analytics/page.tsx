"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface AnalyticsOverview {
  disclaimer: string;
  totals: {
    views: number;
    likes: number;
    comments: number;
    shares: number;
    engagementRate: number | null;
    snapshotCount: number;
  };
  bySource: Array<{ source: string; count: number; views: number; likes: number }>;
  snapshots: Array<{
    id: string;
    source: string;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    followers: number;
    engagementRate: number | null;
    recordedAt: string;
    socialAccount: { handle: string };
  }>;
}

interface AccountOption {
  id: string;
  handle: string;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [socialAccountId, setSocialAccountId] = useState("");
  const [views, setViews] = useState("1000");
  const [likes, setLikes] = useState("85");
  const [comments, setComments] = useState("12");
  const [shares, setShares] = useState("7");
  const [followers, setFollowers] = useState("500");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ov, acc] = await Promise.all([
        apiRequest<AnalyticsOverview>("/analytics/overview"),
        apiRequest<{ items: AccountOption[] }>("/accounts"),
      ]);
      setData(ov);
      setAccounts(acc.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/analytics/snapshots", {
        method: "POST",
        body: {
          socialAccountId,
          source: "MANUAL_ENTRY",
          views: Number(views) || 0,
          likes: Number(likes) || 0,
          comments: Number(comments) || 0,
          shares: Number(shares) || 0,
          followers: Number(followers) || 0,
        },
      });
      setMessage("Manual analytics snapshot recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record snapshot");
    }
  };

  return (
    <PageContainer
      title="Analytics & Performance"
      description="All metrics are strictly source-tagged (OFFICIAL_API, MANUAL_ENTRY, INTERNAL_APP)."
    >
      {error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-red-300">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {message}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card><CardHeader className="pb-2"><CardDescription>Views</CardDescription><CardTitle>{(data?.totals.views ?? 0).toLocaleString()}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Likes</CardDescription><CardTitle>{(data?.totals.likes ?? 0).toLocaleString()}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Comments</CardDescription><CardTitle>{(data?.totals.comments ?? 0).toLocaleString()}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Shares</CardDescription><CardTitle>{(data?.totals.shares ?? 0).toLocaleString()}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Engagement Rate</CardDescription><CardTitle>{data?.totals.engagementRate !== null && data?.totals.engagementRate !== undefined ? `${data.totals.engagementRate}%` : "—"}</CardTitle></CardHeader></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Record Manual Analytics Snapshot</CardTitle>
          <CardDescription>{data?.disclaimer}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleRecord(e)} className="grid grid-cols-2 gap-3 md:grid-cols-8">
            <select
              required
              value={socialAccountId}
              onChange={(e) => setSocialAccountId(e.target.value)}
              className="md:col-span-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="">Select Account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.handle}</option>
              ))}
            </select>
            <input type="number" min={0} value={views} onChange={(e) => setViews(e.target.value)} placeholder="Views" className="rounded-md border border-border bg-background px-2.5 py-2 text-xs" />
            <input type="number" min={0} value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="Likes" className="rounded-md border border-border bg-background px-2.5 py-2 text-xs" />
            <input type="number" min={0} value={comments} onChange={(e) => setComments(e.target.value)} placeholder="Comments" className="rounded-md border border-border bg-background px-2.5 py-2 text-xs" />
            <input type="number" min={0} value={shares} onChange={(e) => setShares(e.target.value)} placeholder="Shares" className="rounded-md border border-border bg-background px-2.5 py-2 text-xs" />
            <input type="number" min={0} value={followers} onChange={(e) => setFollowers(e.target.value)} placeholder="Followers" className="rounded-md border border-border bg-background px-2.5 py-2 text-xs" />
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5 mr-1" />
              Save
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recorded Snapshots ({data?.snapshots.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {!data || data.snapshots.length === 0 ? (
            <p className="text-xs text-muted-foreground">No analytics snapshots recorded yet.</p>
          ) : (
            data.snapshots.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-md border border-border/70 p-3 text-xs">
                <div>
                  <span className="font-semibold">{s.socialAccount.handle}</span>
                  <span className="text-muted-foreground">
                    {" "}· Views: {s.views} · Likes: {s.likes} · Comments: {s.comments} · Shares: {s.shares}
                  </span>
                </div>
                <Badge variant="muted">{s.source}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
