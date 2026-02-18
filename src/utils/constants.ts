import { ApplicationStatus, UserRole } from '@/types';

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPOINTMENT_BOOKED: 'Appointment Booked',
  RE_VERIFIED: 'RE Verified',
  SENT_TO_REGISTRY: 'Sent to Registry',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  REJECTED_BY_RE: 'Rejected',
  KIN_ISSUED: 'KIN Issued'
};

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'APPOINTMENT_BOOKED',
  'RE_VERIFIED',
  'SENT_TO_REGISTRY',
  'APPROVED',
  'KIN_ISSUED'
];

export const ROLE_LABELS: Record<UserRole, string> = {
  CUSTOMER: 'Customer',
  REPORTING_ENTITY: 'Reporting Entity',
  REGISTRY_ADMIN: 'Registry Admin',
  BFI: 'BFI',
  NID_ADMIN: 'NID Admin'
};

export const ROLE_ROUTES: Record<UserRole, string> = {
  CUSTOMER: '/customer/dashboard',
  REPORTING_ENTITY: '/re/dashboard',
  REGISTRY_ADMIN: '/registry/dashboard',
  BFI: '/bfi/verify',
  NID_ADMIN: '/nid/records'
};

/**
 * Get the redirect path for a user role
 */
export function getRedirectPath(role: UserRole): string {
  return ROLE_ROUTES[role] || '/';
}

export const DEMO_ACCOUNTS = [
  { email: 'demo.customer@ckyc.local', role: 'Customer Portal' },
  { email: 're01.user@ckyc.local', role: 'Reporting Entity' },
  { email: 'registry.admin@ckyc.local', role: 'Registry Admin' },
  { email: 'nid.admin@ckyc.local', role: 'NID Admin' },
  { email: 'bfi.banka@ckyc.local', role: 'BFI (Bank A)' },
  { email: 'bfi.financeb@ckyc.local', role: 'BFI (Finance B)' }
];

export const PORTAL_INFO = {
  CUSTOMER: {
    title: 'Customer Portal',
    description: 'Register, submit KYC applications, and track your verification status',
    icon: 'User'
  },
  REPORTING_ENTITY: {
    title: 'Reporting Entity',
    description: 'Verify customer applications and forward to registry',
    icon: 'Building2'
  },
  REGISTRY_ADMIN: {
    title: 'Registry Admin',
    description: 'Review applications, issue KIN, and generate reports',
    icon: 'Shield'
  },
  BFI: {
    title: 'BFI Portal',
    description: 'Verify KIN and access customer KYC information',
    icon: 'Landmark'
  },
  NID_ADMIN: {
    title: 'NID Portal',
    description: 'Manage NID records and validate identity documents',
    icon: 'CreditCard'
  }
};
