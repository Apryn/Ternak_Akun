import {
  Activity,
  BarChart3,
  CalendarClock,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  sprintTarget: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard, sprintTarget: "Sprint 0" },
  { label: "Accounts", href: "/accounts", icon: Users, sprintTarget: "Sprint 1" },
  { label: "AI Content Engine", href: "/ai-engine", icon: Sparkles, sprintTarget: "Sprint 2" },
  { label: "Content Library", href: "/content-library", icon: FolderKanban, sprintTarget: "Sprint 3" },
  { label: "Scheduler", href: "/scheduler", icon: CalendarClock, sprintTarget: "Sprint 5" },
  { label: "Publishing Queue", href: "/publishing-queue", icon: ListChecks, sprintTarget: "Sprint 6" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, sprintTarget: "Sprint 7" },
  { label: "Account Health", href: "/account-health", icon: Activity, sprintTarget: "Sprint 7" },
  { label: "Settings", href: "/settings", icon: Settings, sprintTarget: "Sprint 1" },
];
