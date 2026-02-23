import { DollarSign, ShoppingCart, Package, Users, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

const iconMap = {
  "dollar": DollarSign,
  "shopping-cart": ShoppingCart,
  "package": Package,
  "users": Users,
};

interface StatCardProps {
  label: string;
  value: string;
  change: string;
  trend: "up" | "down";
  icon: string;
  index: number;
}

export default function StatCard({ label, value, change, trend, icon, index }: StatCardProps) {
  const Icon = iconMap[icon as keyof typeof iconMap] || DollarSign;
  const TrendIcon = trend === "up" ? TrendingUp : TrendingDown;

  return (
    <div
      className="rounded-xl bg-card border border-border p-5 stat-card-shadow hover-lift animate-slide-up"
      style={{ animationDelay: `${index * 80}ms`, animationFillMode: "both" }}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5">
        <TrendIcon className={cn("h-3.5 w-3.5", trend === "up" ? "text-success" : "text-destructive")} />
        <span className={cn("text-sm font-medium", trend === "up" ? "text-success" : "text-destructive")}>
          {change}
        </span>
        <span className="text-xs text-muted-foreground">vs last month</span>
      </div>
    </div>
  );
}
