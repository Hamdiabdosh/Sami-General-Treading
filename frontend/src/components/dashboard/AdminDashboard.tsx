import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api, type AuditLogEntry } from "@/services/api";
import { WelcomeCard } from "./WelcomeCard";
import { QuickLinksGrid, type QuickLink } from "./QuickLinksGrid";
import { Users, ScrollText, Database, Activity } from "lucide-react";

const ADMIN_LINKS: QuickLink[] = [
  { label: "User Management", path: "/admin", icon: Users },
  { label: "Logs", path: "/logs", icon: ScrollText },
  { label: "Database Settings", path: "/database-settings", icon: Database },
];

export function AdminDashboard() {
  const { user } = useAuth();
  const [userCount, setUserCount] = useState<number | null>(null);
  const [recentLogs, setRecentLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    api.admin.getUsers().then((users) => setUserCount(users.length)).catch(() => {});
  }, []);

  useEffect(() => {
    api.admin.getAuditLogs({ limit: 5 }).then(setRecentLogs).catch(() => {});
  }, []);

  return (
    <>
      <WelcomeCard firstName={user?.firstName} subtitle="System administration and user management." />

      {userCount !== null && (
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold flex items-center gap-2">
              <Users className="h-5 w-5 text-accent" />
              Users
            </h2>
            <p className="text-sm text-muted-foreground mt-1">Total registered users</p>
          </div>
          <div className="p-4">
            <p className="text-2xl font-bold">{userCount}</p>
          </div>
        </div>
      )}

      {recentLogs.length > 0 && (
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "40ms", animationFillMode: "both" }}>
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h2 className="font-semibold flex items-center gap-2">
              <Activity className="h-5 w-5 text-accent" />
              Recent Activity
            </h2>
            <Link to="/logs" className="text-sm text-accent hover:underline font-medium">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-5 py-2 text-left font-medium">Action</th>
                  <th className="px-5 py-2 text-left font-medium">User</th>
                  <th className="px-5 py-2 text-left font-medium">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.map((log) => (
                  <tr key={log.id} className="border-b border-border/50 last:border-0">
                    <td className="px-5 py-2 font-medium">{log.action}</td>
                    <td className="px-5 py-2">{log.username ?? "—"}</td>
                    <td className="px-5 py-2 text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <QuickLinksGrid links={ADMIN_LINKS} />
    </>
  );
}
