"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Archive, Plus, RefreshCw, Search } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface Niche {
  id: string;
  name: string;
}

interface AccountItem {
  id: string;
  handle: string;
  displayName: string;
  status: string;
  publishingEligibility: string;
  niche: Niche | null;
  internalNotes: string | null;
  counts: { contentPosts: number; publishingJobs: number };
  archivedAt: string | null;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [niches, setNiches] = useState<Niche[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [nicheId, setNicheId] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (statusFilter) qs.set("status", statusFilter);
      const [accRes, nicheRes] = await Promise.all([
        apiRequest<{ items: AccountItem[] }>(`/accounts?${qs.toString()}`),
        apiRequest<Niche[]>("/niches"),
      ]);
      setAccounts(accRes.items);
      setNiches(nicheRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/accounts", {
        method: "POST",
        body: {
          handle,
          displayName,
          nicheId: nicheId || null,
          internalNotes: internalNotes || undefined,
        },
      });
      setHandle("");
      setDisplayName("");
      setInternalNotes("");
      setMessage("TikTok account registered successfully.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register account");
    }
  };

  const handleArchive = async (id: string) => {
    if (!window.confirm("Archive this TikTok account? Historical posts & logs are preserved.")) {
      return;
    }
    try {
      await apiRequest(`/accounts/${id}`, { method: "DELETE" });
      setMessage("Account archived.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to archive account");
    }
  };

  const handleBulkArchive = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Archive ${selectedIds.length} selected account(s)?`)) return;
    try {
      await apiRequest("/accounts/bulk", {
        method: "POST",
        body: { accountIds: selectedIds, action: "ARCHIVE" },
      });
      setSelectedIds([]);
      setMessage(`Archived ${selectedIds.length} account(s).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk archive failed");
    }
  };

  return (
    <PageContainer
      title="TikTok Accounts"
      description="Manage 5–20 internal TikTok accounts, niches, connection status, and official API eligibility."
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
      {message ? (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {message}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Register Internal TikTok Account</CardTitle>
          <CardDescription>
            Never enter TikTok account passwords. OAuth connection is managed through official API boundaries.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@handle_tiktok"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display Name"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <select
              value={nicheId}
              onChange={(e) => setNicheId(e.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">No Niche Assigned</option>
              {niches.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
            <Button type="submit">
              <Plus className="h-4 w-4 mr-1.5" />
              Add Account
            </Button>
            <input
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Internal notes (owner, target persona, publishing schedule notes...)"
              className="md:col-span-4 rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Registered Accounts ({accounts.length})</CardTitle>
            <CardDescription>Search, filter, or apply safe bulk archive actions.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search handle..."
                className="rounded-md border border-border bg-background pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="CONNECTED">CONNECTED</option>
              <option value="DISCONNECTED">DISCONNECTED</option>
              <option value="ERROR">ERROR</option>
              <option value="DISABLED">DISABLED</option>
            </select>
            {selectedIds.length > 0 ? (
              <Button variant="outline" size="sm" onClick={() => void handleBulkArchive()}>
                <Archive className="h-3.5 w-3.5 mr-1.5" />
                Archive ({selectedIds.length})
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-muted-foreground">Loading accounts...</p>
          ) : accounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No TikTok accounts registered yet. Use the form above to add your first account.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-2">Sel</th>
                    <th className="py-2 pr-3">Handle</th>
                    <th className="py-2 pr-3">Niche</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">TikTok API Eligibility</th>
                    <th className="py-2 pr-3">Posts</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {accounts.map((acc) => (
                    <tr key={acc.id}>
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(acc.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, acc.id] : prev.filter((x) => x !== acc.id),
                            )
                          }
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-foreground">{acc.handle}</div>
                        <div className="text-muted-foreground">{acc.displayName}</div>
                      </td>
                      <td className="py-2.5 pr-3">{acc.niche?.name ?? "—"}</td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={acc.status === "CONNECTED" ? "success" : "warning"}>
                          {acc.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="muted">{acc.publishingEligibility}</Badge>
                      </td>
                      <td className="py-2.5 pr-3">{acc.counts.contentPosts}</td>
                      <td className="py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleArchive(acc.id)}
                        >
                          Archive
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
