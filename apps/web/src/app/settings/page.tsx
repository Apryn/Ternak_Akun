"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface SystemSetting {
  id: string;
  key: string;
  category: string;
  value: Record<string, unknown>;
}

interface AuditEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  actor: { fullName: string; email: string } | null;
  createdAt: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await apiRequest<SystemSetting[]>("/settings");
      setSettings(s);
    } catch {
      // non-admin may not have settings permission
    }
    try {
      const a = await apiRequest<AuditEntry[]>("/audit-logs?limit=25");
      setAuditLogs(a);
    } catch {
      // non-admin may not have audit permission
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated and all other active sessions revoked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password change failed");
    }
  };

  return (
    <PageContainer
      title="Settings, Security & Audit Trail"
      description="System configuration (secrets always redacted), account password security, and immutable audit logs."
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
          <CardTitle className="text-base">Change Password</CardTitle>
          <CardDescription>Updating your password revokes all other active sessions automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handlePasswordChange(e)} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input required type="password" minLength={8} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="rounded-md border border-border bg-background px-3 py-2 text-xs" />
            <input required type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" className="rounded-md border border-border bg-background px-3 py-2 text-xs" />
            <Button type="submit" size="sm">
              <KeyRound className="h-3.5 w-3.5 mr-1.5" />
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Platform &amp; Provider Settings</CardTitle>
          <CardDescription>Sensitive keys and tokens are never exposed to the browser.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {settings.map((s) => (
            <div key={s.id} className="rounded-md border border-border/70 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{s.key}</span>
                <Badge variant="muted">{s.category}</Badge>
              </div>
              <pre className="overflow-x-auto text-[11px] text-muted-foreground">
                {JSON.stringify(s.value, null, 2)}
              </pre>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Immutable Audit Log ({auditLogs.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 max-h-80 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No audit entries visible for your role.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between rounded-md border border-border/60 p-2.5 text-xs">
                <div>
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-muted-foreground"> · {log.actor?.fullName ?? "System"} · {log.resourceType}</span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {new Date(log.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
