import BikeRiderSpinner from "@/components/loading/BikeRiderSpinner";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SidebarStateProvider } from "@/components/layout/SidebarState";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { BranchProvider } from "@/contexts/BranchContext";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Login from "./pages/Login";
import Index from "./pages/Index";
import Inventory from "./pages/Inventory";
import Transactions from "./pages/Transactions";
import Expenses from "./pages/Expenses";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import Suppliers from "./pages/Suppliers";
import InventoryHeatMap from "./pages/InventoryHeatMap";
import PurchaseOrders from "./pages/PurchaseOrders";
import SalesReports from "./pages/SalesReports";
import RecentSales from "./pages/RecentSales";
import Logs from "./pages/Logs";
import DatabaseSettings from "./pages/DatabaseSettings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <BranchProvider>
            <SidebarStateProvider>
              <Routes>
                <Route
                  path="/login"
                  element={
                    <LoginOrRedirect>
                      <Login />
                    </LoginOrRedirect>
                  }
                />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <Index />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Inventory Staff"]}>
                      <Inventory />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/transactions"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Cashier"]}>
                      <Transactions />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/recent-sales"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Cashier", "Accountant"]}>
                      <RecentSales />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/expenses"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Accountant"]}>
                      <Expenses />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Accountant"]}>
                      <Reports />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Settings />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/suppliers"
                  element={
                    <ProtectedRoute allowedRoles={["Manager"]}>
                      <Suppliers />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/sales-reports"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Accountant"]}>
                      <SalesReports />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/inventory/alerts"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Inventory Staff"]}>
                      <InventoryHeatMap />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/purchase-orders"
                  element={
                    <ProtectedRoute allowedRoles={["Manager", "Inventory Staff"]}>
                      <PurchaseOrders />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={["System Admin"]}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/logs"
                  element={
                    <ProtectedRoute allowedRoles={["System Admin"]}>
                      <Logs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/database-settings"
                  element={
                    <ProtectedRoute allowedRoles={["System Admin"]}>
                      <DatabaseSettings />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </SidebarStateProvider>
            </BranchProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

function LoginOrRedirect({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <BikeRiderSpinner size="large" showBackground />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    );
  }
  if (user) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default App;
