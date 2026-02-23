import { ReactNode } from "react";
import AppSidebar from "./AppSidebar";
import AppHeader from "./AppHeader";
import { useSidebarState } from "./SidebarState";
import { cn } from "@/lib/utils";

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
}

export default function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const { collapsed } = useSidebarState();

  return (
    <div className="min-h-screen flex w-full">
      <AppSidebar />
      <div className={cn("flex-1 transition-all duration-300", collapsed ? "ml-[68px]" : "ml-60")}>
        <AppHeader title={title} />
        <main className="p-6 animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
