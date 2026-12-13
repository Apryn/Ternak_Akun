"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface Niche {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  contentPillars: Array<{ id: string; name: string }>;
  _count: { accounts: number; contentPillars: number; contentPosts: number };
}

interface Strategy {
  id: string;
  name: string;
  isTemplate: boolean;
  targetAudience: string;
  toneOfVoice: string;
  hashtags: string[];
  niche: { id: string; name: string } | null;
  socialAccount: { id: string; handle: string } | null;
}

export default function StrategyPage() {
  const [niches, setNiches] = useState<Niche[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [nicheName, setNicheName] = useState("");
  const [pillarNicheId, setPillarNicheId] = useState("");
  const [pillarName, setPillarName] = useState("");
  const [stratName, setStratName] = useState("");
  const [stratAudience, setStratAudience] = useState("");
  const [stratTone, setStratTone] = useState("Informatif, ringkas, dan natural");
  const [stratTemplate, setStratTemplate] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [n, s] = await Promise.all([
        apiRequest<Niche[]>("/niches"),
        apiRequest<Strategy[]>("/strategies"),
      ]);
      setNiches(n);
      setStrategies(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load strategy data");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createNiche = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/niches", { method: "POST", body: { name: nicheName } });
      setNicheName("");
      setMessage("Niche created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create niche");
    }
  };

  const createPillar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/pillars", {
        method: "POST",
        body: { nicheId: pillarNicheId, name: pillarName },
      });
      setPillarName("");
      setMessage("Content pillar created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create pillar");
    }
  };

  const createStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/strategies", {
        method: "POST",
        body: {
          name: stratName,
          isTemplate: stratTemplate,
          nicheId: pillarNicheId || null,
          targetAudience: stratAudience,
          toneOfVoice: stratTone,
          contentFormats: ["Talking Head 9:16", "Quick Tutorial"],
        },
      });
      setStratName("");
      setStratAudience("");
      setMessage("Content strategy saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save strategy");
    }
  };

  return (
    <PageContainer
      title="Niche & Content Strategy"
      description="Define niches, content pillars, reusable strategy templates, and account relationships."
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Niches & Content Pillars</CardTitle>
            <CardDescription>Group TikTok accounts into niches and structured content pillars.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => void createNiche(e)} className="flex gap-2">
              <input
                required
                value={nicheName}
                onChange={(e) => setNicheName(e.target.value)}
                placeholder="New niche name (e.g. Otomotif, Personal Finance)"
                className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5 mr-1" />
                Niche
              </Button>
            </form>

            <form onSubmit={(e) => void createPillar(e)} className="flex gap-2">
              <select
                required
                value={pillarNicheId}
                onChange={(e) => setPillarNicheId(e.target.value)}
                className="rounded-md border border-border bg-background px-2.5 py-2 text-xs"
              >
                <option value="">Select Niche</option>
                {niches.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
              <input
                required
                value={pillarName}
                onChange={(e) => setPillarName(e.target.value)}
                placeholder="New content pillar"
                className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5 mr-1" />
                Pillar
              </Button>
            </form>

            <div className="space-y-2 pt-2">
              {niches.length === 0 ? (
                <p className="text-xs text-muted-foreground">No niches created yet.</p>
              ) : (
                niches.map((n) => (
                  <div key={n.id} className="rounded-md border border-border/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{n.name}</span>
                      <Badge variant="muted">{n._count.accounts} accounts</Badge>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {n.contentPillars.length === 0 ? (
                        <span className="text-[11px] text-muted-foreground">No pillars yet</span>
                      ) : (
                        n.contentPillars.map((p) => (
                          <Badge key={p.id} variant="default">
                            {p.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Content Strategies & Templates</CardTitle>
            <CardDescription>Reusable audience, tone of voice, and brand guidelines for AI Studio.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => void createStrategy(e)} className="space-y-2.5">
              <input
                required
                value={stratName}
                onChange={(e) => setStratName(e.target.value)}
                placeholder="Strategy name"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <input
                required
                value={stratAudience}
                onChange={(e) => setStratAudience(e.target.value)}
                placeholder="Target audience (e.g. Usia 20-35 pekerja kantoran Indonesia)"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <input
                required
                value={stratTone}
                onChange={(e) => setStratTone(e.target.value)}
                placeholder="Tone of voice"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={stratTemplate}
                  onChange={(e) => setStratTemplate(e.target.checked)}
                />
                Save as reusable template
              </label>
              <Button type="submit" size="sm">
                Save Strategy
              </Button>
            </form>

            <div className="space-y-2 pt-2">
              {strategies.map((s) => (
                <div key={s.id} className="rounded-md border border-border/70 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">{s.name}</span>
                    <Badge variant={s.isTemplate ? "success" : "muted"}>
                      {s.isTemplate ? "Template" : s.socialAccount?.handle ?? "Strategy"}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">Audience: {s.targetAudience}</p>
                  <p className="text-muted-foreground">Tone: {s.toneOfVoice}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
