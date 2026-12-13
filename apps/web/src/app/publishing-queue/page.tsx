"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface PublishingResponse {
  officialTikTokApiEligible: boolean;
  defaultMode: string;
  items: Array<{
    id: string;
    mode: string;
    status: string;
    attemptCount: number;
    idempotencyKey: string;
    scheduledFor: string | null;
    lastError: string | null;
    exportPackage: { fullCaptionWithHashtags?: string; checklist?: string[] } | null;
    contentPost: { id: string; title: string };
    socialAccount: { handle: string };
    logs: Array<{ id: string; level: string; message: string; createdAt: string }>;
  }>;
}

export default function PublishingQueuePage() {
  const [data, setData] = useState<PublishingResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<PublishingResponse>("/publishing/jobs");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load publishing queue");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmManual = async (id: string) => {
    const notes = window.prompt("Optional operator notes for manual TikTok publication:") ?? "";
    try {
      await apiRequest(`/publishing/jobs/${id}/mark-manual-published`, {
        method: "POST",
        body: { notes: notes || undefined },
      });
      setMessage("Manual TikTok publication confirmed and logged.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm manual publish");
    }
  };

  const cancelJob = async (id: string) => {
    if (!window.confirm("Cancel this pending publishing job?")) return;
    try {
      await apiRequest(`/publishing/jobs/${id}/cancel`, { method: "POST" });
      setMessage("Publishing job cancelled.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel job");
    }
  };

  return (
    <PageContainer
      title="Publishing Queue & Manual Workflow"
      description="Idempotent BullMQ publishing jobs, audit logs, and export-ready manual TikTok workflow."
      actions={
        <div className="flex items-center gap-2">
          <Badge variant="warning">TikTok Official API: MANUAL_WORKFLOW</Badge>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Refresh
          </Button>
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

      {!data || data.items.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-xs text-muted-foreground">
            No publishing jobs queued yet. Schedule an APPROVED post from the Scheduler page.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.items.map((job) => (
            <Card key={job.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-sm">
                    {job.socialAccount.handle} — {job.contentPost.title}
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    Idempotency: {job.idempotencyKey} · Mode: {job.mode} · Attempts: {job.attemptCount}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      job.status === "PUBLISHED"
                        ? "success"
                        : job.status === "FAILED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {job.status}
                  </Badge>
                  {job.status !== "PUBLISHED" && job.status !== "CANCELLED" ? (
                    <>
                      <Button size="sm" onClick={() => void confirmManual(job.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Confirm Manual Publish
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void cancelJob(job.id)}>
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Cancel
                      </Button>
                    </>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {job.exportPackage?.fullCaptionWithHashtags ? (
                  <div className="rounded-md bg-secondary/40 p-2.5">
                    <p className="text-[11px] font-semibold text-muted-foreground mb-1">
                      Export-Ready Caption &amp; Hashtags:
                    </p>
                    <p className="whitespace-pre-wrap">{job.exportPackage.fullCaptionWithHashtags}</p>
                  </div>
                ) : null}
                {job.logs.length > 0 ? (
                  <div className="space-y-1">
                    {job.logs.map((log) => (
                      <div key={log.id} className="text-[11px] text-muted-foreground">
                        [{log.level}] {log.message}
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
