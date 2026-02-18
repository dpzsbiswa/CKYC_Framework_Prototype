import apiClient from './client';
import { 
  User, 
  Application, 
  Document, 
  ReportingEntity, 
  KYCVerification, 
  AuditLog,
  ReportSummary,
  NIDRecord,
  ValidationResult
} from '@/types';

// Auth endpoints
export const authApi = {
  register: (data: { email: string; password: string }) =>
    apiClient.post<{ message: string }>('/auth/register', data),
  
  verifyOtp: (data: { email: string; otp: string; password: string; fullName?: string }) =>
    apiClient.post<{ message: string }>('/auth/verify-otp', {
      email: data.email,
      code: data.otp, // Backend expects 'code' not 'otp'
      password: data.password,
      fullName: data.fullName,
    }),
  
  login: (data: { email: string; password: string }) =>
    apiClient.post<{ token: string; user: User }>('/auth/login', data),
  
  logout: () => apiClient.post('/auth/logout'),
};

// Application endpoints
export const applicationApi = {
  create: (data: any) =>
    apiClient.post<Application>('/applications', data),
  
  getById: (id: string) =>
    apiClient.get<any>(`/applications/${id}`),
  
  update: (id: string, data: any) =>
    apiClient.put<Application>(`/applications/${id}`, data),
  
  updateKyc: (id: string, data: { formData: any }) =>
    apiClient.put<Application>(`/applications/${id}/update-kyc`, data),
  
  delete: (id: string) =>
    apiClient.delete(`/applications/${id}`),
  
  submit: (id: string) =>
    apiClient.post<Application>(`/applications/${id}/submit`),
  
  getMyApplications: () =>
    apiClient.get<Application[]>('/applications/me'),
  
  getAuditLogs: (id: string) =>
    apiClient.get<AuditLog[]>(`/applications/${id}/audit-logs`),
  
  fixKinStatus: () =>
    apiClient.post<any>('/applications/fix-kin-status'),
};

// Document endpoints
export const documentApi = {
  upload: (applicationId: string, file: File, type: 'NID' | 'SECONDARY') => {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('type', type);
    formData.append('applicationId', applicationId);
    return apiClient.post<Document>('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  
  validate: (file: File, documentNumber: string, documentType: 'NID' | 'SECONDARY' = 'NID') => {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('documentNumber', documentNumber);
    formData.append('documentType', documentType);
    return apiClient.post<{
      isValid: boolean;
      extractedDocumentNumber: string | null;
      enteredDocumentNumber: string;
      confidence: number;
      error: string | null;
      mismatches: string[];
      extractedFields: {
        name: string | null;
        dob: string | null;
        address: string | null;
      };
    }>('/documents/validate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  
  getById: (id: string) =>
    apiClient.get<Document>(`/documents/${id}`),
  
  getByApplication: (applicationId: string) =>
    apiClient.get<Document[]>(`/documents?applicationId=${applicationId}`),
};

// Reporting Entity endpoints
export const reApi = {
  getApplications: () =>
    apiClient.get<Application[]>('/re/applications'),
  
  getApplicationById: (id: string) =>
    apiClient.get<Application>(`/re/applications/${id}`),
  
  verify: (id: string, data: { otp: string }) =>
    apiClient.post<Application>(`/re/applications/${id}/verify`, data),
  
  forward: (id: string) =>
    apiClient.post<Application>(`/re/applications/${id}/forward`),
  
  sendOtp: (id: string) =>
    apiClient.post<{ message: string }>(`/re/applications/${id}/send-otp`),
  
  validateWithNid: (data: { nid: string; name: string; dob: string; email: string; contactNumber: string; applicationId?: string }) =>
    apiClient.post<ValidationResult>('/nid/validate', data),
  
  getActivityLogs: () =>
    apiClient.get<Array<{
      id: string;
      action: string;
      actionCode: string;
      entityType: string;
      entityId: string | null;
      timestamp: string;
      metadata: any;
    }>>('/re/activity-logs'),
  
  markEmailVerified: (id: string) =>
    apiClient.post<{ message: string; emailVerified: boolean }>(`/re/applications/${id}/mark-email-verified`),
  
  markNidVerified: (id: string) =>
    apiClient.post<{ message: string; nidRecordVerified: boolean }>(`/re/applications/${id}/mark-nid-verified`),
  
  updateApplication: (id: string, data: { formData: any }) =>
    apiClient.put<Application>(`/re/applications/${id}`, data),
  
  rejectApplication: (id: string, reason: string) =>
    apiClient.post<Application>(`/re/applications/${id}/reject`, { reason }),
};

// Registry endpoints
export const registryApi = {
  getPendingApplications: () =>
    apiClient.get<Application[]>('/registry/pending'),
  
  getAllApplications: (status?: string) => {
    const params = status ? `?status=${status}` : '';
    return apiClient.get<Application[]>(`/registry/applications${params}`);
  },
  
  getApplicationById: (id: string) =>
    apiClient.get<Application>(`/registry/applications/${id}`),
  
  approve: (appId: string) =>
    apiClient.post<{ kin: string; message: string }>(`/registry/${appId}/approve`),
  
  reject: (appId: string, reason: string) =>
    apiClient.post<Application>(`/registry/${appId}/reject`, { reason }),
  
  resendKin: (appId: string) =>
    apiClient.post<{ kin: string; message: string }>(`/registry/applications/${appId}/resend-kin`),
  
  getReportSummary: () =>
    apiClient.get<ReportSummary>('/registry/reports/summary'),
  
  getAIStatistics: () =>
    apiClient.get<import('@/types').AIStatistics>('/registry/reports/ai-stats'),
  
  exportCsv: () =>
    apiClient.get('/registry/reports/export.csv', { responseType: 'blob' }),
  
  sendReportEmail: () =>
    apiClient.post<{ success: boolean; message: string }>('/registry/reports/send-email'),
  
  lookupKin: (kin: string) =>
    apiClient.get<any>(`/registry/kin/${kin}`),
  
  getUserCounts: () =>
    apiClient.get<{ reportingEntities: number; bfi: number; customers?: number }>('/registry/users/counts'),
  
  getReportingEntities: () =>
    apiClient.get<Array<{ id: string; email: string; name: string; createdAt: string }>>('/registry/users/reporting-entities'),
  
  getBFIUsers: () =>
    apiClient.get<Array<{ id: string; email: string; name: string; createdAt: string }>>('/registry/users/bfi'),
  
  getCustomers: () =>
    apiClient.get<Array<{ id: string; email: string; name: string; createdAt: string; isActive?: boolean }>>('/registry/users/customers'),
  
  createAccount: (data: { email: string; password: string; name: string; role: 'REPORTING_ENTITY' | 'BFI' }) =>
    apiClient.post<{ id: string; email: string; name: string; role: string }>('/registry/users/create', data),
  
  updateAccount: (id: string, data: { isActive?: boolean; name?: string }) =>
    apiClient.put<{ id: string; email: string; name: string; role: string }>(`/registry/users/${id}`, data),
  
  deleteAccount: (id: string) =>
    apiClient.delete<{ message: string }>(`/registry/users/${id}`),
  
  blockAccount: (id: string, remarks: string) =>
    apiClient.post<{ id: string; email: string; isBlocked: boolean; blockRemarks: string; message: string }>(`/registry/users/${id}/block`, { remarks }),
  
  unblockAccount: (id: string, remarks: string) =>
    apiClient.post<{ id: string; email: string; isBlocked: boolean; message: string }>(`/registry/users/${id}/unblock`, { remarks }),
  
  getActivityLogs: () =>
    apiClient.get<Array<{ id: string; action: string; actionCode: string; entityType: string; entityId: string | null; timestamp: string; metadata: any }>>('/registry/activity-logs'),
};

// BFI endpoints
export const bfiApi = {
  verifyKin: (kin: string) =>
    apiClient.post<KYCVerification>('/bfi/verify-kin', { kin }),
  
  sendSaveKycOtp: (data: { kin: string }) =>
    apiClient.post<{ message: string }>('/bfi/save-kyc/send-otp', data),
  
  saveKycDetails: (data: { kin: string; kycData: any; otp: string }) =>
    apiClient.post<{ message: string }>('/bfi/save-kyc', data),
  
  getSavedKyc: () =>
    apiClient.get<any[]>('/bfi/saved-kyc'),
  
  getLogs: () =>
    apiClient.get<Array<{
      id: string;
      action: string;
      actionCode: string;
      entityType: string;
      entityId: string | null;
      timestamp: string;
      metadata: any;
    }>>('/bfi/logs'),
};

// KIN endpoints
export const kinApi = {
  redeem: (token: string) =>
    apiClient.get<{ kin: string; message: string }>(`/kin/redeem?token=${token}`),
};

// NID endpoints
export const nidApi = {
  addRecord: (data: NIDRecord) =>
    apiClient.post<{ message: string }>('/nid/records', data),
  
  getAllRecords: () =>
    apiClient.get<any[]>('/nid/records'),
  
  updateRecord: (id: string, data: { name: string; dob: string; email: string; contactNumber: string }) =>
    apiClient.put<{ message: string }>(`/nid/records/${id}`, data),
  
  deleteRecord: (id: string) =>
    apiClient.delete<{ message: string }>(`/nid/records/${id}`),
  
  validate: (data: { nid: string; name: string; dob: string; email: string; contactNumber: string }) =>
    apiClient.post<ValidationResult>('/nid/validate', data),
  
  getActivityLogs: () =>
    apiClient.get<NIDActivityLog[]>('/nid/activity-logs'),
  
  getUserActivityLogs: () =>
    apiClient.get<any[]>('/nid/user-activity-logs'),
};

// Notifications endpoints
export const notificationApi = {
  getNotifications: () =>
    apiClient.get<Array<{
      id: string;
      userId: string;
      applicationId: string | null;
      type: string;
      title: string;
      message: string;
      isRead: boolean;
      createdAt: string;
    }>>('/notifications'),
  
  getUnreadCount: () =>
    apiClient.get<{ count: number }>('/notifications/unread-count'),
  
  markAsRead: (id: string) =>
    apiClient.put(`/notifications/${id}/read`),
  
  markAllAsRead: () =>
    apiClient.put('/notifications/read-all'),
};

// Reporting entities list
export const getReportingEntities = () =>
  apiClient.get<ReportingEntity[]>('/reporting-entities');
