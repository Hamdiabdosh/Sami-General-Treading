import { useCallback, useEffect, useState } from "react";
import { Bell, AlertTriangle, PackageX, RotateCcw, Check, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { api, type Notification } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const POLL_INTERVAL_MS = 60_000; // 60 seconds

const NOTIFICATION_ROLES = ["Manager", "Inventory Staff"];

function formatTimeAgo(dateStr: string): string {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
  } catch {
    return "";
  }
}

export default function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const canSeeNotifications = user && NOTIFICATION_ROLES.includes(user.role);

  const fetchNotifications = useCallback(async () => {
    if (!canSeeNotifications) return;
    try {
      setLoading(true);
      const data = await api.notifications.list();
      setNotifications(data);
    } catch (err) {
      console.warn("Notifications fetch failed:", err);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [canSeeNotifications]);

  useEffect(() => {
    if (!canSeeNotifications) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, POLL_INTERVAL_MS);
    const onSaleCompleted = () => fetchNotifications();
    const onReturnRequested = () => fetchNotifications();
    window.addEventListener("sale:completed", onSaleCompleted);
    window.addEventListener("return:requested", onReturnRequested);
    return () => {
      clearInterval(interval);
      window.removeEventListener("sale:completed", onSaleCompleted);
      window.removeEventListener("return:requested", onReturnRequested);
    };
  }, [canSeeNotifications, fetchNotifications]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) fetchNotifications();
  };

  const handleMarkRead = async (id: number) => {
    try {
      await api.notifications.markRead(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // ignore
    }
  };

  const handleApproveReturn = async (n: Notification) => {
    if (n.type !== "return_request" || !n.saleId) return;
    try {
      await api.sales.approveReturn(n.saleId);
      await handleMarkRead(n.id);
    } catch (err) {
      console.error("Approve return failed:", err);
    }
  };

  const handleRejectReturn = async (n: Notification) => {
    if (n.type !== "return_request" || !n.saleId) return;
    try {
      await api.sales.rejectReturn(n.saleId);
      await handleMarkRead(n.id);
    } catch (err) {
      console.error("Reject return failed:", err);
    }
  };

  if (!canSeeNotifications) return null;

  const unreadCount = notifications.length;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-medium text-accent-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">Notifications</h3>
          <p className="text-xs text-muted-foreground">
            Stock alerts for your branch
          </p>
        </div>
        <ScrollArea className="h-[280px]">
          {loading && notifications.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              Loading...
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Bell className="h-8 w-8 opacity-50" />
              <span>No new notifications</span>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded-full p-1.5",
                      n.type === "out_of_stock"
                        ? "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400"
                        : "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
                    )}
                  >
                    {n.type === "out_of_stock" ? (
                      <PackageX className="h-4 w-4" />
                    ) : n.type === "return_request" ? (
                      <RotateCcw className="h-4 w-4" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{n.message}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatTimeAgo(n.createdAt)}
                    </p>
                    {n.type === "return_request" && n.saleId && user?.role === "Manager" && (
                      <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant="default"
                          className="h-7 text-xs"
                          onClick={() => handleApproveReturn(n)}
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleRejectReturn(n)}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                  {n.type !== "return_request" && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="shrink-0 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
