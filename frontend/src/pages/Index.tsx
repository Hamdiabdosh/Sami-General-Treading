import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { ManagerDashboard } from "@/components/dashboard/ManagerDashboard";
import { CashierDashboard } from "@/components/dashboard/CashierDashboard";
import { AccountantDashboard } from "@/components/dashboard/AccountantDashboard";
import { InventoryStaffDashboard } from "@/components/dashboard/InventoryStaffDashboard";
import { AdminDashboard } from "@/components/dashboard/AdminDashboard";
import { DefaultDashboard } from "@/components/dashboard/DefaultDashboard";

export default function Index() {
  const { user } = useAuth();

  const renderDashboard = () => {
    switch (user?.role) {
      case "Manager":
        return <ManagerDashboard />;
      case "Cashier":
        return <CashierDashboard />;
      case "Accountant":
        return <AccountantDashboard />;
      case "Inventory Staff":
        return <InventoryStaffDashboard />;
      case "System Admin":
        return <AdminDashboard />;
      default:
        return <DefaultDashboard />;
    }
  };

  return (
    <DashboardLayout title="Dashboard">
      {renderDashboard()}
    </DashboardLayout>
  );
}
