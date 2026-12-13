import { Cpu, Film, ShieldAlert, Users } from "lucide-react";
import { QUEUE_NAMES } from "@ternak-akun/contracts";
import { PageContainer } from "@/components/layout/page-container";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SystemHealthPanel } from "@/components/dashboard/system-health-panel";

const PLACEHOLDER_KPIS = [
  {
    label: "Managed TikTok Accounts",
    value: "0 / 20",
    note: "Sprint 0 Placeholder — Account registry activates in Sprint 1",
    icon: Users,
  },
  {
    label: "AI Scripts Generated",
    value: "0",
    note: "Sprint 0 Placeholder — Gemini provider activates in Sprint 2",
    icon: Cpu,
  },
  {
    label: "Rendered Media Assets",
    value: "0",
    note: "Sprint 0 Placeholder — FFmpeg pipeline activates in Sprint 3",
    icon: Film,
  },
  {
    label: "Publishing Eligible Accounts",
    value: "0",
    note: "Gated on official TikTok API audit & user consent verification",
    icon: ShieldAlert,
  },
];

const QUEUE_LIST = [
  { name: QUEUE_NAMES.AI_GENERATION, role: "Topic, script, caption, and policy review jobs" },
  { name: QUEUE_NAMES.MEDIA_PROCESSING, role: "FFmpeg template rendering and subtitle burn-in" },
  { name: QUEUE_NAMES.CONTENT_SCHEDULING, role: "Account-aware posting cadence & slot dispatch" },
  { name: QUEUE_NAMES.PUBLISHING, role: "Compliant TikTok adapter submission & status sync" },
  { name: QUEUE_NAMES.ANALYTICS_SYNC, role: "Periodic account and post performance ingestion" },
];

export default function OverviewPage() {
  return (
    <PageContainer
      title="Operations Overview"
      description="Centralized command center for AAR Group multi-account TikTok content automation."
      badge="Sprint 0 Foundation"
    >
      {/* Clearly labeled placeholder KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLACEHOLDER_KPIS.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {kpi.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tracking-tight text-foreground">{kpi.value}</div>
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{kpi.note}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Live API / DB / Queue Health */}
      <SystemHealthPanel />

      {/* Architecture & Compliance Summary */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>BullMQ Queue Topology</CardTitle>
            <CardDescription>
              Independent worker queues configured for Sprint 0 foundation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {QUEUE_LIST.map((q) => (
              <div
                key={q.name}
                className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/25 px-3.5 py-2.5"
              >
                <div>
                  <p className="font-mono text-xs font-medium text-primary">{q.name}</p>
                  <p className="text-[11px] text-muted-foreground">{q.role}</p>
                </div>
                <Badge variant="muted">Standby</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>TikTok Integration Readiness States</CardTitle>
            <CardDescription>
              Publishing stays disabled behind the platform adapter boundary until verified
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md border border-border/70 bg-secondary/25 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">1. NOT_CONNECTED</span>
                <Badge variant="muted">Default</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Account exists in internal registry; no OAuth connection established.
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-secondary/25 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">2. CONNECTED</span>
                <Badge variant="warning">OAuth Only</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                OAuth completed with encrypted token storage; publishing still gated.
              </p>
            </div>
            <div className="rounded-md border border-border/70 bg-secondary/25 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  3. PUBLISHING_ELIGIBLE
                </span>
                <Badge variant="success">Audit Verified</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                TikTok Content Posting API eligibility, privacy selection, and user consent verified.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
