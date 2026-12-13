"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Database, Layers, RefreshCw, Server } from "lucide-react";
import type {
  ApiResponse,
  DatabaseHealthResponse,
  HealthResponse,
  QueueHealthResponse,
} from "@ternak-akun/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/states/module-states";

interface HealthSnapshot {
  api: HealthResponse | null;
  database: DatabaseHealthResponse | null;
  queue: QueueHealthResponse | null;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export function SystemHealthPanel() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<HealthSnapshot>({
    api: null,
    database: null,
    queue: null,
  });

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apiRes, dbRes, queueRes] = await Promise.all([
        fetch(`${API_BASE}/health`, { cache: "no-store" }),
        fetch(`${API_BASE}/health/database`, { cache: "no-store" }),
        fetch(`${API_BASE}/health/queue`, { cache: "no-store" }),
      ]);

      if (!apiRes.ok || !dbRes.ok || !queueRes.ok) {
        throw new Error("One or more API health endpoints returned a non-200 status.");
      }

      const apiJson = (await apiRes.json()) as ApiResponse<HealthResponse>;
      const dbJson = (await dbRes.json()) as ApiResponse<DatabaseHealthResponse>;
      const queueJson = (await queueRes.json()) as ApiResponse<QueueHealthResponse>;

      setSnapshot({
        api: apiJson.data,
        database: dbJson.data,
        queue: queueJson.data,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Ensure NestJS API is running at ${API_BASE})`
          : `Unable to reach NestJS API at ${API_BASE}`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  if (loading) {
    return <LoadingState label="Checking NestJS API, PostgreSQL, and Redis/BullMQ health..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Backend API Health Check Unavailable"
        description={error}
        onRetry={() => void fetchHealth()}
      />
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle>Live Infrastructure Telemetry</CardTitle>
          <CardDescription>Real-time status polled from NestJS health endpoints</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchHealth()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-md border border-border/80 bg-secondary/30 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Server className="h-4 w-4 text-primary" />
                NestJS API
              </span>
              <Badge variant={snapshot.api?.status === "ok" ? "success" : "danger"}>
                {snapshot.api?.status?.toUpperCase() ?? "UNKNOWN"}
              </Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-foreground">
              {snapshot.api?.service ?? "ternak-akun-api"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Env: {snapshot.api?.environment ?? "-"} · Uptime: {snapshot.api?.uptimeSeconds ?? 0}s
            </p>
          </div>

          <div className="rounded-md border border-border/80 bg-secondary/30 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Database className="h-4 w-4 text-primary" />
                PostgreSQL
              </span>
              <Badge variant={snapshot.database?.status === "up" ? "success" : "danger"}>
                {snapshot.database?.status?.toUpperCase() ?? "UNKNOWN"}
              </Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-foreground">
              {snapshot.database?.latencyMs !== null && snapshot.database?.latencyMs !== undefined
                ? `${snapshot.database.latencyMs} ms`
                : "Offline"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {snapshot.database?.message ?? "No response"}
            </p>
          </div>

          <div className="rounded-md border border-border/80 bg-secondary/30 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Layers className="h-4 w-4 text-primary" />
                Redis &amp; BullMQ
              </span>
              <Badge variant={snapshot.queue?.status === "up" ? "success" : "danger"}>
                {snapshot.queue?.status?.toUpperCase() ?? "UNKNOWN"}
              </Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-foreground">
              {snapshot.queue?.queues.length ?? 0} Registered Queues
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {snapshot.queue?.message ?? "No response"}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
