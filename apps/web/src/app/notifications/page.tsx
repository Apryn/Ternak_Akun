"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface NotificationsData {
  unreadCount: number;
  items: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

interface NotificationPrefs {
  inAppEnabled: boolean;
  publishingAlerts: boolean;
  approvalAlerts: boolean;
  authExpiryAlerts: boolean;
  aiCompletionAlerts: boolean;
}

export default function NotificationsPage() {
  const [data, setData] = useState<NotificationsData | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [n, p] = await Promise.all([
        apiRequest<NotificationsData>("/notifications"),
        apiRequest<NotificationPrefs>("/notifications/preferences"),
      ]);
      setData(n);
      setPrefs(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    await apiRequest("/notifications/read-all", { method: "POST" });
    await load();
  };

  const togglePref = async (key: keyof NotificationPrefs) => {
    if (!prefs) return;
    await apiRequest("/notifications/preferences", {
      method: "PATCH",
      body: { [key]: !prefs[key] },
    });
    await load();
  };

  return (
    <PageContainer
      title="Notification Center"
      description="In-app workflow notifications and per-user alert preferences."
      actions={
        <Button variant="outline" size="sm" onClick={() => void markAll()}>
          <CheckCheck className="h-3.5 w-3.5 mr-1.5" />
          Mark All Read ({data?.unreadCount ?? 0})
        </Button>
      }
    >
      {error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-red-300">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Recent Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!data || data.items.length === 0 ? (
              <p className="text-xs text-muted-foreground">No notifications yet.</p>
            ) : (
              data.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-border/70 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{item.title}</span>
                      <Badge variant={item.isRead ? "muted" : "default"}>{item.type}</Badge>
                    </div>
                    <p className="text-muted-foreground mt-1">{item.message}</p>
                  </div>
                  {!item.isRead ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        await apiRequest(`/notifications/${item.id}/read`, { method: "PATCH" });
                        await load();
                      }}
                    >
                      Mark Read
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Preferences</CardTitle>
            <CardDescription>Toggle which alerts appear in your inbox.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {prefs
              ? (
                  [
                    ["inAppEnabled", "In-App Notifications"],
                    ["publishingAlerts", "Publishing Alerts"],
                    ["approvalAlerts", "Content Approval Alerts"],
                    ["authExpiryAlerts", "OAuth Expiry Alerts"],
                    ["aiCompletionAlerts", "AI Job Completion Alerts"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between">
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[key]}
                      onChange={() => void togglePref(key)}
                    />
                  </label>
                ))
              : null}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
