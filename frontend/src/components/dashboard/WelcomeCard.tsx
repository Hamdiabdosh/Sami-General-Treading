import { BarChart3 } from "lucide-react";

interface WelcomeCardProps {
  firstName?: string | null;
  subtitle?: string;
}

export function WelcomeCard({ firstName, subtitle }: WelcomeCardProps) {
  return (
    <div className="rounded-xl bg-card border border-accent/20 p-8 stat-card-shadow animate-slide-up text-center">
      <div className="max-w-md mx-auto">
        <div className="h-16 w-16 rounded-2xl bg-accent/20 flex items-center justify-center mx-auto mb-4">
          <BarChart3 className="h-8 w-8 text-accent" />
        </div>
        <h2 className="text-lg font-semibold mb-2">Welcome, {firstName || "User"}</h2>
        {subtitle && (
          <p className="text-muted-foreground text-sm">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
