"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  organizationName: string;
  isActive: boolean;
  roles: string[];
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("OPERATOR");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<UserItem[]>("/users");
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users (Admin role required)");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/users", {
        method: "POST",
        body: { email, fullName, password, roles: [role] },
      });
      setEmail("");
      setFullName("");
      setPassword("");
      setMessage("Internal user created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    }
  };

  const toggleActive = async (user: UserItem) => {
    try {
      await apiRequest(`/users/${user.id}`, {
        method: "PATCH",
        body: { isActive: !user.isActive },
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  };

  return (
    <PageContainer
      title="Users & RBAC Management"
      description="Manage internal AAR Group users and enforce backend role permissions (Super Admin, Admin, Operator, Viewer)."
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
          <CardTitle className="text-base">Create Internal User</CardTitle>
          <CardDescription>Passwords are hashed with scrypt + per-user random salt.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@aargroup.local" className="rounded-md border border-border bg-background px-3 py-2 text-xs" />
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="rounded-md border border-border bg-background px-3 py-2 text-xs" />
            <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial password (min 8)" className="rounded-md border border-border bg-background px-3 py-2 text-xs" />
            <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md border border-border bg-background px-3 py-2 text-xs">
              <option value="OPERATOR">OPERATOR</option>
              <option value="ADMIN">ADMIN</option>
              <option value="VIEWER">VIEWER</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            </select>
            <Button type="submit" size="sm">
              <UserPlus className="h-3.5 w-3.5 mr-1.5" />
              Create User
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Members ({users.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between rounded-md border border-border/70 p-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{u.fullName}</p>
                <p className="text-muted-foreground">{u.email} · {u.organizationName}</p>
              </div>
              <div className="flex items-center gap-2">
                {u.roles.map((r) => (
                  <Badge key={r} variant="default">{r}</Badge>
                ))}
                <Badge variant={u.isActive ? "success" : "danger"}>
                  {u.isActive ? "ACTIVE" : "DISABLED"}
                </Badge>
                <Button variant="outline" size="sm" onClick={() => void toggleActive(u)}>
                  {u.isActive ? "Disable" : "Activate"}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
