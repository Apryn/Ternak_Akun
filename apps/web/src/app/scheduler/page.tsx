"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface CalendarResponse {
  timezone: string;
  view: string;
  totalScheduled: number;
  groupedByDay: Record<
    string,
    Array<{
      id: string;
      title: string;
      status: string;
      scheduledFor: string | null;
      socialAccount: { handle: string };
    }>
  >;
}

interface ApprovedPost {
  id: string;
  title: string;
  socialAccount: { handle: string };
}

export default function SchedulerPage() {
  const [view, setView] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [approvedPosts, setApprovedPosts] = useState<ApprovedPost[]>([]);
  const [selectedPostId, setSelectedPostId] = useState("");
  const [scheduledForLocal, setScheduledForLocal] = useState("");
  const [consent, setConsent] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [cal, approved] = await Promise.all([
        apiRequest<CalendarResponse>(`/content/calendar?view=${view}`),
        apiRequest<{ items: ApprovedPost[] }>("/content?status=APPROVED"),
      ]);
      setCalendar(cal);
      setApprovedPosts(approved.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load calendar");
    }
  }, [view]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const iso = new Date(scheduledForLocal).toISOString();
      await apiRequest("/publishing/schedule", {
        method: "POST",
        body: {
          contentPostId: selectedPostId,
          scheduledFor: iso,
          userConsentRecorded: consent,
          privacyLevel: "SELF_ONLY",
        },
      });
      setSelectedPostId("");
      setMessage("Content scheduled with idempotency protection.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scheduling failed");
    }
  };

  return (
    <PageContainer
      title="Content Calendar & Scheduler"
      description="Daily, weekly, and monthly schedule in Asia/Jakarta (WIB). Only APPROVED posts can be scheduled."
      actions={
        <div className="flex gap-1.5">
          {(["daily", "weekly", "monthly"] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={view === v ? "default" : "outline"}
              onClick={() => setView(v)}
            >
              {v.toUpperCase()}
            </Button>
          ))}
        </div>
      }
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule Approved Content</CardTitle>
          <CardDescription>
            When official TikTok Content Posting API is unavailable, schedules act as reminders &amp; manual export workflows.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSchedule(e)} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <select
              required
              value={selectedPostId}
              onChange={(e) => setSelectedPostId(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="">Select APPROVED Content Post</option>
              {approvedPosts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.socialAccount.handle} — {p.title}
                </option>
              ))}
            </select>
            <input
              required
              type="datetime-local"
              value={scheduledForLocal}
              onChange={(e) => setScheduledForLocal(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <Button type="submit" size="sm">
              <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
              Schedule Post
            </Button>
            <label className="md:col-span-3 flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Explicit operator publishing consent recorded
            </label>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Calendar ({calendar?.timezone ?? "Asia/Jakarta"}) — {calendar?.totalScheduled ?? 0} scheduled
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!calendar || Object.keys(calendar.groupedByDay).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No scheduled posts in this {view} window. Approve a post in Content Library first, then schedule it above.
            </p>
          ) : (
            Object.entries(calendar.groupedByDay).map(([day, posts]) => (
              <div key={day} className="rounded-md border border-border/70 p-3 space-y-2">
                <p className="text-xs font-semibold text-primary">{day} (WIB)</p>
                {posts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span>
                      <span className="font-medium">{p.socialAccount.handle}</span> · {p.title}
                    </span>
                    <Badge variant="default">{p.status}</Badge>
                  </div>
                ))}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
