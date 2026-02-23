import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Moon, Sun, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/services/api";
import { ProfileImageInput } from "@/components/settings/ProfileImageInput";

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { user, refreshUser } = useAuth();
  const [phone, setPhone] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setPhone(user.phone || "");
      setProfileImageUrl(user.profileImageUrl || "");
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.auth.updateProfile({
        phone: phone.trim() || undefined,
        profileImageUrl: profileImageUrl === "" ? "" : profileImageUrl || undefined,
      });
      await refreshUser();
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const profileChanged =
    (user?.phone || "") !== phone || (user?.profileImageUrl || "") !== profileImageUrl;

  return (
    <DashboardLayout title="Settings">
      <div className="max-w-2xl space-y-8">
        {/* Theme */}
        <section className="rounded-xl bg-card border border-border p-6 stat-card-shadow animate-slide-up">
          <h2 className="text-lg font-semibold mb-4">Appearance</h2>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === "light" ? <Sun className="h-5 w-5 text-accent" /> : <Moon className="h-5 w-5 text-primary" />}
              <div>
                <p className="font-medium">Theme</p>
                <p className="text-sm text-muted-foreground">{theme === "light" ? "Light mode" : "Dark mode"}</p>
              </div>
            </div>
            <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
          </div>
        </section>

        {/* Profile */}
        <section className="rounded-xl bg-card border border-border p-6 stat-card-shadow animate-slide-up" style={{ animationDelay: "80ms", animationFillMode: "both" }}>
          <h2 className="text-lg font-semibold mb-4">Profile</h2>
          <div className="grid gap-6">
            <ProfileImageInput
              value={profileImageUrl}
              onChange={setProfileImageUrl}
              disabled={saving}
            />
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>First Name</Label>
                  <Input value={user?.firstName ?? ""} disabled className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Last Name</Label>
                  <Input value={user?.lastName ?? ""} disabled className="bg-muted" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={user?.email ?? ""} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  type="tel"
                  placeholder="+251 9XX XXX XXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={saving}
                />
              </div>
              <Button
                variant="accent"
                className="w-fit gap-2"
                onClick={handleSaveProfile}
                disabled={saving || !profileChanged}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
