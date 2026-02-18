import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for adding auth token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor for handling auth errors and rate limiting
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    // Handle rate limiting (429)
    if (error.response?.status === 429) {
      // Get retry-after header (case-insensitive)
      const retryAfterHeader = error.response.headers['retry-after'] || 
                                error.response.headers['Retry-After'] ||
                                error.response.headers['RETRY-AFTER'];
      
      // Parse retry-after value (could be string or number)
      let retryAfterSeconds: number | null = null;
      if (retryAfterHeader) {
        const parsed = typeof retryAfterHeader === 'string' 
          ? parseInt(retryAfterHeader, 10) 
          : retryAfterHeader;
        retryAfterSeconds = isNaN(parsed) ? null : parsed;
      }
      
      const message = retryAfterSeconds !== null
        ? `Too many requests. Please try again after ${retryAfterSeconds} seconds.`
        : 'Too many requests. Please wait a moment and try again.';
      
      // Enhance error with user-friendly message
      error.message = message;
      console.warn('Rate limit exceeded:', message);
      
      // Automatically show toast notification for rate limit errors
      toast.error('Error', {
        description: message,
        duration: 10000, // Show for 10 seconds to give user time to read
      });
    }
    
    // Only redirect on 401 if it's NOT a login endpoint
    // Login endpoint 401s should be handled by the login function
    const isLoginEndpoint = error.config?.url?.includes('/auth/login');
    
    if (error.response?.status === 401 && !isLoginEndpoint) {
      // Only clear auth and redirect for authenticated endpoints, not login
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
