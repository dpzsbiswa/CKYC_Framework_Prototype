import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApplicationStatus } from '@/types';
import { APPLICATION_STATUS_ORDER, APPLICATION_STATUS_LABELS } from '@/utils/constants';

interface TimelineProps {
  currentStatus: ApplicationStatus;
  className?: string;
}

export function Timeline({ currentStatus, className }: TimelineProps) {
  const currentIndex = APPLICATION_STATUS_ORDER.indexOf(currentStatus);
  const isRejectedByRegistry = currentStatus === 'REJECTED';
  const isRejectedByRe = currentStatus === 'REJECTED_BY_RE';
  // KIN_ISSUED is the final status, so treat it as completed (green) rather than current (blue)
  const isKinIssued = currentStatus === 'KIN_ISSUED';

  return (
    <div className={cn('space-y-0', className)}>
      {APPLICATION_STATUS_ORDER.map((status, index) => {
        // If status is KIN_ISSUED, treat it as completed (green)
        const isCompleted = index < currentIndex || (isKinIssued && index === currentIndex);
        const isCurrent = index === currentIndex && !isKinIssued;
        const isPending = index > currentIndex;

        if (status === 'APPROVED' && isRejectedByRegistry) {
          return (
            <div key={status} className="timeline-item">
              <div className={cn('timeline-dot border-destructive bg-destructive text-destructive-foreground')}>
                <span className="text-xs font-bold">✕</span>
              </div>
              <div className="ml-2">
                <p className="font-medium text-destructive">Rejected</p>
                <p className="text-sm text-muted-foreground">Rejected by CKYC Registry</p>
              </div>
            </div>
          );
        }

        if (status === 'RE_VERIFIED' && isRejectedByRe) {
          return (
            <div key={status} className="timeline-item">
              <div className={cn('timeline-dot border-destructive bg-destructive text-destructive-foreground')}>
                <span className="text-xs font-bold">✕</span>
              </div>
              <div className="ml-2">
                <p className="font-medium text-destructive">Rejected</p>
                <p className="text-sm text-muted-foreground">Rejected by Reporting Entity</p>
              </div>
            </div>
          );
        }

        return (
          <div key={status} className="timeline-item">
            <div className={cn(
              'timeline-dot',
              isCompleted && 'timeline-dot-completed',
              isCurrent && 'timeline-dot-current',
              isPending && 'timeline-dot-pending'
            )}>
              {isCompleted && <Check className="h-3 w-3" />}
              {isCurrent && <div className="w-2 h-2 rounded-full bg-current" />}
            </div>
            <div className="ml-2">
              <p className={cn(
                'font-medium',
                isCompleted && 'text-success',
                isCurrent && 'text-primary',
                isPending && 'text-muted-foreground'
              )}>
                {APPLICATION_STATUS_LABELS[status]}
              </p>
              {isCurrent && (
                <p className="text-sm text-muted-foreground">Current status</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
