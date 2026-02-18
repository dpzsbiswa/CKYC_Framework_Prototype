import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { ProtectedRoute } from '@/auth/ProtectedRoute';

// Landing and Customer pages
import Landing from './pages/common/Landing';
import CustomerLogin from './pages/customer/CustomerLogin';
import CustomerRegister from './pages/customer/Register';
import OTPVerify from './pages/customer/OTPVerify';
import CustomerDashboard from './pages/customer/Dashboard';
import ApplicationFormComprehensive from './pages/customer/ApplicationFormComprehensive';
import UploadDocuments from './pages/customer/UploadDocuments';
import StatusTracker from './pages/customer/StatusTracker';
import UpdateKYC from './pages/customer/UpdateKYC';
import KinView from './pages/customer/KinView';
import DocumentGuide from './pages/customer/DocumentGuide';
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
              {/* Landing page */}
              <Route path="/" element={<Landing />} />
              
              {/* Customer routes */}
              <Route path="/ckyc/customer" element={<CustomerLogin />} />
              <Route path="/customer/register" element={<CustomerRegister />} />
              <Route path="/customer/verify-otp" element={<OTPVerify />} />
              <Route path="/customer/dashboard" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerDashboard /></ProtectedRoute>} />
              <Route path="/customer/application/new" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ApplicationFormComprehensive /></ProtectedRoute>} />
              <Route path="/customer/application/:id/edit" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><ApplicationFormComprehensive /></ProtectedRoute>} />
              <Route path="/customer/application/:id/upload" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><UploadDocuments /></ProtectedRoute>} />
              <Route path="/customer/status" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><StatusTracker /></ProtectedRoute>} />
              <Route path="/customer/update-kyc" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><UpdateKYC /></ProtectedRoute>} />
              <Route path="/customer/documents-guide" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><DocumentGuide /></ProtectedRoute>} />
              <Route path="/customer/kin" element={<KinView />} />
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
