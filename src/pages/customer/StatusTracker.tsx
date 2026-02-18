import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Clock, RefreshCw } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Timeline } from '@/components/Timeline';
import { StatusBadge } from '@/components/StatusBadge';
import { MaskedText } from '@/components/MaskedText';
import { applicationApi } from '@/api/endpoints';
import { ApplicationStatus, AuditLog } from '@/types';
import { formatDateTime } from '@/utils/masking';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/auth/AuthContext';

// Dynamic nav items based on KIN status and whether user already started an application
const getNavItems = (hasKinIssued: boolean, hasStartedApplication: boolean) => [
  { label: 'Dashboard', href: '/customer/dashboard', icon: FileText },
  ...(hasKinIssued || hasStartedApplication ? [] : [{ label: 'New Application', href: '/customer/application/new', icon: Plus }]),
  { label: 'Status Tracker', href: '/customer/status', icon: Clock },
];

interface ApplicationData {
  id: string;
  status: ApplicationStatus;
  appointmentDate?: string;
  reportingEntityId?: string;
  reportingEntityName?: string;
  fullName?: string;
  createdAt: string;
  updatedAt: string;
  formData?: any;
  documentCount?: number;
}

export default function StatusTracker() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [application, setApplication] = useState<ApplicationData | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Persist hasKinIssued state - once true, it never goes back to false
  const [hasKinIssued, setHasKinIssued] = useState(false);
  const [hasStartedApplication, setHasStartedApplication] = useState(false);

  useEffect(() => {
    fetchApplicationData();
    
    // Auto-refresh every 60 seconds (increased from 30 to reduce rate limit issues)
    // Only refresh when tab is visible
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchApplicationData(true);
      }
    };
    
    const interval = setInterval(() => {
      // Only refresh if tab is visible
      if (document.visibilityState === 'visible') {
        fetchApplicationData(true);
      }
    }, 60000); // 60 seconds instead of 30

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const fetchApplicationData = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);

      // Get latest application
      const appsResponse = await applicationApi.getMyApplications();
      const applications = appsResponse.data || [];
      setHasStartedApplication(applications.length > 0);
      
      // Check if customer has any application with KIN_ISSUED status
      // Once KIN is issued, it should never be reset to false
      const hasKin = applications.some((app: any) => app.status === 'KIN_ISSUED');
      if (hasKin) {
        setHasKinIssued(true);
      }
      
      // Prefer showing a REJECTED_BY_RE application (so user can correct & resubmit),
      // otherwise show latest non-draft, otherwise fall back to latest.
      const rejectedByReApp = applications.find((app: any) => app.status === 'REJECTED_BY_RE');
      const rejectedByRegistryApp = applications.find((app: any) => app.status === 'REJECTED');
      const latestNonDraftApp = applications.find((app: any) => app.status !== 'DRAFT');
      const latestApp = rejectedByReApp || rejectedByRegistryApp || latestNonDraftApp || applications[0];
      
      if (latestApp) {
        setApplication(latestApp);

        // Fetch audit logs for this application
        try {
          const logsResponse = await applicationApi.getAuditLogs(latestApp.id);
          setLogs(logsResponse.data || []);
        } catch (error) {
          console.error('Failed to fetch audit logs:', error);
          setLogs([]);
        }
      } else {
        setApplication(null);
        setLogs([]);
      }
    } catch (error) {
      console.error('Failed to fetch application:', error);
      toast({
        title: 'Error',
        description: 'Failed to load application status',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // Get dynamic nav items
  const navItems = getNavItems(hasKinIssued, hasStartedApplication);

  if (isLoading) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading application status...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  if (!application) {
    return (
      <PortalLayout role="CUSTOMER" navItems={navItems}>
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
          <div>
            <h1 className="text-2xl font-bold">Application Status</h1>
            <p className="text-muted-foreground">Track the progress of your CKYC application</p>
          </div>
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground mb-4">No application found</p>
              <p className="text-sm text-muted-foreground">Submit an application to track its status</p>
            </CardContent>
          </Card>
        </div>
      </PortalLayout>
    );
  }

  const formData = application.formData || {};
  const reportingEntityName = application.reportingEntityName || 'Not selected';
  const isRejectedByRe = application.status === 'REJECTED_BY_RE';
  const isRejectedByRegistry = application.status === 'REJECTED';
  const rejectionReason =
    isRejectedByRe || isRejectedByRegistry
      ? ((logs.find(l => (l as any)?.metadata?.reason) as any)?.metadata?.reason || null)
      : null;

  return (
    <PortalLayout role="CUSTOMER" navItems={navItems}>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Application Status</h1>
            <p className="text-muted-foreground">Track the progress of your CKYC application</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchApplicationData()}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timeline */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Application Timeline</span>
                  <StatusBadge status={application.status} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Timeline currentStatus={application.status} />
              </CardContent>
            </Card>

            {(isRejectedByRe || isRejectedByRegistry) && (
              <Card className="mt-6 border-destructive/40">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Rejected</span>
                    <StatusBadge status={application.status} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {isRejectedByRe ? 'Your Reporting Entity rejected the application. Please correct the details and resubmit.' : 'Your application was rejected by CKYC Registry.'}
                  </p>
                  {rejectionReason && (
                    <div className="rounded-md border bg-muted/30 p-3">
                      <p className="text-sm font-medium">Reason</p>
                      <p className="text-sm text-muted-foreground">{rejectionReason}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {(isRejectedByRe || isRejectedByRegistry) ? (
                      <Button onClick={() => navigate(`/customer/application/${application.id}/edit`)}>
                        Make corrections &amp; resubmit
                      </Button>
                    ) : (
                      <Button onClick={() => navigate('/customer/application/new')}>
                        Start new application
                      </Button>
                    )}
                    <Button variant="outline" onClick={() => fetchApplicationData(true)} disabled={isRefreshing}>
                      <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                      Refresh status
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Application Details */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Application Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Application ID</p>
                  <p className="font-medium">{application.id}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Full Name</p>
                  <p className="font-medium">{application.fullName || formData.fullName || 'N/A'}</p>
                </div>
                {formData.nidNumber && (
                  <div>
                    <p className="text-sm text-muted-foreground">NID</p>
                    <p className="font-medium">****-****-{formData.nidNumber.slice(-4)}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">Reporting Entity</p>
                  <p className="font-medium">{reportingEntityName}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Appointment</p>
                  <p className="font-medium">
                    {application.appointmentDate 
                      ? new Date(application.appointmentDate).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })
                      : 'Not scheduled'
                    }
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Submitted</p>
                  <p className="font-medium">{formatDateTime(application.createdAt)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Last Updated</p>
                  <p className="font-medium">{formatDateTime(application.updatedAt)}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Activity Log */}
        <Card>
          <CardHeader>
            <CardTitle>Activity Log</CardTitle>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No activity logs available</p>
              </div>
            ) : (
              <div className="space-y-3">
                {logs.map((log) => (
                  <div 
                    key={log.id}
                    className="flex items-center justify-between py-3 border-b last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      <div>
                        <p className="font-medium">{log.action}</p>
                        <p className="text-sm text-muted-foreground">
                          by {log.actorEmail === 'system' || !log.actorEmail ? 'System' : log.actorEmail}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(log.timestamp)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
