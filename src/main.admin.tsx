import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { ProtectedRoute } from '@/auth/ProtectedRoute';

// Admin pages
import AdminLogin from './pages/admin/AdminLogin';
import REDashboard from './pages/re/REDashboard';
import REVerify from './pages/re/REVerify';
import REActivityLogs from './pages/re/REActivityLogs';
import RegistryQueue from './pages/registry/RegistryQueue';
import RegistryReports from './pages/registry/RegistryReports';
import RegistryDecision from './pages/registry/RegistryDecision';
import ReportingEntitiesList from './pages/registry/ReportingEntitiesList';
import BFIsList from './pages/registry/BFIsList';
import AccountManagement from './pages/registry/AccountManagement';
import BFIVerify from './pages/bfi/BFIVerify';
import BFIActivityLogs from './pages/bfi/BFIActivityLogs';
import RegistryActivityLogs from './pages/registry/RegistryActivityLogs';
import NotFound from './pages/NotFound';

import './index.css';

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Navigate to="/ckyc/admin" replace />} />
              <Route path="/ckyc/admin" element={<AdminLogin />} />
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
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
