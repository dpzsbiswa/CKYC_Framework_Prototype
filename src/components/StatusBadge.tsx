import { Badge } from '@/components/ui/badge';
import { ApplicationStatus } from '@/types';
import { APPLICATION_STATUS_LABELS } from '@/utils/constants';

interface StatusBadgeProps {
  status: ApplicationStatus;
  className?: string;
}

const statusVariantMap: Record<ApplicationStatus, 'draft' | 'pending' | 'verified' | 'approved' | 'rejected' | 'info'> = {
  DRAFT: 'draft',
  SUBMITTED: 'pending',
  APPOINTMENT_BOOKED: 'pending',
  RE_VERIFIED: 'verified',
  SENT_TO_REGISTRY: 'info',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  REJECTED_BY_RE: 'rejected',
  KIN_ISSUED: 'approved',
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant = statusVariantMap[status];
  const label = APPLICATION_STATUS_LABELS[status];

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}
