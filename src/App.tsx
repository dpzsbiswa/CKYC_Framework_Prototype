import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/auth/AuthContext";
import { ProtectedRoute } from "@/auth/ProtectedRoute";

// Common pages
import Landing from "./pages/common/Landing";
import Login from "./pages/common/Login";
import NotFound from "./pages/NotFound";

// Login pages
import CustomerLogin from "./pages/customer/CustomerLogin";
import AdminLogin from "./pages/admin/AdminLogin";
import NIDLogin from "./pages/nid/NIDLogin";

// Customer pages
import CustomerRegister from "./pages/customer/Register";
import OTPVerify from "./pages/customer/OTPVerify";
import CustomerDashboard from "./pages/customer/Dashboard";
import ApplicationForm from "./pages/customer/ApplicationForm";
import UploadDocuments from "./pages/customer/UploadDocuments";
import StatusTracker from "./pages/customer/StatusTracker";
import KinView from "./pages/customer/KinView";

// RE pages
import REDashboard from "./pages/re/REDashboard";
import REVerify from "./pages/re/REVerify";
import REActivityLogs from "./pages/re/REActivityLogs";

// Registry pages
import RegistryQueue from "./pages/registry/RegistryQueue";
import RegistryReports from "./pages/registry/RegistryReports";
import RegistryDecision from "./pages/registry/RegistryDecision";
import ReportingEntitiesList from "./pages/registry/ReportingEntitiesList";
import BFIsList from "./pages/registry/BFIsList";
import AccountManagement from "./pages/registry/AccountManagement";
import RegistryActivityLogs from "./pages/registry/RegistryActivityLogs";

// BFI pages
import BFIVerify from "./pages/bfi/BFIVerify";
import BFIActivityLogs from "./pages/bfi/BFIActivityLogs";

// NID pages
import NIDAddRecord from "./pages/nid/NIDAddRecord";
import NIDRecords from "./pages/nid/NIDRecords";
import NIDActivityLogs from "./pages/nid/NIDActivityLogs";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Landing />} />
            
            {/* New login routes */}
            <Route path="/ckyc/customer" element={<CustomerLogin />} />
            <Route path="/ckyc/admin" element={<AdminLogin />} />
            <Route path="/nid/admin" element={<NIDLogin />} />
            
            {/* Legacy routes (kept for backward compatibility) */}
            <Route path="/login" element={<Login />} />
            <Route path="/login/customer" element={<Login />} />
            <Route path="/login/re" element={<Login />} />
            <Route path="/login/registry" element={<Login />} />
            <Route path="/login/bfi" element={<Login />} />
            <Route path="/login/nid" element={<Login />} />
            
            {/* Registration routes */}
            <Route path="/customer/register" element={<CustomerRegister />} />
            <Route path="/customer/verify-otp" element={<OTPVerify />} />

            {/* Customer routes */}
            <Route path="/customer/dashboard" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerDashboard /></ProtectedRoute>} />
            <Route path="/customer/application/new" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ApplicationForm /></ProtectedRoute>} />
            <Route path="/customer/application/:id/upload" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><UploadDocuments /></ProtectedRoute>} />
            <Route path="/customer/status" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><StatusTracker /></ProtectedRoute>} />
            <Route path="/customer/kin" element={<KinView />} />

            {/* RE routes */}
            <Route path="/re/dashboard" element={<ProtectedRoute allowedRoles={['REPORTING_ENTITY']}><REDashboard /></ProtectedRoute>} />
            <Route path="/re/applications/:id/verify" element={<ProtectedRoute allowedRoles={['REPORTING_ENTITY']}><REVerify /></ProtectedRoute>} />
            <Route path="/re/activity-logs" element={<ProtectedRoute allowedRoles={['REPORTING_ENTITY']}><REActivityLogs /></ProtectedRoute>} />

            {/* Registry routes */}
            <Route path="/registry/dashboard" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><RegistryQueue /></ProtectedRoute>} />
            <Route path="/registry/pending" element={<Navigate to="/registry/dashboard" replace />} />
            <Route path="/registry/applications/:id" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><RegistryDecision /></ProtectedRoute>} />
            <Route path="/registry/reporting-entities" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><ReportingEntitiesList /></ProtectedRoute>} />
            <Route path="/registry/bfi" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><BFIsList /></ProtectedRoute>} />
            <Route path="/registry/accounts" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><AccountManagement /></ProtectedRoute>} />
            <Route path="/registry/reports" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><RegistryReports /></ProtectedRoute>} />
            <Route path="/registry/activity-logs" element={<ProtectedRoute allowedRoles={['REGISTRY_ADMIN']}><RegistryActivityLogs /></ProtectedRoute>} />

            {/* BFI routes */}
            <Route path="/bfi/verify" element={<ProtectedRoute allowedRoles={['BFI']}><BFIVerify /></ProtectedRoute>} />
            <Route path="/bfi/activity-logs" element={<ProtectedRoute allowedRoles={['BFI']}><BFIActivityLogs /></ProtectedRoute>} />
            <Route path="/bfi/logs" element={<ProtectedRoute allowedRoles={['BFI']}><BFIActivityLogs /></ProtectedRoute>} />

            {/* NID routes */}
            <Route path="/nid/records" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDRecords /></ProtectedRoute>} />
            <Route path="/nid/add" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDAddRecord /></ProtectedRoute>} />
            <Route path="/nid/activity-logs" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDActivityLogs /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
