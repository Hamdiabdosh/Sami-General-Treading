import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

export interface QuickLink {
  label: string;
  path: string;
  icon: LucideIcon;
}

interface QuickLinksGridProps {
  links: QuickLink[];
}

export function QuickLinksGrid({ links }: QuickLinksGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
      {links.map(({ label, path, icon: Icon }) => (
        <Link
          key={path}
          to={path}
          className="rounded-xl bg-card border border-border p-5 stat-card-shadow animate-slide-up hover:border-accent/30 transition-colors"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="h-9 w-9 rounded-lg bg-accent/20 flex items-center justify-center">
              <Icon className="h-4 w-4 text-accent" />
            </div>
            <span className="text-sm text-muted-foreground">{label}</span>
          </div>
          <p className="text-sm text-accent font-medium mt-1">Go to {label}</p>
        </Link>
      ))}
    </div>
  );
}
