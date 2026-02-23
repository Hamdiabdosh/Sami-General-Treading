import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { ShieldCheck } from "lucide-react";

interface ManagerAuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (credentials: { managerUsername: string; managerPin: string }) => void | Promise<void>;
  title?: string;
  description?: string;
  buttonText?: string;
  isLoading?: boolean;
}

export function ManagerAuthDialog({
  open,
  onOpenChange,
  onConfirm,
  title = "Manager Authorization Required",
  description = "A Manager must authorize this action. Enter Manager username and PIN/Password.",
  buttonText = "Authorize",
  isLoading = false,
}: ManagerAuthDialogProps) {
  const [managerUsername, setManagerUsername] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const username = managerUsername.trim();
    const pin = managerPin.trim();
    if (!username || !pin) {
      setError("Username and PIN/Password are required.");
      return;
    }
    try {
      await onConfirm({ managerUsername: username, managerPin: pin });
      setManagerUsername("");
      setManagerPin("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed.");
    }
  };


  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setManagerUsername("");
      setManagerPin("");
      setError("");
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{description}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
          )}
          <div className="space-y-2">
            <Label htmlFor="manager-username">Manager Username</Label>
            <Input
              id="manager-username"
              value={managerUsername}
              onChange={(e) => setManagerUsername(e.target.value)}
              placeholder="Enter manager username"
              autoComplete="username"
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="manager-pin">PIN or Password</Label>
            <PasswordInput
              id="manager-pin"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value)}
              placeholder="Enter PIN or password"
              autoComplete="current-password"
              disabled={isLoading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={isLoading}>
              {isLoading ? "Verifying..." : buttonText}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
