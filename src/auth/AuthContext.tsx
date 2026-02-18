import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole, AuthState } from '@/types';
import { authApi } from '@/api/endpoints';

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (email: string, password: string) => Promise<void>;
  verifyOtp: (email: string, otp: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Demo users for frontend simulation
// IMPORTANT: All emails must be lowercase to match backend
const DEMO_USERS: Record<string, User> = {
  'demo.customer@ckyc.local': { id: '1', email: 'demo.customer@ckyc.local', role: 'CUSTOMER', name: 'Demo Customer' },
  're01.user@ckyc.local': { id: '2', email: 're01.user@ckyc.local', role: 'REPORTING_ENTITY', name: 'RE 01', organizationName: 'RE 01' },
  'registry.admin@ckyc.local': { id: '3', email: 'registry.admin@ckyc.local', role: 'REGISTRY_ADMIN', name: 'Registry Admin' },
  'nid.admin@ckyc.local': { id: '4', email: 'nid.admin@ckyc.local', role: 'NID_ADMIN', name: 'NID Admin' },
  'bfi.banka@ckyc.local': { id: '5', email: 'bfi.banka@ckyc.local', role: 'BFI', name: 'Bank A User', organizationName: 'Bank A' },
  'bfi.financeb@ckyc.local': { id: '6', email: 'bfi.financeb@ckyc.local', role: 'BFI', name: 'Finance B User', organizationName: 'Finance B' },
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    // Check for stored auth on mount
    const token = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as User;
        setState({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
        });
      } catch {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        setState(prev => ({ ...prev, isLoading: false }));
      }
    } else {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState(prev => ({ ...prev, isLoading: true }));
    
    // Normalize email for lookup
    const normalizedEmail = email.toLowerCase().trim();
    
    // Check if this is a demo user first
    const demoUser = DEMO_USERS[normalizedEmail];
    const isDemoUser = !!demoUser;
    const isDemoPassword = password === 'demo123';
    
    // If it's a demo user with demo password, try API first, then fallback
    if (isDemoUser && isDemoPassword) {
      try {
        // Try real API first
        const response = await authApi.login({ email: normalizedEmail, password });
        const { token, user } = response.data;
        
        localStorage.setItem('auth_token', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        setState({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
        });
        return; // Success, exit early
      } catch (error: any) {
        // Check if account is blocked - don't use demo fallback for blocked accounts
        if (error?.response?.status === 403 && error?.response?.data?.error === 'Account is blocked') {
          setState(prev => ({ ...prev, isLoading: false }));
          // Throw the error with the message from backend
          const errorMessage = error?.response?.data?.message || error?.response?.data?.error || 'Account is blocked';
          throw new Error(errorMessage);
        }
        
        // API failed, use demo fallback for demo users (only if not blocked)
        console.log('API login failed, using demo fallback for:', normalizedEmail, error?.response?.data || error?.message);
        const token = `demo_token_${Date.now()}`;
        localStorage.setItem('auth_token', token);
        localStorage.setItem('user', JSON.stringify(demoUser));
        
        setState({
          user: demoUser,
          token,
          isAuthenticated: true,
          isLoading: false,
        });
        return; // Success with demo fallback
      }
    }
    
    // For non-demo users or wrong password, try API only
    // But also check if it's a demo user with wrong password
    if (isDemoUser && !isDemoPassword) {
      setState(prev => ({ ...prev, isLoading: false }));
      throw new Error('Invalid password. Use "demo123" for demo accounts.');
    }
    
    try {
      const response = await authApi.login({ email: normalizedEmail, password });
      const { token, user } = response.data;
      
      localStorage.setItem('auth_token', token);
      localStorage.setItem('user', JSON.stringify(user));
      
      setState({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error: any) {
      setState(prev => ({ ...prev, isLoading: false }));
      
      // Check if account is blocked - use the specific message from backend
      if (error?.response?.status === 403 && error?.response?.data?.error === 'Account is blocked') {
        const errorMessage = error?.response?.data?.message || error?.response?.data?.error || 'Account is blocked';
        console.error('Login blocked:', errorMessage, 'for email:', normalizedEmail);
        throw new Error(errorMessage);
      }
      
      // Provide helpful error message for other errors
      const errorMessage = error?.response?.data?.error || error?.response?.data?.message || error?.message || 'Invalid credentials';
      console.error('Login error:', errorMessage, 'for email:', normalizedEmail);
      throw new Error(errorMessage);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
    });
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    try {
      // Store password temporarily in sessionStorage for OTP verification
      sessionStorage.setItem('pending_registration_password', password);
      sessionStorage.setItem('pending_registration_email', email.toLowerCase().trim());
      await authApi.register({ email, password });
    } catch (error: any) {
      // Clear stored password on error
      sessionStorage.removeItem('pending_registration_password');
      sessionStorage.removeItem('pending_registration_email');
      throw error;
    }
  }, []);

  const verifyOtp = useCallback(async (email: string, otp: string) => {
    try {
      // Get password and fullName from sessionStorage
      const password = sessionStorage.getItem('pending_registration_password');
      const storedEmail = sessionStorage.getItem('pending_registration_email');
      const fullName = sessionStorage.getItem('pending_registration_fullName');
      
      if (!password || storedEmail !== email.toLowerCase().trim()) {
        throw new Error('Registration session expired. Please register again.');
      }

      // Normalize email
      const normalizedEmail = email.toLowerCase().trim();
      
      await authApi.verifyOtp({ email: normalizedEmail, otp, password, fullName: fullName || undefined });
      
      // Clear stored data after successful verification
      sessionStorage.removeItem('pending_registration_password');
      sessionStorage.removeItem('pending_registration_email');
      sessionStorage.removeItem('pending_registration_fullName');
    } catch (error: any) {
      // Clear stored data on error
      sessionStorage.removeItem('pending_registration_password');
      sessionStorage.removeItem('pending_registration_email');
      sessionStorage.removeItem('pending_registration_fullName');
      
      // For demo, accept any 6-digit OTP if API fails
      if (error?.response?.status >= 500 || !error?.response) {
        if (!/^\d{6}$/.test(otp)) {
          throw new Error('Invalid OTP format');
        }
        console.log('Demo: OTP verified for', email);
        return;
      }
      throw error;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, register, verifyOtp }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
