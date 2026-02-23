import DashboardLayout from "@/components/layout/DashboardLayout";
import { Database } from "lucide-react";

export default function DatabaseSettings() {
  return (
    <DashboardLayout title="Database Settings">
      <div className="rounded-xl bg-card border border-border p-12 stat-card-shadow animate-slide-up text-center">
        <div className="max-w-md mx-auto">
          <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
            <Database className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold mb-2">Database Configuration</h2>
          <p className="text-muted-foreground text-sm">
            Manage database connection, backups, and migrations. Configuration is handled via environment variables on the server.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
