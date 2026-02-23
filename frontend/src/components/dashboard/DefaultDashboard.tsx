import { useAuth } from "@/contexts/AuthContext";
import { WelcomeCard } from "./WelcomeCard";

export function DefaultDashboard() {
  const { user } = useAuth();

  return (
    <WelcomeCard
      firstName={user?.firstName}
      subtitle="Your dashboard is ready. Select a role to see role-specific content."
    />
  );
}
