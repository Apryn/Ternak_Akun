"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, CopyPlus, Plus, Send, XCircle } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface ContentPost {
  id: string;
  title: string;
  hookText: string | null;
  scriptText: string | null;
  caption: string | null;
  hashtags: string[];
  status: string;
  duplicateWarning: string | null;
  isAiGenerated: boolean;
  socialAccount: { id: string; handle: string };
  _count: { variations: number; mediaAssets: number; revisions: number };
}

interface AccountOption {
  id: string;
  handle: string;
  displayName: string;
}

export default function ContentLibraryPage() {
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [socialAccountId, setSocialAccountId] = useState("");
  const [title, setTitle] = useState("");
  const [hookText, setHookText] = useState("");
  const [scriptText, setScriptText] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtagsRaw, setHashtagsRaw] = useState("#tiktokid,#aargroup");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      const [postRes, accRes] = await Promise.all([
        apiRequest<{ items: ContentPost[] }>(`/content?${qs.toString()}`),
        apiRequest<{ items: AccountOption[] }>("/accounts"),
      ]);
      setPosts(postRes.items);
      setAccounts(accRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load content posts");
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/content", {
        method: "POST",
        body: {
          socialAccountId,
          title,
          hookText: hookText || undefined,
          scriptText: scriptText || undefined,
          caption: caption || undefined,
          hashtags: hashtagsRaw
            .split(",")
            .map((h) => h.trim())
            .filter(Boolean),
        },
      });
      setTitle("");
      setHookText("");
      setScriptText("");
      setCaption("");
      setMessage("Content post created with revision v1.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create content post");
    }
  };

  const runAction = async (path: string, body?: unknown, okMsg?: string) => {
    setError(null);
    try {
      await apiRequest(path, { method: "POST", body });
      if (okMsg) setMessage(okMsg);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    }
  };

  return (
    <PageContainer
      title="Content Library & CMS"
      description="Create, edit, review, approve, and manage content variations with revision history and duplicate checks."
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
          <CardTitle className="text-base">New Content Draft</CardTitle>
          <CardDescription>Assign a target TikTok account, hook, script, caption, and hashtags.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select
              required
              value={socialAccountId}
              onChange={(e) => setSocialAccountId(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="">Select Target TikTok Account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.handle} ({a.displayName})
                </option>
              ))}
            </select>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Content Title"
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={hookText}
              onChange={(e) => setHookText(e.target.value)}
              placeholder="Opening Hook (0-3s)"
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={hashtagsRaw}
              onChange={(e) => setHashtagsRaw(e.target.value)}
              placeholder="Comma-separated hashtags"
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Video script..."
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="TikTok caption..."
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <div className="md:col-span-2">
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Save Draft
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Content Pipeline ({posts.length})</CardTitle>
            <CardDescription>Editorial approval workflow before scheduling.</CardDescription>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="AI_GENERATED">AI_GENERATED</option>
            <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
            <option value="APPROVED">APPROVED</option>
            <option value="SCHEDULED">SCHEDULED</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </CardHeader>
        <CardContent className="space-y-3">
          {posts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No content posts found.</p>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="rounded-md border border-border/70 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{post.title}</span>
                      <Badge variant={post.status === "APPROVED" || post.status === "PUBLISHED" ? "success" : "default"}>
                        {post.status}
                      </Badge>
                      {post.isAiGenerated ? <Badge variant="warning">AI Assisted</Badge> : null}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Account: {post.socialAccount.handle} · Revisions: {post._count.revisions} · Variations:{" "}
                      {post._count.variations}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {post.status !== "PENDING_APPROVAL" && post.status !== "APPROVED" && post.status !== "PUBLISHED" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void runAction(
                            `/content/${post.id}/submit-approval`,
                            undefined,
                            "Submitted for approval.",
                          )
                        }
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        Submit
                      </Button>
                    ) : null}
                    {post.status === "PENDING_APPROVAL" ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() =>
                            void runAction(`/content/${post.id}/approve`, undefined, "Post approved.")
                          }
                        >
                          <Check className="h-3.5 w-3.5 mr-1" />
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void runAction(
                              `/content/${post.id}/reject`,
                              { reason: "Needs revision" },
                              "Post rejected.",
                            )
                          }
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" />
                          Reject
                        </Button>
                      </>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void runAction(
                          `/content/${post.id}/variations`,
                          { variationLabel: `Var ${post._count.variations + 1}` },
                          "Created variation.",
                        )
                      }
                    >
                      <CopyPlus className="h-3.5 w-3.5 mr-1" />
                      Variation
                    </Button>
                  </div>
                </div>
                {post.duplicateWarning ? (
                  <p className="text-[11px] text-amber-300">Warning: {post.duplicateWarning}</p>
                ) : null}
                {post.caption ? <p className="text-xs text-muted-foreground">{post.caption}</p> : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
