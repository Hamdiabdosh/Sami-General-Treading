import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  Receipt,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Users,
  Truck,
  AlertTriangle,
  ClipboardList,
  DollarSign,
  ScrollText,
  Database,
  History,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSidebarState } from "./SidebarState";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import { Badge } from "@/components/ui/badge";

type NavChild = {
  title: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[] | null;
};

type NavGroup = {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[] | null;
  children: NavChild[];
};

type NavItem = {
  title: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[] | null;
};

const navGroups: NavGroup[] = [
  {
    title: "Inventory",
    icon: Package,
    roles: ["Manager", "Inventory Staff"],
    children: [
      { title: "Inventory", path: "/inventory", icon: Package, roles: ["Manager", "Inventory Staff"] },
      { title: "Stock Alerts", path: "/inventory/alerts", icon: AlertTriangle, roles: ["Manager", "Inventory Staff"] },
      { title: "Purchase Orders", path: "/purchase-orders", icon: ClipboardList, roles: ["Manager", "Inventory Staff"] },
    ],
  },
  {
    title: "Sales",
    icon: ArrowLeftRight,
    roles: ["Manager", "Cashier", "Accountant"],
    children: [
      { title: "Transactions", path: "/transactions", icon: ArrowLeftRight, roles: ["Manager", "Cashier"] },
      { title: "Recent Sales", path: "/recent-sales", icon: History, roles: ["Manager", "Cashier", "Accountant"] },
    ],
  },
  {
    title: "Finance",
    icon: BarChart3,
    roles: ["Manager", "Accountant"],
    children: [
      { title: "Expenses", path: "/expenses", icon: Receipt, roles: ["Manager", "Accountant"] },
      { title: "Reports", path: "/reports", icon: BarChart3, roles: ["Manager", "Accountant"] },
      { title: "Sales Reports", path: "/sales-reports", icon: DollarSign, roles: ["Manager", "Accountant"] },
    ],
  },
  {
    title: "Suppliers",
    icon: Truck,
    roles: ["Manager"],
    children: [
      { title: "Suppliers", path: "/suppliers", icon: Truck, roles: ["Manager"] },
    ],
  },
  {
    title: "Admin",
    icon: Users,
    roles: ["System Admin"],
    children: [
      { title: "User Management", path: "/admin", icon: Users, roles: ["System Admin"] },
      { title: "Logs", path: "/logs", icon: ScrollText, roles: ["System Admin"] },
      { title: "Database Settings", path: "/database-settings", icon: Database, roles: ["System Admin"] },
    ],
  },
];

const topStandaloneItems: NavItem[] = [
  { title: "Dashboard", path: "/", icon: LayoutDashboard, roles: null },
];

const bottomStandaloneItems: NavItem[] = [
  { title: "Settings", path: "/settings", icon: Settings, roles: null },
];

function getDefaultOpenGroups(pathname: string): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  navGroups.forEach((g, i) => {
    const key = g.title;
    const hasActiveChild = g.children.some((c) => pathname === c.path || pathname.startsWith(c.path + "/"));
    state[key] = hasActiveChild;
  });
  return state;
}

export default function AppSidebar() {
  const { collapsed, toggle } = useSidebarState();
  const { user, logout } = useAuth();
  const location = useLocation();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    getDefaultOpenGroups(location.pathname)
  );

  useEffect(() => {
    if (user?.role === "Inventory Staff") {
      api.inventory.getLowStock().then((items) => setLowStockCount(items.length)).catch(() => {});
    }
  }, [user?.role]);

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      navGroups.forEach((g) => {
        const hasActive = g.children.some(
          (c) => location.pathname === c.path || location.pathname.startsWith(c.path + "/")
        );
        if (hasActive && !next[g.title]) {
          next[g.title] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [location.pathname]);

  const filterByRole = <T extends { roles: string[] | null }>(item: T) =>
    !item.roles || (user && item.roles.includes(user.role));

  const filteredTopStandalone = topStandaloneItems.filter(filterByRole);
  const filteredBottomStandalone = bottomStandaloneItems.filter(filterByRole);
  const filteredGroups = navGroups
    .filter((g) => filterByRole(g))
    .map((g) => ({
      ...g,
      children: g.children.filter(filterByRole),
    }))
    .filter((g) => g.children.length > 0);

  const renderNavLink = (
    item: NavChild | NavItem,
    indent = false
  ) => {
    const isActive = location.pathname === item.path;
    const link = (
      <NavLink
        key={item.path}
        to={item.path}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
          indent && "pl-9",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
        )}
      >
        <div className="relative shrink-0">
          <item.icon className="h-5 w-5" />
          {item.path === "/inventory" && user?.role === "Inventory Staff" && lowStockCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-destructive px-0.5 text-[9px] font-bold text-destructive-foreground">
              {lowStockCount > 99 ? "99+" : lowStockCount}
            </span>
          )}
        </div>
        {!collapsed && (
          <span className="flex items-center gap-2 truncate">
            {item.title}
            {item.path === "/inventory" && user?.role === "Inventory Staff" && lowStockCount > 0 && (
              <Badge variant="destructive" className="h-5 px-1.5 text-[10px] shrink-0">
                {lowStockCount}
              </Badge>
            )}
          </span>
        )}
      </NavLink>
    );
    if (collapsed) {
      return (
        <Tooltip key={item.path}>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right">{item.title}</TooltipContent>
        </Tooltip>
      );
    }
    return link;
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 flex h-screen flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300",
        collapsed ? "w-[68px]" : "w-60"
      )}
    >
      <div className="flex h-16 items-center gap-3 px-4 border-b border-sidebar-border">
        <div
          className={cn(
            "shrink-0 rounded-lg bg-white/20 p-1.5 flex items-center justify-center",
            collapsed ? "p-1" : ""
          )}
        >
          <img
            src="/logo.png"
            alt="Sami General Trading"
            className={cn("object-contain", collapsed ? "h-8 w-8" : "h-10 w-10")}
          />
        </div>
        {!collapsed && (
          <span className="text-base font-bold text-sidebar-accent-foreground truncate">
            Sami General Trading
          </span>
        )}
      </div>

      <nav className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {/* Top standalone items */}
          {filteredTopStandalone.map((item) => renderNavLink(item))}

          {/* Collapsible groups */}
          {collapsed ? (
            filteredGroups.flatMap((g) =>
              g.children.map((child) => renderNavLink(child))
            )
          ) : (
            filteredGroups.map((group) => (
              <Collapsible
                key={group.title}
                open={openGroups[group.title] ?? false}
                onOpenChange={(open) => setOpenGroups((p) => ({ ...p, [group.title]: open }))}
              >
                <CollapsibleTrigger
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                  )}
                >
                  <group.icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1 truncate text-left">{group.title}</span>
                  <ChevronDown
                    className={cn("h-4 w-4 shrink-0 transition-transform", openGroups[group.title] && "rotate-180")}
                  />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="space-y-0.5 mt-0.5">
                    {group.children.map((child) => renderNavLink(child, true))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))
          )}
        </div>

        {/* Settings - always at bottom */}
        {filteredBottomStandalone.length > 0 && (
          <div className="shrink-0 border-t border-sidebar-border px-3 py-2">
            {filteredBottomStandalone.map((item) => renderNavLink(item))}
          </div>
        )}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border space-y-1 px-3 py-4">
        <button
          onClick={logout}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
            "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Log out</span>}
        </button>
        <button
          onClick={toggle}
          className="flex w-full items-center justify-center rounded-lg p-2 text-sidebar-muted hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground transition-colors"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
      </div>
    </aside>
  );
}
