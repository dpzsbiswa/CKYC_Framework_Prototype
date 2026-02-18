import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { ProtectedRoute } from '@/auth/ProtectedRoute';

// NID pages
import NIDLogin from './pages/nid/NIDLogin';
import NIDAddRecord from './pages/nid/NIDAddRecord';
import NIDRecords from './pages/nid/NIDRecords';
import NIDActivityLogs from './pages/nid/NIDActivityLogs';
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
              <Route path="/" element={<Navigate to="/nid/admin" replace />} />
              <Route path="/nid/admin" element={<NIDLogin />} />
              <Route path="/nid/records" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDRecords /></ProtectedRoute>} />
              <Route path="/nid/add" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDAddRecord /></ProtectedRoute>} />
              <Route path="/nid/activity-logs" element={<ProtectedRoute allowedRoles={['NID_ADMIN']}><NIDActivityLogs /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
