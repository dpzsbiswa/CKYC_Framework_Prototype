export type UserRole = 'CUSTOMER' | 'REPORTING_ENTITY' | 'REGISTRY_ADMIN' | 'BFI' | 'NID_ADMIN';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name?: string;
  organizationName?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export type ApplicationStatus = 
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPOINTMENT_BOOKED'
  | 'RE_VERIFIED'
  | 'SENT_TO_REGISTRY'
  | 'APPROVED'
  | 'REJECTED'
  | 'REJECTED_BY_RE'
  | 'KIN_ISSUED';

export interface Application {
  id: string;
  customerId: string;
  customerEmail: string;
  fullName: string;
  dateOfBirth: string;
  phone: string;
  address: string;
  nidMasked: string;
  reportingEntityId: string;
  reportingEntityName: string;
  appointmentDate?: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  riskFlags?: string[];
  verificationStatus?: {
    emailVerified: boolean;
    emailVerifiedAt: string | null;
    nidRecordVerified: boolean;
    nidRecordVerifiedAt: string | null;
  };
}

export interface Document {
  id: string;
  applicationId: string;
  type: 'NID' | 'SECONDARY';
  filename: string;
  uploadedAt: string;
  ocrStatus: 'PENDING' | 'COMPLETED' | 'FAILED';
  ocrResults?: OCRResult;
}

export interface OCRResult {
  extractedName?: string;
  extractedDob?: string;
  extractedNidMasked?: string;
  confidence: number;
  mismatches: string[];
}

export interface ReportingEntity {
  id: string;
  name: string;
  address: string;
}

export interface KYCVerification {
  kin: string;
  name: string;
  dateOfBirth: string;
  address: string;
  nidMasked: string;
  verifiedAt: string;
  isValid: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  timestamp: string;
  actorEmail: string;
  details?: string;
  metadata?: any;
}

export interface ReportSummary {
  totals: {
    applications: number;
    pending: number;
    approved: number;
    rejected: number;
    kinIssued: number;
    bfiLookups: number;
    customers: number;
    reportingEntities: number;
    bfi: number;
  };
  statusBreakdown: Record<string, number>;
  pendingAging: {
    '0-3 days': number;
    '4-7 days': number;
    '8-14 days': number;
    '15+ days': number;
  };
  topReportingEntities: Array<{
    reportingEntityId: string;
    reportingEntityName: string;
    applicationCount: number;
  }>;
  dailyTrends: Array<{
    date: string;
    applications: number;
    approved: number;
  }>;
  weeklyTrends: Array<{
    week: string;
    startDate: string;
    applications: number;
    approved: number;
  }>;
  approvalRate: number;
  todayStats: {
    applications: number;
    approved: number;
    pending: number;
  };
  last7DaysStats: {
    applications: number;
    approved: number;
  };
}

export interface AIStatistics {
  overview: {
    totalDocuments: number; // Total OCR operations (validations + uploads)
    totalProcessed: number;
    processingRate: number;
    avgConfidence: number;
    highConfidenceCount: number;
    highConfidenceRate: number;
    lowConfidenceCount: number;
    lowConfidenceRate: number;
    extractionSuccessCount: number;
    extractionSuccessRate: number;
    validationCount?: number; // Number of validation OCR events
    uploadCount?: number; // Number of upload OCR events
  };
  confidenceDistribution: {
    '0-50%': number;
    '50-70%': number;
    '70-85%': number;
    '85-95%': number;
    '95-100%': number;
  };
  documentTypeBreakdown: {
    NID: { total: number; processed: number; avgConfidence: number };
    SECONDARY: { total: number; processed: number; avgConfidence: number };
  };
  dailyTrends: Array<{
    date: string;
    processed: number;
    total: number;
    avgConfidence: number;
  }>;
  recentStats: {
    total: number;
    processed: number;
    avgConfidence: number;
  };
}

export interface NIDRecord {
  nid: string;
  name: string;
  dob: string;
  email: string;
  contactNumber: string;
}

export interface ValidationResult {
  match: boolean;
  mismatches: string[];
  nidMasked?: string;
}

export interface NIDActivityLog {
  id: string;
  timestamp: string;
  reportingEntity: {
    name: string;
    email: string;
    role: string;
  };
  nidDetails: {
    nidMasked: string;
  };
  storedDetails: {
    name: string;
    dob: string;
    email: string;
    contactNumber: string;
  };
  validatedDetails: {
    name: string;
    dob: string;
    email: string;
    contactNumber: string;
  };
  validationResult: {
    validated: boolean;
    mismatches: string[];
  };
}

export interface NIDUserActivityLog {
  id: string;
  timestamp: string;
  action: string;
  actionCode: string;
  user: {
    name: string;
    email: string;
    role: string;
  };
  nidDetails: {
    nidMasked: string;
  };
  entityId: string | null;
}
