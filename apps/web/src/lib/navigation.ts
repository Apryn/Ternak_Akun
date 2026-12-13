import {
  Activity,
  BarChart3,
  Bell,
  CalendarClock,
  Compass,
  Film,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Settings,
  Shield,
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
  { label: "Overview", href: "/", icon: LayoutDashboard, sprintTarget: "RC 1.0" },
  { label: "Accounts", href: "/accounts", icon: Users, sprintTarget: "RC 1.0" },
  { label: "AI Content Engine", href: "/ai-engine", icon: Sparkles, sprintTarget: "RC 1.0" },
  { label: "Content Library", href: "/content-library", icon: FolderKanban, sprintTarget: "RC 1.0" },
  { label: "Scheduler", href: "/scheduler", icon: CalendarClock, sprintTarget: "RC 1.0" },
  { label: "Publishing Queue", href: "/publishing-queue", icon: ListChecks, sprintTarget: "RC 1.0" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, sprintTarget: "RC 1.0" },
  { label: "Account Health", href: "/account-health", icon: Activity, sprintTarget: "RC 1.0" },
  { label: "Settings", href: "/settings", icon: Settings, sprintTarget: "RC 1.0" },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { label: "Niche & Strategy", href: "/strategy", icon: Compass, sprintTarget: "RC 1.0" },
  { label: "Media Library", href: "/media", icon: Film, sprintTarget: "RC 1.0" },
  { label: "Notifications", href: "/notifications", icon: Bell, sprintTarget: "RC 1.0" },
  { label: "Users & Roles", href: "/users", icon: Shield, sprintTarget: "RC 1.0" },
];
