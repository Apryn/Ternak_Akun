"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FilePlus2, Sparkles } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

const AI_TYPES = [
  "IDEA",
  "SCRIPT",
  "CAPTION",
  "HOOK",
  "CTA",
  "HASHTAGS",
  "VARIATION",
  "CALENDAR",
  "QUALITY_REVIEW",
  "POLICY_CHECK",
] as const;

interface AiStatus {
  provider: string;
  model: string;
  promptVersion: string;
  isMock: boolean;
  usage: { totalGenerations: number; mockGenerations: number; realGenerations: number };
}

interface AiGenerationItem {
  id: string;
  type: string;
  status: string;
  provider: string;
  isMock: boolean;
  outputData: Record<string, unknown> | null;
  createdAt: string;
}

interface AccountOption {
  id: string;
  handle: string;
  displayName: string;
}

export default function AiEnginePage() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [generations, setGenerations] = useState<AiGenerationItem[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [type, setType] = useState<string>("IDEA");
  const [socialAccountId, setSocialAccountId] = useState("");
  const [nicheName, setNicheName] = useState("Otomotif & Perawatan Motor");
  const [pillarName, setPillarName] = useState("Tips Perawatan Harian");
  const [topicTitle, setTopicTitle] = useState("3 Tanda Oli Motor Wajib Diganti");
  const [scriptText, setScriptText] = useState("");
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, g, a] = await Promise.all([
        apiRequest<AiStatus>("/ai/status"),
        apiRequest<AiGenerationItem[]>("/ai/generations"),
        apiRequest<{ items: AccountOption[] }>("/accounts"),
      ]);
      setStatus(s);
      setGenerations(g);
      setAccounts(a.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load AI engine");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/ai/generate", {
        method: "POST",
        body: {
          type,
          socialAccountId: socialAccountId || undefined,
          nicheName,
          pillarName,
          topicTitle,
          scriptText: scriptText || undefined,
          language: "id",
        },
      });
      setMessage(`AI ${type} generated and persisted.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setRunning(false);
    }
  };

  const approveGen = async (id: string) => {
    await apiRequest(`/ai/generations/${id}`, { method: "PATCH", body: { status: "APPROVED" } });
    setMessage("AI output approved.");
    await load();
  };

  const convertToPost = async (id: string) => {
    if (!socialAccountId && accounts.length === 0) {
      setError("Please register a TikTok account first to convert AI output into a Content Post.");
      return;
    }
    try {
      await apiRequest(`/ai/generations/${id}/convert-to-post`, {
        method: "POST",
        body: { socialAccountId: socialAccountId || accounts[0]?.id },
      });
      setMessage("Converted AI output into a Content Post in Content Library.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
    }
  };

  return (
    <PageContainer
      title="AI Content Studio"
      description="10-capability AI generator with prompt versioning, Zod output validation, and transparent mock labeling."
      actions={
        status ? (
          <Badge variant={status.isMock ? "warning" : "success"}>
            {status.isMock ? `MOCK PROVIDER (${status.provider})` : `LIVE (${status.provider})`}
          </Badge>
        ) : null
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
          <CardTitle className="text-base">Generate Content Assets</CardTitle>
          <CardDescription>
            {status?.isMock
              ? "GEMINI_API_KEY is not configured — running deterministic MockAiContentProvider clearly marked as MOCK."
              : `Connected to ${status?.model ?? "Gemini"} (${status?.promptVersion ?? "v1.0.0"}).`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleGenerate(e)} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              {AI_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={socialAccountId}
              onChange={(e) => setSocialAccountId(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="">Account Context (Optional)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.handle} ({a.displayName})
                </option>
              ))}
            </select>
            <input
              value={nicheName}
              onChange={(e) => setNicheName(e.target.value)}
              placeholder="Niche"
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={pillarName}
              onChange={(e) => setPillarName(e.target.value)}
              placeholder="Content Pillar"
              className="rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <input
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="Topic / Working Title"
              className="md:col-span-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Optional existing script/caption (for QUALITY_REVIEW, POLICY_CHECK, VARIATION)"
              className="md:col-span-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
            />
            <Button type="submit" disabled={running}>
              <Sparkles className="h-4 w-4 mr-1.5" />
              {running ? "Generating..." : `Run ${type}`}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {generations.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-xs text-muted-foreground">
              No AI generations saved yet. Run a generation above to test the pipeline.
            </CardContent>
          </Card>
        ) : (
          generations.map((g) => (
            <Card key={g.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="default">{g.type}</Badge>
                  <Badge variant={g.isMock ? "warning" : "success"}>
                    {g.isMock ? "MOCK" : g.provider}
                  </Badge>
                  <Badge variant="muted">{g.status}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => void approveGen(g.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                    Approve
                  </Button>
                  <Button variant="default" size="sm" onClick={() => void convertToPost(g.id)}>
                    <FilePlus2 className="h-3.5 w-3.5 mr-1" />
                    Convert to Post
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="overflow-x-auto rounded-md bg-secondary/40 p-3 text-[11px] text-foreground">
                  {JSON.stringify(g.outputData, null, 2)}
                </pre>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </PageContainer>
  );
}
