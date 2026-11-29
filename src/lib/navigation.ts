import {
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  Compass,
  Home,
  Lightbulb,
  Link2,
  MessageCircle,
  ScrollText,
  Search,
  Settings2,
  Activity,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * Every workspace page, in sidebar order. `ready: false` pages show in the
 * sidebar as "Soon" and can't be opened; flip the flag as each one ships.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  ready: boolean;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

const SECTIONS: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/home", label: "Home", icon: Home, ready: true },
      { href: "/ask", label: "Ask", icon: MessageCircle, ready: true },
      { href: "/ideas", label: "Ideas & scripts", icon: Lightbulb, ready: true },
      { href: "/calendar", label: "Calendar", icon: CalendarDays, ready: false },
      { href: "/deals", label: "Brand deals", icon: Briefcase, ready: true },
    ],
  },
  {
    title: "Research",
    items: [
      { href: "/insights", label: "Insights", icon: BarChart3, ready: false },
      { href: "/link-lab", label: "Link Lab", icon: Link2, ready: true },
      { href: "/niche", label: "Niche", icon: Compass, ready: false },
      { href: "/research", label: "Web research", icon: Search, ready: true },
      { href: "/competitors", label: "Competitors", icon: Users, ready: false },
      { href: "/trackers", label: "Trackers", icon: Activity, ready: false },
    ],
  },
  {
    title: "You",
    items: [
      { href: "/library", label: "Library", icon: BookOpen, ready: false },
      { href: "/settings", label: "Settings", icon: Settings2, ready: false },
      { href: "/diagnostics", label: "Diagnostics", icon: ScrollText, ready: true },
    ],
  },
];

/** Within each category, pages that are open come first and "Soon" ones follow; order is otherwise kept. */
export const NAV_SECTIONS: NavSection[] = SECTIONS.map((s) => ({
  ...s,
  items: [...s.items.filter((i) => i.ready), ...s.items.filter((i) => !i.ready)],
}));

/** Bottom tabs on phones (from the mobile design). */
export const MOBILE_TABS: NavItem[] = ["/home", "/insights", "/calendar", "/deals"].map(
  (href) => NAV_SECTIONS.flatMap((s) => s.items).find((item) => item.href === href)!,
);

/** Path prefixes that need a signed-in user. */
export const PROTECTED_PREFIXES = [
  ...NAV_SECTIONS.flatMap((s) => s.items.map((item) => item.href)),
  "/onboarding",
  "/scripts",
];

/** Sign-in pages a signed-in user should skip. */
export const AUTH_PAGES = ["/login", "/signup"];

export const DEFAULT_SIGNED_IN_PATH = "/home";

/**
 * Only allow redirecting back to an internal path, never to another site
 * (prevents open redirects through ?next=).
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_SIGNED_IN_PATH;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return DEFAULT_SIGNED_IN_PATH;
  }
  return next;
}
